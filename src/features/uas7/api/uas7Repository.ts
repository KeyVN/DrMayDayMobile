import { z } from 'zod';
import type {
  Uas7EligibilityResponse,
  Uas7HistoryEntry,
  Uas7HistoryParams,
  Uas7ScoreLevel,
  Uas7SubmitPayload,
} from '../../../contracts/uas7.contract';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import {
  zodOptionalStringNumber,
  zodStringBoolean,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  calculateDailyTotal,
  hasSubmittedForDate,
  isValidScoreDate,
  isValidScoreLevel,
  sortEntriesByDateAsc,
} from '../utils/uas7Calculator';
import {
  mockCheckUas7Eligibility,
  mockGetUas7History,
  mockSubmitUas7DailyScore,
} from './uas7Mock';

export const UAS7_DUPLICATE_ERROR_MESSAGE =
  'Bạn đã chấm điểm UAS7 cho ngày hôm nay rồi. Mỗi ngày chỉ được chấm một lần.';

export const UAS7_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể gửi điểm UAS7 mới khi mất kết nối mạng.';

export const UAS7_QUERY_KEYS = {
  all: ['uas7'] as const,
  eligibility: () => ['uas7', 'eligibility'] as const,
  history: (params?: Uas7HistoryParams & { patient_id?: string }) =>
    ['uas7', 'history', params ?? {}] as const,
};

const uas7ScoreLevelSchema: z.ZodType<Uas7ScoreLevel> = zodStringNumber.pipe(
  z
    .number()
    .int()
    .min(0)
    .max(3)
    .transform(value => value as Uas7ScoreLevel),
);

const uas7EligibilitySchema: z.ZodType<Uas7EligibilityResponse> = z.object({
  eligible: zodStringBoolean,
  medical_record_id: z
    .union([z.string(), z.number()])
    .transform(String)
    .nullable()
    .optional(),
  reason: z.string().nullable().optional(),
});

const uas7HistoryEntrySchema: z.ZodType<Uas7HistoryEntry> = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    medical_record_id: z
      .union([z.string(), z.number()])
      .transform(String)
      .optional(),
    score_date: z.string(),
    hss7: uas7ScoreLevelSchema,
    iss7: uas7ScoreLevelSchema,
    daily_total: zodOptionalStringNumber,
    note: z.string().nullable().optional(),
    created_at: z.string().optional(),
  })
  .transform(parsed => ({
    ...parsed,
    daily_total:
      parsed.daily_total !== undefined
        ? parsed.daily_total
        : calculateDailyTotal(parsed.hss7, parsed.iss7),
  }));

function unwrapEnvelopeData(raw: unknown): unknown {
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    return (raw as { data: unknown }).data;
  }
  return raw;
}

function extractHistoryArray(raw: unknown): unknown[] {
  const data = unwrapEnvelopeData(raw);
  if (Array.isArray(data)) {
    return data;
  }
  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.items)) {
      return record.items;
    }
    if (Array.isArray(record.entries)) {
      return record.entries;
    }
  }
  return [];
}

const DEFAULT_CONFLICT_ERROR_MESSAGE =
  'Thao tác bị xung đột hoặc hồ sơ đã hoàn tất.';

function resolveUas7ConflictMessage(error: unknown): string {
  let rawMessage = '';
  if (error instanceof ApiError) {
    rawMessage = error.message;
  } else if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string'
  ) {
    rawMessage = (error as { message: string }).message;
  }

  const trimmed = rawMessage.trim();
  if (trimmed.length > 0 && trimmed !== DEFAULT_CONFLICT_ERROR_MESSAGE) {
    return trimmed;
  }
  return UAS7_DUPLICATE_ERROR_MESSAGE;
}

export function isDuplicateUas7Error(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.code === '1010' || error.normalized?.code === '1010';
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code) === '1010';
  }
  return false;
}

export interface Uas7RepositoryOptions {
  useMock?: boolean;
}

export interface Uas7SubmitOptions extends Uas7RepositoryOptions {
  existingEntries?: readonly Uas7HistoryEntry[];
}

export interface Uas7HistoryQueryParams extends Uas7HistoryParams {
  patient_id?: string;
}

/**
 * `uas701` — Check whether Patient has an active Medical Record eligible for UAS7.
 */
export async function checkUas7Eligibility(
  options?: Uas7RepositoryOptions,
): Promise<Uas7EligibilityResponse> {
  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const rawResponse = useMock
    ? await mockCheckUas7Eligibility()
    : (await apiClient.get('/api/v1/uas7/eligibility')).data;

  return uas7EligibilitySchema.parse(unwrapEnvelopeData(rawResponse));
}

/**
 * `uas702` — Submit daily UAS7 score (`HSS7`, `ISS7`, `medical_record_id`, `score_date`, `note`).
 * Enforces ADR-0004 read-only offline guard, client duplicate-day check, and server `1010` handling.
 */
export async function submitUas7DailyScore(
  payload: Uas7SubmitPayload,
  options?: Uas7SubmitOptions,
): Promise<Uas7HistoryEntry> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(UAS7_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: UAS7_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }

  if (!payload.medical_record_id || payload.medical_record_id.trim() === '') {
    throw new ApiError('Thiếu mã hồ sơ bệnh án đang hoạt động.', {
      code: '1002',
    });
  }

  if (!isValidScoreDate(payload.score_date)) {
    throw new ApiError('Ngày chấm điểm không hợp lệ (định dạng YYYY-MM-DD).', {
      code: '1003',
    });
  }

  if (!isValidScoreLevel(payload.hss7) || !isValidScoreLevel(payload.iss7)) {
    throw new ApiError('Điểm HSS7 và ISS7 phải nằm trong khoảng từ 0 đến 3.', {
      code: '1004',
    });
  }

  if (
    options?.existingEntries &&
    hasSubmittedForDate(options.existingEntries, payload.score_date)
  ) {
    throw new ApiError(UAS7_DUPLICATE_ERROR_MESSAGE, {
      code: '1010',
      status: 409,
      normalized: {
        code: '1010',
        rawCode: '1010',
        httpStatus: 409,
        message: UAS7_DUPLICATE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: false,
      },
    });
  }

  const normalizedPayload: Uas7SubmitPayload = {
    medical_record_id: payload.medical_record_id.trim(),
    score_date: payload.score_date,
    hss7: payload.hss7,
    iss7: payload.iss7,
    note: payload.note ?? null,
  };

  const useMock = options?.useMock ?? isMockEnabled('uas7');

  try {
    const rawResponse = useMock
      ? await mockSubmitUas7DailyScore(normalizedPayload)
      : (await apiClient.post('/api/v1/uas7/scores', normalizedPayload)).data;

    return uas7HistoryEntrySchema.parse(unwrapEnvelopeData(rawResponse));
  } catch (error) {
    if (isDuplicateUas7Error(error)) {
      const message = resolveUas7ConflictMessage(error);
      throw new ApiError(message, {
        code: '1010',
        status: 409,
        raw: error,
        normalized: {
          code: '1010',
          rawCode: '1010',
          httpStatus: 409,
          message,
          isAuthExpired: false,
          retryable: false,
        },
      });
    }
    throw error;
  }
}

/**
 * `uas704` — Fetch UAS7 scoring history (coerced and sorted ascending by `score_date`).
 */
export async function getUas7History(
  params?: Uas7HistoryQueryParams,
  options?: Uas7RepositoryOptions,
): Promise<Uas7HistoryEntry[]> {
  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const rawResponse = useMock
    ? await mockGetUas7History(params)
    : (await apiClient.get('/api/v1/uas7/history', { params })).data;

  const rawItems = extractHistoryArray(rawResponse);
  const parsed = z.array(uas7HistoryEntrySchema).parse(rawItems);
  return sortEntriesByDateAsc(parsed);
}
