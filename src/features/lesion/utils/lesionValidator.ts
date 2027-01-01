import { z } from 'zod';
import {
  LESION_MEDICATION_UNITS,
  LESION_MILESTONES,
  LESION_SYMPTOM_SCORE_RANGE,
  type LesionEpisodeCreatePayload,
  type LesionLocationCreatePayload,
  type LesionMedicationUnit,
  type LesionMilestone,
  type LesionPhotoCreatePayload,
} from '../../../contracts/lesion.contract';

export interface LesionValidationResult<T = void> {
  valid: boolean;
  data?: T;
  errors: Record<string, string>;
}

/**
 * Parses a symptom score (`itch_score`, `pain_score`, `burn_score`) from
 * a number or numeric string ("0".."10") into an integer in [0, 10].
 * Returns `null` if invalid.
 */
export function parseSymptomScore(value: unknown): number | null {
  let num: number;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    num = Number(trimmed);
  } else {
    return null;
  }

  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return null;
  }

  if (
    num < LESION_SYMPTOM_SCORE_RANGE.MIN ||
    num > LESION_SYMPTOM_SCORE_RANGE.MAX
  ) {
    return null;
  }

  return num;
}

export function isValidSymptomScore(value: unknown): boolean {
  return parseSymptomScore(value) !== null;
}

export function isValidLesionMilestone(
  value: unknown,
): value is LesionMilestone {
  return (
    typeof value === 'string' &&
    (LESION_MILESTONES as readonly string[]).includes(value)
  );
}

export function isValidMedicationUnit(
  value: unknown,
): value is LesionMedicationUnit {
  return (
    typeof value === 'string' &&
    (LESION_MEDICATION_UNITS as readonly string[]).includes(value)
  );
}

/**
 * Serializes `context_tags` into a clean JSON string array for Slide APIs.
 */
export function serializeContextTags(tags: readonly string[]): string {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') {
      continue;
    }
    const trimmed = tag.trim();
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      cleaned.push(trimmed);
    }
  }
  return JSON.stringify(cleaned);
}

/**
 * Safely parses `context_tags` from a JSON array string or string array.
 * Always returns a clean `string[]` without throwing.
 */
export function parseContextTags(raw: unknown): string[] {
  let candidate: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return [];
    }
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      candidate = trimmed
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
    }
  }

  if (!Array.isArray(candidate)) {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of candidate) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed.length > 0 && !seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
      }
    }
  }
  return result;
}

export const lesionSymptomScoreSchema: z.ZodType<number> = z
  .unknown()
  .transform((value, ctx) => {
    const parsed = parseSymptomScore(value);
    if (parsed === null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Điểm triệu chứng phải là số nguyên từ 0 đến 10.',
      });
      return z.NEVER;
    }
    return parsed;
  });

export const lesionMilestoneSchema: z.ZodType<LesionMilestone> = z
  .unknown()
  .transform((value, ctx) => {
    if (!isValidLesionMilestone(value)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Mốc tiến triển phải là start, peak hoặc normal.',
      });
      return z.NEVER;
    }
    return value;
  });

export const lesionMedicationUnitSchema: z.ZodType<LesionMedicationUnit> = z
  .unknown()
  .transform((value, ctx) => {
    if (!isValidMedicationUnit(value)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Đơn vị thời gian dùng thuốc phải là hour hoặc day.',
      });
      return z.NEVER;
    }
    return value;
  });

function validateMedicationFields(
  input: {
    medication_taken_ago?: number | string | null;
    medication_unit?: unknown;
  },
  errors: Record<string, string>,
): {
  medication_taken_ago: number | null;
  medication_unit: LesionMedicationUnit | null;
} {
  let takenAgo: number | null = null;
  if (
    input.medication_taken_ago !== undefined &&
    input.medication_taken_ago !== null &&
    String(input.medication_taken_ago).trim() !== ''
  ) {
    const parsed = Number(input.medication_taken_ago);
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.medication_taken_ago = 'Thời gian dùng thuốc phải là số >= 0.';
    } else {
      takenAgo = parsed;
    }
  }

  let unit: LesionMedicationUnit | null = null;
  if (
    input.medication_unit !== undefined &&
    input.medication_unit !== null &&
    String(input.medication_unit).trim() !== ''
  ) {
    if (!isValidMedicationUnit(input.medication_unit)) {
      errors.medication_unit =
        'Đơn vị thời gian dùng thuốc phải là hour hoặc day.';
    } else {
      unit = input.medication_unit;
    }
  } else if (takenAgo !== null) {
    errors.medication_unit =
      'Vui lòng chọn đơn vị thời gian dùng thuốc (giờ/ngày).';
  }

  return { medication_taken_ago: takenAgo, medication_unit: unit };
}

export interface LesionEpisodeFormInput {
  medical_record_id: string;
  name: string;
  occurred_at: string;
  context_tags: readonly string[];
  context_other?: string | null;
  medication_name?: string | null;
  medication_taken_ago?: number | string | null;
  medication_unit?: unknown;
  description?: string | null;
}

export function validateLesionEpisodeInput(
  input: LesionEpisodeFormInput,
): LesionValidationResult<LesionEpisodeCreatePayload> {
  const errors: Record<string, string> = {};

  const medicalRecordId = input.medical_record_id.trim();
  if (!medicalRecordId) {
    errors.medical_record_id = 'Thiếu mã hồ sơ bệnh án đang hoạt động.';
  }

  const name = input.name.trim();
  if (!name) {
    errors.name = 'Vui lòng nhập tên đợt bùng phát.';
  }

  const occurredAt = input.occurred_at.trim();
  if (!occurredAt) {
    errors.occurred_at = 'Vui lòng nhập thời điểm khởi phát.';
  }

  const { medication_taken_ago, medication_unit } = validateMedicationFields(
    input,
    errors,
  );

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      medical_record_id: medicalRecordId,
      name,
      occurred_at: occurredAt,
      context_tags: parseContextTags(input.context_tags),
      context_other: input.context_other?.trim() || null,
      medication_name: input.medication_name?.trim() || null,
      medication_taken_ago,
      medication_unit,
      description: input.description?.trim() || null,
    },
  };
}

export interface LesionLocationFormInput {
  episode_id: string;
  body_part: string;
  context_tags?: readonly string[];
  context_other?: string | null;
  medication_name?: string | null;
  medication_taken_ago?: number | string | null;
  medication_unit?: unknown;
  description?: string | null;
}

export function validateLesionLocationInput(
  input: LesionLocationFormInput,
): LesionValidationResult<LesionLocationCreatePayload> {
  const errors: Record<string, string> = {};

  const episodeId = input.episode_id.trim();
  if (!episodeId) {
    errors.episode_id = 'Thiếu mã đợt bùng phát.';
  }

  const bodyPart = input.body_part.trim();
  if (!bodyPart) {
    errors.body_part = 'Vui lòng chọn vị trí tổn thương trên cơ thể.';
  }

  const { medication_taken_ago, medication_unit } = validateMedicationFields(
    input,
    errors,
  );

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      episode_id: episodeId,
      body_part: bodyPart,
      context_tags: input.context_tags
        ? parseContextTags(input.context_tags)
        : undefined,
      context_other: input.context_other?.trim() || null,
      medication_name: input.medication_name?.trim() || null,
      medication_taken_ago,
      medication_unit,
      description: input.description?.trim() || null,
    },
  };
}

export interface LesionPhotoFormInput {
  location_id: string;
  attachment_id: string;
  milestone: unknown;
  taken_at: string;
  itch_score: unknown;
  pain_score: unknown;
  burn_score: unknown;
  hives_count?: number | string | null;
  local_auas?: number | string | null;
  annotated_url?: string | null;
}

export function validateLesionPhotoInput(
  input: LesionPhotoFormInput,
): LesionValidationResult<LesionPhotoCreatePayload> {
  const errors: Record<string, string> = {};

  const locationId = input.location_id.trim();
  if (!locationId) {
    errors.location_id = 'Thiếu mã vị trí tổn thương.';
  }

  const attachmentId = input.attachment_id.trim();
  if (!attachmentId) {
    errors.attachment_id = 'Vui lòng tải lên ít nhất một ảnh tổn thương.';
  }

  if (!isValidLesionMilestone(input.milestone)) {
    errors.milestone = 'Mốc tiến triển phải là start, peak hoặc normal.';
  }

  const takenAt = input.taken_at.trim();
  if (!takenAt) {
    errors.taken_at = 'Vui lòng nhập thời điểm chụp ảnh.';
  }

  const itchScore = parseSymptomScore(input.itch_score);
  if (itchScore === null) {
    errors.itch_score = 'Điểm ngứa phải là số nguyên từ 0 đến 10.';
  }

  const painScore = parseSymptomScore(input.pain_score);
  if (painScore === null) {
    errors.pain_score = 'Điểm đau phải là số nguyên từ 0 đến 10.';
  }

  const burnScore = parseSymptomScore(input.burn_score);
  if (burnScore === null) {
    errors.burn_score = 'Điểm rát phải là số nguyên từ 0 đến 10.';
  }

  let hivesCount: number | null = null;
  if (
    input.hives_count !== undefined &&
    input.hives_count !== null &&
    String(input.hives_count).trim() !== ''
  ) {
    const parsedHives = Number(input.hives_count);
    if (!Number.isFinite(parsedHives) || parsedHives < 0) {
      errors.hives_count = 'Số nốt sẩn phải >= 0.';
    } else {
      hivesCount = Math.round(parsedHives);
    }
  }

  let localAuas: number | null = null;
  if (
    input.local_auas !== undefined &&
    input.local_auas !== null &&
    String(input.local_auas).trim() !== ''
  ) {
    const parsedAuas = Number(input.local_auas);
    if (!Number.isFinite(parsedAuas) || parsedAuas < 0) {
      errors.local_auas = 'Chỉ số AUAS cục bộ phải >= 0.';
    } else {
      localAuas = parsedAuas;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      location_id: locationId,
      attachment_id: attachmentId,
      milestone: input.milestone as LesionMilestone,
      taken_at: takenAt,
      itch_score: itchScore!,
      pain_score: painScore!,
      burn_score: burnScore!,
      hives_count: hivesCount,
      local_auas: localAuas,
      annotated_url: input.annotated_url?.trim() || null,
    },
  };
}
