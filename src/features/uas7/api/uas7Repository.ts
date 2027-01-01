import { z } from 'zod';
import type {
  CreateUas7CycleRequest,
  CreateUas7ScoreRequest,
  Uas7CycleDetailResponse,
  Uas7CycleResponse,
  Uas7EligibilityResponse,
  Uas7HistoryEntry,
  Uas7HistoryParams,
  Uas7ScoreLevel,
  Uas7ScoreResponse,
  Uas7SubmitPayload,
  Uas7UpdateDailyScorePayload,
  UpdateUas7CycleRequest,
} from '../../../contracts/uas7.contract';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import {
  zodOptionalStringNumber,
  zodStringBoolean,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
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
  mockCreateUas7Cycle,
  mockGetUas7CycleDetail,
  mockGetUas7Cycles,
  mockGetUas7History,
  mockSubmitUas7DailyScore,
  mockUpdateUas7Cycle,
  mockUpdateUas7DailyScore,
} from './uas7Mock';

export const UAS7_DUPLICATE_ERROR_MESSAGE =
  'Bạn đã chấm điểm UAS7 cho ngày hôm nay rồi. Mỗi ngày chỉ được chấm một lần.';

export const UAS7_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể gửi điểm UAS7 mới khi mất kết nối mạng.';

export const UAS7_UPDATE_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể cập nhật điểm UAS7 khi mất kết nối mạng.';

export const UAS7_CYCLE_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể thay đổi chu kỳ UAS7 khi mất kết nối mạng.';

export const UAS7_QUERY_KEYS = {
  all: ['uas7'] as const,
  eligibility: () => ['uas7', 'eligibility'] as const,
  history: (params?: Uas7HistoryParams & { patient_id?: string }) =>
    ['uas7', 'history', params ?? {}] as const,
  cycles: (patientId?: string) =>
    ['uas7', 'cycles', patientId ?? 'me'] as const,
  cycleDetail: (cycleId: string) => ['uas7', 'cycle-detail', cycleId] as const,
};

const optionalStringIdSchema = z
  .union([z.string(), z.number()])
  .transform(value => String(value))
  .nullable()
  .optional();

const optionalNullableIntSchema = z
  .union([z.number(), z.string()])
  .transform(value => {
    const parsed = typeof value === 'number' ? value : Number(value.trim());
    return Number.isFinite(parsed) ? Math.trunc(parsed) : null;
  })
  .nullable()
  .optional();

const uas7ScoreLevelSchema: z.ZodType<Uas7ScoreLevel> = zodStringNumber.pipe(
  z
    .number()
    .int()
    .min(0)
    .max(3)
    .transform(value => value as Uas7ScoreLevel),
);

const uas7EligibilitySchema: z.ZodType<Uas7EligibilityResponse> = z
  .object({
    is_eligible: zodStringBoolean.optional(),
    active_record_id: optionalStringIdSchema,
    active_cycle_id: optionalStringIdSchema,
    current_day_in_cycle: optionalNullableIntSchema,
    scored_today: zodStringBoolean.optional(),
    today_score_id: optionalStringIdSchema,
    eligible: zodStringBoolean.optional(),
    medical_record_id: optionalStringIdSchema,
    reason: z.string().nullable().optional(),
  })
  .transform(parsed => {
    const rawEligible = parsed.is_eligible ?? parsed.eligible ?? false;
    const recordId =
      parsed.active_record_id !== undefined
        ? parsed.active_record_id
        : parsed.medical_record_id ?? null;
    const hasActiveRecord =
      typeof recordId === 'string' && recordId.trim().length > 0;
    const hasBlockingReason =
      typeof parsed.reason === 'string' && parsed.reason.trim().length > 0;
    const eligible = rawEligible || (hasActiveRecord && !hasBlockingReason);
    return {
      eligible,
      medical_record_id: recordId,
      reason: parsed.reason ?? null,
      is_eligible: eligible,
      active_record_id: recordId,
      active_cycle_id: parsed.active_cycle_id ?? null,
      current_day_in_cycle: parsed.current_day_in_cycle ?? null,
      ...(parsed.scored_today !== undefined
        ? { scored_today: parsed.scored_today }
        : {}),
      today_score_id: parsed.today_score_id ?? null,
    };
  });

const uas7ScoreResponseSchema: z.ZodType<Uas7ScoreResponse> = z
  .object({
    uas7_id: z
      .union([z.string().min(1), z.number()])
      .transform(String)
      .optional(),
    uas7_score_id: z
      .union([z.string().min(1), z.number()])
      .transform(String)
      .optional(),
    id: z
      .union([z.string().min(1), z.number()])
      .transform(String)
      .optional(),
    record_id: optionalStringIdSchema,
    chronic_record_id: optionalStringIdSchema,
    medical_record_id: optionalStringIdSchema,
    cycle_id: optionalStringIdSchema,
    hss_score: uas7ScoreLevelSchema.optional(),
    hss7: uas7ScoreLevelSchema.optional(),
    iss_score: uas7ScoreLevelSchema.optional(),
    iss7: uas7ScoreLevelSchema.optional(),
    total_score: zodOptionalStringNumber.optional(),
    daily_uas_score: zodOptionalStringNumber.optional(),
    daily_total: zodOptionalStringNumber.optional(),
    score_date: z.string(),
    cycle_day_number: optionalNullableIntSchema,
    daily_status: z.string().nullable().optional(),
    medication_adherence_status: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
  })
  .transform(parsed => {
    const hss = parsed.hss_score ?? parsed.hss7 ?? (0 as Uas7ScoreLevel);
    const iss = parsed.iss_score ?? parsed.iss7 ?? (0 as Uas7ScoreLevel);
    const total =
      parsed.total_score ??
      parsed.daily_uas_score ??
      parsed.daily_total ??
      calculateDailyTotal(hss, iss);
    return {
      uas7_id: parsed.uas7_id ?? parsed.uas7_score_id ?? parsed.id ?? '',
      record_id:
        parsed.record_id ??
        parsed.chronic_record_id ??
        parsed.medical_record_id ??
        '',
      cycle_id: parsed.cycle_id ?? null,
      hss_score: hss,
      iss_score: iss,
      total_score: total,
      score_date: parsed.score_date,
      cycle_day_number: parsed.cycle_day_number ?? null,
      daily_status: parsed.daily_status ?? null,
      medication_adherence_status: parsed.medication_adherence_status ?? null,
      created_at: parsed.created_at ?? parsed.updated_at ?? null,
    };
  });

const uas7HistoryEntrySchema: z.ZodType<Uas7HistoryEntry> = z
  .object({
    uas7_id: z
      .union([z.string().min(1), z.number()])
      .transform(String)
      .optional(),
    uas7_score_id: z
      .union([z.string().min(1), z.number()])
      .transform(String)
      .optional(),
    id: z
      .union([z.string().min(1), z.number()])
      .transform(String)
      .optional(),
    record_id: optionalStringIdSchema,
    chronic_record_id: optionalStringIdSchema,
    medical_record_id: optionalStringIdSchema,
    cycle_id: optionalStringIdSchema,
    cycle_day_number: optionalNullableIntSchema,
    daily_status: z.string().nullable().optional(),
    medication_adherence_status: z.string().nullable().optional(),
    score_date: z.string(),
    hss_score: uas7ScoreLevelSchema.optional(),
    hss7: uas7ScoreLevelSchema.optional(),
    iss_score: uas7ScoreLevelSchema.optional(),
    iss7: uas7ScoreLevelSchema.optional(),
    total_score: zodOptionalStringNumber.optional(),
    daily_uas_score: zodOptionalStringNumber.optional(),
    daily_total: zodOptionalStringNumber.optional(),
    note: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
  })
  .transform(parsed => {
    const id = parsed.uas7_id ?? parsed.uas7_score_id ?? parsed.id ?? '';
    const recordId =
      parsed.record_id ??
      parsed.chronic_record_id ??
      parsed.medical_record_id ??
      null;
    const hss7 = parsed.hss_score ?? parsed.hss7 ?? (0 as Uas7ScoreLevel);
    const iss7 = parsed.iss_score ?? parsed.iss7 ?? (0 as Uas7ScoreLevel);
    const dailyTotal =
      parsed.total_score ??
      parsed.daily_uas_score ??
      parsed.daily_total ??
      calculateDailyTotal(hss7, iss7);
    const createdAt = parsed.created_at ?? parsed.updated_at ?? undefined;
    return {
      id,
      ...(recordId !== null && recordId.trim().length > 0
        ? { medical_record_id: recordId }
        : {}),
      ...(parsed.cycle_id !== undefined ? { cycle_id: parsed.cycle_id } : {}),
      ...(parsed.cycle_day_number !== undefined
        ? { cycle_day_number: parsed.cycle_day_number }
        : {}),
      ...(parsed.daily_status !== undefined
        ? { daily_status: parsed.daily_status }
        : {}),
      ...(parsed.medication_adherence_status !== undefined
        ? { medication_adherence_status: parsed.medication_adherence_status }
        : {}),
      score_date: parsed.score_date,
      hss7,
      iss7,
      daily_total: dailyTotal,
      ...(parsed.note !== undefined ? { note: parsed.note } : {}),
      ...(createdAt ? { created_at: createdAt } : {}),
    };
  });

const uas7CycleSchema: z.ZodType<Uas7CycleResponse> = z.object({
  cycle_id: z.union([z.string(), z.number()]).transform(String),
  patient_id: z.union([z.string(), z.number()]).transform(String),
  start_date: z.string(),
  end_date: z.string(),
  cycle_status: z.string(),
  eligible_day_count: zodStringNumber.transform(v => Math.trunc(v)),
  created_at: z
    .string()
    .nullable()
    .optional()
    .transform(v => v ?? null),
  updated_at: z.string().nullable().optional(),
});

const uas7CycleDetailSchema: z.ZodType<Uas7CycleDetailResponse> = z.object({
  cycle_id: z.union([z.string(), z.number()]).transform(String),
  patient_id: z.union([z.string(), z.number()]).transform(String),
  start_date: z.string(),
  end_date: z.string(),
  cycle_status: z.string(),
  eligible_day_count: zodStringNumber.transform(v => Math.trunc(v)),
  created_at: z
    .string()
    .nullable()
    .optional()
    .transform(v => v ?? null),
  updated_at: z.string().nullable().optional(),
  logs: z.array(uas7ScoreResponseSchema).default([]),
});

function toNumericIdIfPossible(id: string | number): number | string {
  if (typeof id === 'number') {
    return Number.isFinite(id) ? id : String(id);
  }
  const trimmed = id.trim();
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  return trimmed;
}

function resolvePatientId(explicitPatientId?: string): string {
  const trimmed = explicitPatientId?.trim();
  if (trimmed) {
    return trimmed;
  }
  const user = getSessionState().user;
  return user?.personId?.trim() || user?.id?.trim() || '';
}

function unwrapEnvelopeData(raw: unknown): unknown {
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    return (raw as { data: unknown }).data;
  }
  return raw;
}

function extractArray(raw: unknown): unknown[] {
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

const DEFAULT_CONFLICT_ERROR_MESSAGES = [
  'thao tác bị xung đột hoặc dữ liệu đã tồn tại.',
  'thao tác bị xung đột hoặc hồ sơ đã hoàn tất.',
  'request conflicts with the current resource state',
];

function isGenericConflictMessage(message: string): boolean {
  const normalized = message.trim().replace(/\.+$/, '').toLowerCase();
  return DEFAULT_CONFLICT_ERROR_MESSAGES.some(
    candidate => candidate.replace(/\.+$/, '') === normalized,
  );
}

function extractErrorMeta(error: unknown): {
  code: string;
  rawCode: string;
  message: string;
} {
  if (error instanceof ApiError) {
    return {
      code: String(error.normalized?.code ?? error.code ?? ''),
      rawCode: String(error.normalized?.rawCode ?? ''),
      message: error.message ?? '',
    };
  }
  if (typeof error === 'object' && error !== null) {
    const rec = error as Record<string, unknown>;
    const normalized =
      typeof rec.normalized === 'object' && rec.normalized !== null
        ? (rec.normalized as Record<string, unknown>)
        : undefined;
    return {
      code: String(normalized?.code ?? rec.code ?? ''),
      rawCode: String(normalized?.rawCode ?? ''),
      message: typeof rec.message === 'string' ? rec.message : '',
    };
  }
  return { code: '', rawCode: '', message: '' };
}

function resolveUas7ConflictMessage(error: unknown): string {
  const trimmed = extractErrorMeta(error).message.trim();
  if (trimmed.length > 0 && !isGenericConflictMessage(trimmed)) {
    return trimmed;
  }
  return UAS7_DUPLICATE_ERROR_MESSAGE;
}

/**
 * Detects duplicate-day UAS7 submission error across new code `1005`
 * (`UAS7_RECORD_ALREADY_EXISTS_TODAY` / generic 409 conflict EN & VI)
 * and legacy code `1010`.
 */
export function isDuplicateUas7Error(error: unknown): boolean {
  const { code, rawCode, message } = extractErrorMeta(error);
  if (code === '1010' || rawCode === 'UAS7_RECORD_ALREADY_EXISTS_TODAY') {
    return true;
  }
  if (code === '1005') {
    const normalizedMsg = message.toLowerCase();
    return (
      isGenericConflictMessage(message) ||
      normalizedMsg.includes('already') ||
      normalizedMsg.includes('tồn tại') ||
      normalizedMsg.includes('đã chấm') ||
      normalizedMsg.includes('duplicate') ||
      normalizedMsg.includes('today') ||
      normalizedMsg.includes('conflict') ||
      normalizedMsg.includes('xung đột')
    );
  }
  return false;
}

export interface Uas7RepositoryOptions {
  useMock?: boolean;
  date?: string;
}

export interface Uas7SubmitOptions extends Uas7RepositoryOptions {
  existingEntries?: readonly Uas7HistoryEntry[];
}

export interface Uas7HistoryQueryParams extends Uas7HistoryParams {
  patient_id?: string;
}

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatVietnamScoreDate(date: Date): string {
  const vn = new Date(date.getTime() + VIETNAM_OFFSET_MS);
  const year = vn.getUTCFullYear();
  const month = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vn.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const UAS7_NOT_ELIGIBLE_MESSAGE =
  'Nhật ký UAS7 7 ngày chỉ áp dụng khi bạn có hồ sơ mày đay mạn tính (≥ 6 tuần) đang hoạt động. Hồ sơ hiện tại của bạn đang ở nhánh cấp tính hoặc chưa được tạo.';

function isUas7IneligibleOrNotFoundError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  const httpStatus = error.status ?? error.normalized?.httpStatus;
  const code = String(error.normalized?.code ?? error.code ?? '');
  return (
    httpStatus === 409 ||
    httpStatus === 404 ||
    code === '1005' ||
    code === '1004'
  );
}

/**
 * `GET /api/v1/uas7-scores/eligibility` — Check whether Patient is eligible for daily UAS7 scoring.
 */
export async function checkUas7Eligibility(
  options?: Uas7RepositoryOptions,
): Promise<Uas7EligibilityResponse> {
  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const localDate = options?.date ?? formatVietnamScoreDate(new Date());
  try {
    const rawResponse = useMock
      ? await mockCheckUas7Eligibility()
      : (
          await apiClient.get('/api/v1/uas7-scores/eligibility', {
            params: { date: localDate },
          })
        ).data;

    return uas7EligibilitySchema.parse(unwrapEnvelopeData(rawResponse));
  } catch (error) {
    if (!useMock && isUas7IneligibleOrNotFoundError(error)) {
      return {
        eligible: false,
        is_eligible: false,
        medical_record_id: null,
        active_record_id: null,
        active_cycle_id: null,
        current_day_in_cycle: null,
        today_score_id: null,
        reason: UAS7_NOT_ELIGIBLE_MESSAGE,
      };
    }
    throw error;
  }
}

export const getUas7Eligibility = checkUas7Eligibility;

/**
 * `POST /api/v1/uas7-scores` — Submit daily UAS7 score.
 * Maps to OpenAPI `CreateUas7ScoreRequest { record_id, hss_score, iss_score, date, medication_adherence_status? }`.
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
      code: '1005',
    });
  }

  if (!isValidScoreDate(payload.score_date)) {
    throw new ApiError('Ngày chấm điểm không hợp lệ (định dạng YYYY-MM-DD).', {
      code: '1001',
    });
  }

  if (!isValidScoreLevel(payload.hss7) || !isValidScoreLevel(payload.iss7)) {
    throw new ApiError('Điểm HSS7 và ISS7 phải nằm trong khoảng từ 0 đến 3.', {
      code: '1001',
    });
  }

  if (
    options?.existingEntries &&
    hasSubmittedForDate(options.existingEntries, payload.score_date)
  ) {
    throw new ApiError(UAS7_DUPLICATE_ERROR_MESSAGE, {
      code: '1005',
      status: 409,
      normalized: {
        code: '1005',
        rawCode: 'UAS7_RECORD_ALREADY_EXISTS_TODAY',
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
    ...(payload.medication_adherence_status !== undefined
      ? { medication_adherence_status: payload.medication_adherence_status }
      : {}),
  };

  const requestBody: CreateUas7ScoreRequest = {
    record_id: toNumericIdIfPossible(normalizedPayload.medical_record_id),
    hss_score: normalizedPayload.hss7,
    iss_score: normalizedPayload.iss7,
    date: normalizedPayload.score_date,
    ...(normalizedPayload.note ? { note: normalizedPayload.note } : {}),
    ...(normalizedPayload.medication_adherence_status !== undefined
      ? {
          medication_adherence_status:
            normalizedPayload.medication_adherence_status,
        }
      : {}),
  };

  const useMock = options?.useMock ?? isMockEnabled('uas7');

  try {
    const rawResponse = useMock
      ? await mockSubmitUas7DailyScore(normalizedPayload)
      : (await apiClient.post('/api/v1/uas7-scores', requestBody)).data;

    return uas7HistoryEntrySchema.parse(unwrapEnvelopeData(rawResponse));
  } catch (error) {
    if (isDuplicateUas7Error(error)) {
      const { code, rawCode } = extractErrorMeta(error);
      const message = resolveUas7ConflictMessage(error);
      const normalizedCode = code === '1010' ? '1010' : '1005';
      throw new ApiError(message, {
        code: normalizedCode,
        status: 409,
        raw: error,
        normalized: {
          code: normalizedCode,
          rawCode: rawCode || normalizedCode,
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

export const submitUas7Score = submitUas7DailyScore;

/**
 * `PUT /api/v1/uas7-scores/{uas7_score_id}` — Update an existing daily UAS7 score.
 */
export async function updateUas7DailyScore(
  scoreId: string,
  payload: Uas7UpdateDailyScorePayload,
  options?: Uas7RepositoryOptions,
): Promise<Uas7HistoryEntry> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(UAS7_UPDATE_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: UAS7_UPDATE_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }

  const trimmedScoreId = scoreId.trim();
  if (!trimmedScoreId) {
    throw new ApiError('Thiếu mã bản ghi điểm UAS7 cần cập nhật.', {
      code: '1001',
    });
  }

  if (!isValidScoreLevel(payload.hss7) || !isValidScoreLevel(payload.iss7)) {
    throw new ApiError('Điểm HSS7 và ISS7 phải nằm trong khoảng từ 0 đến 3.', {
      code: '1001',
    });
  }

  const requestBody = {
    hss_score: payload.hss7,
    iss_score: payload.iss7,
    ...(payload.note !== undefined ? { note: payload.note } : {}),
    ...(payload.medication_adherence_status !== undefined
      ? {
          medication_adherence_status: payload.medication_adherence_status,
        }
      : {}),
  };

  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const rawResponse = useMock
    ? await mockUpdateUas7DailyScore(trimmedScoreId, payload)
    : (
        await apiClient.put(
          `/api/v1/uas7-scores/${encodeURIComponent(trimmedScoreId)}`,
          requestBody,
        )
      ).data;

  return uas7HistoryEntrySchema.parse(unwrapEnvelopeData(rawResponse));
}

export const updateUas7Score = updateUas7DailyScore;

/**
 * `GET /api/v1/uas7-scores/patient/{patient_id}` — Fetch UAS7 scoring history
 * (coerced and sorted ascending by `score_date`).
 */
export async function getUas7History(
  params?: Uas7HistoryQueryParams,
  options?: Uas7RepositoryOptions,
): Promise<Uas7HistoryEntry[]> {
  const useMock = options?.useMock ?? isMockEnabled('uas7');
  if (useMock) {
    const rawResponse = await mockGetUas7History(params);
    const parsed = z
      .array(uas7HistoryEntrySchema)
      .parse(extractArray(rawResponse));
    return sortEntriesByDateAsc(parsed);
  }

  const patientId = resolvePatientId(params?.patient_id);
  if (!patientId) {
    throw new ApiError('Thiếu mã bệnh nhân để tải lịch sử UAS7.', {
      code: '1001',
    });
  }

  const queryParams: Record<string, string> = {};
  if (params?.from_date) {
    queryParams.from_date = params.from_date;
  }
  if (params?.to_date) {
    queryParams.to_date = params.to_date;
  }
  if (params?.cycle_id) {
    queryParams.cycle_id = params.cycle_id;
  }

  const hasQuery = Object.keys(queryParams).length > 0;
  try {
    const rawResponse = (
      await apiClient.get(
        `/api/v1/uas7-scores/patient/${encodeURIComponent(patientId)}`,
        hasQuery ? { params: queryParams } : undefined,
      )
    ).data;

    const parsed = z
      .array(uas7HistoryEntrySchema)
      .parse(extractArray(rawResponse));
    return sortEntriesByDateAsc(parsed);
  } catch (error) {
    if (isUas7IneligibleOrNotFoundError(error)) {
      return [];
    }
    throw error;
  }
}

/**
 * `GET /api/v1/patients/{patient_id}/uas7-cycles` — Fetch 7-day UAS7 cycles for a patient.
 */
export async function getUas7Cycles(
  patientId?: string,
  options?: Uas7RepositoryOptions,
): Promise<Uas7CycleResponse[]> {
  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const resolvedPatientId = resolvePatientId(patientId);

  if (!useMock && !resolvedPatientId) {
    throw new ApiError('Thiếu mã bệnh nhân để tải chu kỳ UAS7.', {
      code: '1001',
    });
  }

  try {
    const rawResponse = useMock
      ? await mockGetUas7Cycles(resolvedPatientId || undefined)
      : (
          await apiClient.get(
            `/api/v1/patients/${encodeURIComponent(
              resolvedPatientId,
            )}/uas7-cycles`,
          )
        ).data;

    return z.array(uas7CycleSchema).parse(extractArray(rawResponse));
  } catch (error) {
    if (!useMock && isUas7IneligibleOrNotFoundError(error)) {
      return [];
    }
    throw error;
  }
}

/**
 * `POST /api/v1/patients/{patient_id}/uas7-cycles` — Create a new 7-day UAS7 cycle.
 */
export async function createUas7Cycle(
  patientId: string,
  payload: CreateUas7CycleRequest,
  options?: Uas7RepositoryOptions,
): Promise<Uas7CycleResponse> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(UAS7_CYCLE_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: UAS7_CYCLE_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }

  const resolvedPatientId = resolvePatientId(patientId);
  if (!resolvedPatientId) {
    throw new ApiError('Thiếu mã bệnh nhân để tạo chu kỳ UAS7.', {
      code: '1001',
    });
  }

  if (!isValidScoreDate(payload.start_date)) {
    throw new ApiError('Ngày bắt đầu chu kỳ không hợp lệ (YYYY-MM-DD).', {
      code: '1001',
    });
  }

  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const rawResponse = useMock
    ? await mockCreateUas7Cycle(resolvedPatientId, payload)
    : (
        await apiClient.post(
          `/api/v1/patients/${encodeURIComponent(
            resolvedPatientId,
          )}/uas7-cycles`,
          payload,
        )
      ).data;

  return uas7CycleSchema.parse(unwrapEnvelopeData(rawResponse));
}

/**
 * `GET /api/v1/uas7-cycles/{id}` — Fetch 7-day UAS7 cycle detail including `logs[]`.
 */
export async function getUas7CycleDetail(
  cycleId: string,
  options?: Uas7RepositoryOptions,
): Promise<Uas7CycleDetailResponse> {
  const trimmedCycleId = cycleId.trim();
  if (!trimmedCycleId) {
    throw new ApiError('Thiếu mã chu kỳ UAS7.', {
      code: '1001',
    });
  }

  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const rawResponse = useMock
    ? await mockGetUas7CycleDetail(trimmedCycleId)
    : (
        await apiClient.get(
          `/api/v1/uas7-cycles/${encodeURIComponent(trimmedCycleId)}`,
        )
      ).data;

  return uas7CycleDetailSchema.parse(unwrapEnvelopeData(rawResponse));
}

/**
 * `PUT /api/v1/uas7-cycles/{id}` — Update a 7-day UAS7 cycle.
 */
export async function updateUas7Cycle(
  cycleId: string,
  payload: UpdateUas7CycleRequest,
  options?: Uas7RepositoryOptions,
): Promise<Uas7CycleResponse> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(UAS7_CYCLE_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: UAS7_CYCLE_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }

  const trimmedCycleId = cycleId.trim();
  if (!trimmedCycleId) {
    throw new ApiError('Thiếu mã chu kỳ UAS7.', {
      code: '1001',
    });
  }

  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const rawResponse = useMock
    ? await mockUpdateUas7Cycle(trimmedCycleId, payload)
    : (
        await apiClient.put(
          `/api/v1/uas7-cycles/${encodeURIComponent(trimmedCycleId)}`,
          payload,
        )
      ).data;

  return uas7CycleSchema.parse(unwrapEnvelopeData(rawResponse));
}
