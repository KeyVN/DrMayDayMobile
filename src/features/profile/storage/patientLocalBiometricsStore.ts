import { z } from 'zod';
import {
  getMedicalMmkv,
  getPreferencesMmkv,
} from '../../../core/storage/mmkvStorage';

export const PATIENT_LOCAL_BIOMETRICS_KEY_PREFIX = 'patient-local-biometrics:';
export const PENDING_PATIENT_BIOMETRICS_USER_ID = 'pending';
export const PATIENT_LOCAL_BIOMETRICS_SCHEMA_VERSION = 1;

export type PatientVisitType = 'returning' | 'first_time';

export const PATIENT_CAREER_OPTIONS = [
  'Công nhân',
  'Nông dân',
  'HS-SV',
  'Cán bộ công chức',
  'Khác',
] as const;

export type PatientCareerOption = (typeof PATIENT_CAREER_OPTIONS)[number];

export interface PatientLocalBiometrics {
  visitType?: PatientVisitType;
  hisCode?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  career?: string | null;
  dateOfBirth?: string | null;
  pendingPhone?: string | null;
  updatedAt: string;
}

export type SavePatientLocalBiometricsInput = Omit<
  PatientLocalBiometrics,
  'updatedAt'
> & {
  updatedAt?: string;
};

export interface BiometricsTextValidationResult {
  valid: boolean;
  heightCm: number | null;
  weightKg: number | null;
  heightError?: string;
  weightError?: string;
}

const finitePositiveNumberSchema = z
  .number()
  .finite()
  .positive('Giá trị phải lớn hơn 0.');

const patientLocalBiometricsStorageSchema = z.object({
  version: z.literal(PATIENT_LOCAL_BIOMETRICS_SCHEMA_VERSION),
  visitType: z.enum(['returning', 'first_time']).optional(),
  hisCode: z.string().nullable().optional(),
  heightCm: finitePositiveNumberSchema.nullable().optional(),
  weightKg: finitePositiveNumberSchema.nullable().optional(),
  career: z.string().nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  pendingPhone: z.string().nullable().optional(),
  updatedAt: z.string().min(1),
});

export function getPatientLocalBiometricsKey(userId: string): string {
  return `${PATIENT_LOCAL_BIOMETRICS_KEY_PREFIX}${userId}`;
}

function normalizeUserId(userId: string): string {
  return userId.trim();
}

function normalizeHisCode(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parsePositiveMeasurement(
  rawValue: string,
  fieldLabel: string,
  minValue: number,
  maxValue: number,
  unit: string,
): { value: number | null; error?: string } {
  const trimmed = rawValue.trim().replace(',', '.');
  if (!trimmed) {
    return { value: null };
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return {
      value: null,
      error: `${fieldLabel} phải là số hợp lệ.`,
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return {
      value: null,
      error: `${fieldLabel} phải lớn hơn 0.`,
    };
  }
  if (parsed < minValue || parsed > maxValue) {
    return {
      value: null,
      error: `${fieldLabel} phải nằm trong khoảng ${minValue}–${maxValue} ${unit}.`,
    };
  }
  return { value: parsed };
}

/**
 * Validates raw height (cm) and weight (kg) text inputs before saving to encrypted MMKV.
 */
export function validatePatientBiometricsInput(input: {
  heightText?: string;
  weightText?: string;
}): BiometricsTextValidationResult {
  const heightResult = parsePositiveMeasurement(
    input.heightText ?? '',
    'Chiều cao',
    30,
    250,
    'cm',
  );
  const weightResult = parsePositiveMeasurement(
    input.weightText ?? '',
    'Cân nặng',
    1,
    300,
    'kg',
  );

  return {
    valid: !heightResult.error && !weightResult.error,
    heightCm: heightResult.value,
    weightKg: weightResult.value,
    ...(heightResult.error ? { heightError: heightResult.error } : {}),
    ...(weightResult.error ? { weightError: weightResult.error } : {}),
  };
}

function normalizePhone(value?: string | null): string {
  return (value ?? '').replace(/\D+/g, '');
}

/**
 * Persists patient local biometrics (`hisCode`, `heightCm`, `weightKg`, `visitType`, `career`)
 * inside encrypted MMKV (`drmayday-medical-cache`, ADR-0004).
 * Automatically wiped when `clearMedicalCache()` runs on logout.
 */
export function savePatientLocalBiometrics(
  userId: string,
  input: SavePatientLocalBiometricsInput,
): PatientLocalBiometrics {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    throw new Error('userId is required to save patient local biometrics.');
  }

  if (
    input.heightCm !== undefined &&
    input.heightCm !== null &&
    (!Number.isFinite(input.heightCm) || input.heightCm <= 0)
  ) {
    throw new Error('Chiều cao phải là số dương hợp lệ.');
  }

  if (
    input.weightKg !== undefined &&
    input.weightKg !== null &&
    (!Number.isFinite(input.weightKg) || input.weightKg <= 0)
  ) {
    throw new Error('Cân nặng phải là số dương hợp lệ.');
  }

  const normalizedHisCode = normalizeHisCode(input.hisCode);
  const normalizedCareer =
    typeof input.career === 'string' && input.career.trim().length > 0
      ? input.career.trim()
      : input.career === null
      ? null
      : undefined;
  const normalizedDateOfBirth =
    typeof input.dateOfBirth === 'string' && input.dateOfBirth.trim().length > 0
      ? input.dateOfBirth.trim()
      : input.dateOfBirth === null
      ? null
      : undefined;
  const normalizedPendingPhone =
    typeof input.pendingPhone === 'string' &&
    input.pendingPhone.trim().length > 0
      ? normalizePhone(input.pendingPhone)
      : input.pendingPhone === null
      ? null
      : undefined;
  const record: PatientLocalBiometrics = {
    ...(input.visitType !== undefined ? { visitType: input.visitType } : {}),
    ...(input.hisCode !== undefined ? { hisCode: normalizedHisCode } : {}),
    ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
    ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
    ...(normalizedCareer !== undefined ? { career: normalizedCareer } : {}),
    ...(normalizedDateOfBirth !== undefined
      ? { dateOfBirth: normalizedDateOfBirth }
      : {}),
    ...(normalizedPendingPhone !== undefined
      ? { pendingPhone: normalizedPendingPhone }
      : {}),
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  };

  const validated = patientLocalBiometricsStorageSchema.parse({
    version: PATIENT_LOCAL_BIOMETRICS_SCHEMA_VERSION,
    ...record,
  });

  getPreferencesMmkv().set(
    getPatientLocalBiometricsKey(normalizedUserId),
    JSON.stringify(validated),
  );

  return record;
}

/**
 * Loads and validates patient local biometrics from per-user MMKV storage
 * (falling back to legacy encrypted medical cache if present).
 * Corrupt payloads or unsupported schema versions are deleted safely.
 */
export function loadPatientLocalBiometrics(
  userId: string,
): PatientLocalBiometrics | null {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return null;
  }

  const prefs = getPreferencesMmkv();
  const key = getPatientLocalBiometricsKey(normalizedUserId);
  let raw = prefs.getString(key);
  let sourceStore = prefs;
  if (!raw) {
    const legacy = getMedicalMmkv();
    raw = legacy.getString(key);
    if (raw) {
      sourceStore = legacy;
    }
  }
  if (!raw) {
    return null;
  }

  try {
    const parsed = patientLocalBiometricsStorageSchema.parse(JSON.parse(raw));
    if (sourceStore !== prefs) {
      prefs.set(key, raw);
    }
    return {
      ...(parsed.visitType !== undefined
        ? { visitType: parsed.visitType }
        : {}),
      ...(parsed.hisCode !== undefined ? { hisCode: parsed.hisCode } : {}),
      ...(parsed.heightCm !== undefined ? { heightCm: parsed.heightCm } : {}),
      ...(parsed.weightKg !== undefined ? { weightKg: parsed.weightKg } : {}),
      ...(parsed.career !== undefined ? { career: parsed.career } : {}),
      ...(parsed.dateOfBirth !== undefined
        ? { dateOfBirth: parsed.dateOfBirth }
        : {}),
      ...(parsed.pendingPhone !== undefined
        ? { pendingPhone: parsed.pendingPhone }
        : {}),
      updatedAt: parsed.updatedAt,
    };
  } catch {
    sourceStore.remove(key);
    return null;
  }
}

/**
 * Removes a single user's local biometrics entry from MMKV storage.
 */
export function clearPatientLocalBiometrics(userId: string): void {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return;
  }
  const key = getPatientLocalBiometricsKey(normalizedUserId);
  getPreferencesMmkv().remove(key);
  getMedicalMmkv().remove(key);
}

/**
 * Moves biometrics stored under `pending` during signup to the authenticated `userId`.
 * Guards against cross-account leakage by verifying `pendingPhone` when available.
 */
export function migratePendingPatientLocalBiometrics(
  targetUserId: string,
  targetPhone?: string | null,
): PatientLocalBiometrics | null {
  const normalizedTarget = normalizeUserId(targetUserId);
  if (
    !normalizedTarget ||
    normalizedTarget === PENDING_PATIENT_BIOMETRICS_USER_ID
  ) {
    return null;
  }
  const pending = loadPatientLocalBiometrics(
    PENDING_PATIENT_BIOMETRICS_USER_ID,
  );
  if (!pending) {
    return null;
  }
  const pendingDigits = normalizePhone(pending.pendingPhone);
  const targetDigits = normalizePhone(targetPhone);
  if (pendingDigits && (!targetDigits || pendingDigits !== targetDigits)) {
    return null;
  }
  const saved = savePatientLocalBiometrics(normalizedTarget, {
    ...(pending.visitType !== undefined
      ? { visitType: pending.visitType }
      : {}),
    ...(pending.hisCode !== undefined ? { hisCode: pending.hisCode } : {}),
    ...(pending.heightCm !== undefined ? { heightCm: pending.heightCm } : {}),
    ...(pending.weightKg !== undefined ? { weightKg: pending.weightKg } : {}),
    ...(pending.career !== undefined ? { career: pending.career } : {}),
    ...(pending.dateOfBirth !== undefined
      ? { dateOfBirth: pending.dateOfBirth }
      : {}),
    updatedAt: pending.updatedAt,
  });
  clearPatientLocalBiometrics(PENDING_PATIENT_BIOMETRICS_USER_ID);
  return saved;
}
