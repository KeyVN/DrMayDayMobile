import { z } from 'zod';
import {
  allergyTriggersDraftSchema,
  photoComparisonDraftSchema,
  riskAssessmentResultSchema,
  screeningBranchTypeSchema,
  screeningLesionTypeSchema,
  screeningUas7Day1DraftSchema,
  type PatientScreeningSession,
} from '../../../contracts/patientScreening.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';

export const SCREENING_DRAFT_KEY_PREFIX = 'patient-screening-draft:';
export const SCREENING_DRAFT_SCHEMA_VERSION = 1;

export type SaveScreeningDraftInput = Omit<
  PatientScreeningSession,
  'updatedAt'
> & {
  updatedAt?: string;
};

export type PatchScreeningDraftInput = Partial<
  Omit<PatientScreeningSession, 'userId'>
>;

const screeningDraftStorageSchema = z.object({
  version: z.literal(SCREENING_DRAFT_SCHEMA_VERSION),
  userId: z.string().min(1),
  branchType: screeningBranchTypeSchema.optional(),
  lesionType: screeningLesionTypeSchema.optional(),
  templateId: z.string().min(1).optional(),
  photoComparison: photoComparisonDraftSchema.optional(),
  allergyTriggers: allergyTriggersDraftSchema.optional(),
  riskAssessment: riskAssessmentResultSchema.optional(),
  uas7Day1: screeningUas7Day1DraftSchema.optional(),
  updatedAt: z.string().min(1),
});

export function getScreeningDraftKey(userId: string): string {
  return `${SCREENING_DRAFT_KEY_PREFIX}${userId}`;
}

function normalizeUserId(userId: string): string {
  return userId.trim();
}

function stripUndefinedFields(
  session: PatientScreeningSession,
): PatientScreeningSession {
  const result: PatientScreeningSession = {
    userId: session.userId,
    updatedAt: session.updatedAt,
  };
  if (session.branchType !== undefined) {
    result.branchType = session.branchType;
  }
  if (session.lesionType !== undefined) {
    result.lesionType = session.lesionType;
  }
  if (session.templateId !== undefined) {
    result.templateId = session.templateId;
  }
  if (session.photoComparison !== undefined) {
    result.photoComparison = session.photoComparison;
  }
  if (session.allergyTriggers !== undefined) {
    result.allergyTriggers = session.allergyTriggers;
  }
  if (session.riskAssessment !== undefined) {
    result.riskAssessment = session.riskAssessment;
  }
  if (session.uas7Day1 !== undefined) {
    result.uas7Day1 = session.uas7Day1;
  }
  return result;
}

/**
 * Persists a patient screening session in encrypted MMKV (`drmayday-medical-cache`, ADR-0004).
 * Automatically wiped when `clearMedicalCache()` runs on logout.
 */
export function saveScreeningDraft(
  input: SaveScreeningDraftInput,
): PatientScreeningSession {
  const userId = normalizeUserId(input.userId);
  if (!userId) {
    throw new Error('userId is required to save a patient screening draft.');
  }

  const normalizedTemplateId = input.templateId?.trim();
  const session = stripUndefinedFields({
    userId,
    branchType: input.branchType,
    lesionType: input.lesionType,
    templateId: normalizedTemplateId ? normalizedTemplateId : undefined,
    photoComparison: input.photoComparison,
    allergyTriggers: input.allergyTriggers,
    riskAssessment: input.riskAssessment,
    uas7Day1: input.uas7Day1,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  });

  const validated = screeningDraftStorageSchema.parse({
    version: SCREENING_DRAFT_SCHEMA_VERSION,
    ...session,
  });

  getMedicalMmkv().set(getScreeningDraftKey(userId), JSON.stringify(validated));

  return session;
}

/**
 * Merges a partial screening update into the existing session stored in encrypted MMKV
 * without clobbering unrelated steps (e.g. `#02` allergy triggers vs `#05` photos vs `#06` risk).
 */
export function patchScreeningDraft(
  userId: string,
  patch: PatchScreeningDraftInput,
): PatientScreeningSession {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    throw new Error('userId is required to patch a patient screening draft.');
  }

  const existing = loadScreeningDraft(normalizedUserId);
  return saveScreeningDraft({
    userId: normalizedUserId,
    branchType:
      patch.branchType !== undefined ? patch.branchType : existing?.branchType,
    lesionType:
      patch.lesionType !== undefined ? patch.lesionType : existing?.lesionType,
    templateId:
      patch.templateId !== undefined ? patch.templateId : existing?.templateId,
    photoComparison:
      patch.photoComparison !== undefined
        ? patch.photoComparison
        : existing?.photoComparison,
    allergyTriggers:
      patch.allergyTriggers !== undefined
        ? patch.allergyTriggers
        : existing?.allergyTriggers,
    riskAssessment:
      patch.riskAssessment !== undefined
        ? patch.riskAssessment
        : existing?.riskAssessment,
    uas7Day1:
      patch.uas7Day1 !== undefined ? patch.uas7Day1 : existing?.uas7Day1,
    updatedAt: patch.updatedAt ?? new Date().toISOString(),
  });
}

/**
 * Loads and validates a patient screening session from encrypted MMKV.
 * Corrupt payloads, mismatched schema versions, or mismatched `userId` are deleted safely.
 */
export function loadScreeningDraft(
  userId: string,
): PatientScreeningSession | null {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return null;
  }

  const mmkv = getMedicalMmkv();
  const key = getScreeningDraftKey(normalizedUserId);
  const raw = mmkv.getString(key);
  if (!raw) {
    return null;
  }

  try {
    const parsed = screeningDraftStorageSchema.parse(JSON.parse(raw));
    if (parsed.userId !== normalizedUserId) {
      mmkv.remove(key);
      return null;
    }

    return stripUndefinedFields({
      userId: parsed.userId,
      branchType: parsed.branchType,
      lesionType: parsed.lesionType,
      templateId: parsed.templateId,
      photoComparison: parsed.photoComparison,
      allergyTriggers: parsed.allergyTriggers,
      riskAssessment: parsed.riskAssessment,
      uas7Day1: parsed.uas7Day1,
      updatedAt: parsed.updatedAt,
    });
  } catch {
    mmkv.remove(key);
    return null;
  }
}

/**
 * Removes a single patient screening draft from encrypted MMKV (e.g. after submitting a record).
 */
export function clearScreeningDraft(userId: string): void {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return;
  }
  getMedicalMmkv().remove(getScreeningDraftKey(normalizedUserId));
}
