import { z } from 'zod';
import {
  AAS7_SCORE_MAX,
  AAS7_SCORE_MIN,
  type Aas7DailyScoreResponse,
  type Aas7HistoryParams,
  type Aas7ScoreLevel,
  type AasScoreResponse,
  type CreateAasScoreRequest,
  type UpdateAasScoreRequest,
} from '../../../contracts/aas7.contract';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import {
  zodOptionalStringNumber,
  zodStringBoolean,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import { isValidScoreDate } from '../utils/uas7Calculator';
import {
  mockCreateAas7Score,
  mockGetAas7ScoresByPatient,
  mockUpdateAas7Score,
} from './aas7Mock';

export const AAS7_DUPLICATE_ERROR_MESSAGE =
  'Bạn đã ghi nhận nhật ký phù mạch AAS7 cho ngày này rồi. Bạn có thể cập nhật bản ghi hiện có.';

export const AAS7_OUT_OF_RANGE_ERROR_MESSAGE =
  'Điểm đánh giá AAS7 phải nằm trong khoảng từ 0 đến 3.';

export const AAS7_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể gửi hoặc cập nhật nhật ký phù mạch AAS7 khi mất kết nối mạng.';

export const AAS7_QUERY_KEYS = {
  all: ['aas7'] as const,
  byPatient: (params?: Aas7HistoryParams) =>
    ['aas7', 'patient', params ?? {}] as const,
};

const aas7ScoreLevelSchema: z.ZodType<Aas7ScoreLevel> = zodStringNumber.pipe(
  z
    .number()
    .int()
    .min(AAS7_SCORE_MIN)
    .max(AAS7_SCORE_MAX)
    .transform(value => value as Aas7ScoreLevel),
);

const optionalScoreLevelSchema: z.ZodType<Aas7ScoreLevel> = z
  .union([aas7ScoreLevelSchema, z.null(), z.undefined()])
  .transform(value => value ?? (0 as Aas7ScoreLevel));

const stringIdSchema = z.union([z.string(), z.number()]).transform(String);

export function calculateDailyAasScore(
  hasSwellingEpisode: boolean,
  discomfortLevel: Aas7ScoreLevel = 0,
  activityLimitation: Aas7ScoreLevel = 0,
  appearanceImpact: Aas7ScoreLevel = 0,
  overallSeverity: Aas7ScoreLevel = 0,
): number {
  if (!hasSwellingEpisode) {
    return 0;
  }
  return (
    discomfortLevel +
    activityLimitation +
    appearanceImpact +
    overallSeverity
  );
}

const aasScoreResponseSchema: z.ZodType<AasScoreResponse> = z
  .object({
    aas_id: stringIdSchema.optional(),
    aas7_score_id: stringIdSchema.optional(),
    record_id: stringIdSchema.optional(),
    chronic_record_id: stringIdSchema.optional(),
    patient_id: stringIdSchema.optional(),
    tracking_date: z.string(),
    has_swelling_episode: zodStringBoolean,
    onset_at: z.string().nullable().optional(),
    onset_time: z.string().nullable().optional(),
    discomfort_level: optionalScoreLevelSchema,
    activity_limitation: optionalScoreLevelSchema,
    appearance_impact: optionalScoreLevelSchema,
    overall_severity: optionalScoreLevelSchema,
    daily_aas_score: zodOptionalStringNumber.optional(),
    updated_at: z.string().nullable().optional(),
  })
  .transform(parsed => {
    const discomfort = parsed.has_swelling_episode
      ? parsed.discomfort_level
      : (0 as Aas7ScoreLevel);
    const activity = parsed.has_swelling_episode
      ? parsed.activity_limitation
      : (0 as Aas7ScoreLevel);
    const appearance = parsed.has_swelling_episode
      ? parsed.appearance_impact
      : (0 as Aas7ScoreLevel);
    const overall = parsed.has_swelling_episode
      ? parsed.overall_severity
      : (0 as Aas7ScoreLevel);
    return {
      aas_id: parsed.aas_id ?? parsed.aas7_score_id ?? '',
      record_id: parsed.record_id ?? parsed.chronic_record_id ?? '',
      patient_id: parsed.patient_id ?? '',
      tracking_date: parsed.tracking_date,
      has_swelling_episode: parsed.has_swelling_episode,
      onset_at: parsed.has_swelling_episode
        ? parsed.onset_at ?? parsed.onset_time ?? null
        : null,
      discomfort_level: discomfort,
      activity_limitation: activity,
      appearance_impact: appearance,
      overall_severity: overall,
      daily_aas_score:
        parsed.daily_aas_score ??
        calculateDailyAasScore(
          parsed.has_swelling_episode,
          discomfort,
          activity,
          appearance,
          overall,
        ),
      updated_at: parsed.updated_at ?? null,
    };
  });

const aas7DailyScoreResponseSchema: z.ZodType<Aas7DailyScoreResponse> = z
  .object({
    aas7_score_id: stringIdSchema.optional(),
    aas_id: stringIdSchema.optional(),
    patient_id: stringIdSchema.optional(),
    chronic_record_id: stringIdSchema.optional(),
    record_id: stringIdSchema.optional(),
    tracking_date: z.string(),
    has_swelling_episode: zodStringBoolean,
    onset_time: z.string().nullable().optional(),
    onset_at: z.string().nullable().optional(),
    discomfort_level: optionalScoreLevelSchema,
    activity_limitation: optionalScoreLevelSchema,
    appearance_impact: optionalScoreLevelSchema,
    overall_severity: optionalScoreLevelSchema,
    daily_aas_score: zodOptionalStringNumber.optional(),
    updated_at: z.string().nullable().optional(),
  })
  .transform(parsed => {
    const discomfort = parsed.has_swelling_episode
      ? parsed.discomfort_level
      : (0 as Aas7ScoreLevel);
    const activity = parsed.has_swelling_episode
      ? parsed.activity_limitation
      : (0 as Aas7ScoreLevel);
    const appearance = parsed.has_swelling_episode
      ? parsed.appearance_impact
      : (0 as Aas7ScoreLevel);
    const overall = parsed.has_swelling_episode
      ? parsed.overall_severity
      : (0 as Aas7ScoreLevel);
    return {
      aas7_score_id: parsed.aas7_score_id ?? parsed.aas_id ?? '',
      patient_id: parsed.patient_id ?? '',
      chronic_record_id: parsed.chronic_record_id ?? parsed.record_id ?? '',
      tracking_date: parsed.tracking_date,
      has_swelling_episode: parsed.has_swelling_episode,
      onset_time: parsed.has_swelling_episode
        ? parsed.onset_time ?? parsed.onset_at ?? null
        : null,
      discomfort_level: discomfort,
      activity_limitation: activity,
      appearance_impact: appearance,
      overall_severity: overall,
      daily_aas_score:
        parsed.daily_aas_score ??
        calculateDailyAasScore(
          parsed.has_swelling_episode,
          discomfort,
          activity,
          appearance,
          overall,
        ),
      updated_at: parsed.updated_at ?? null,
    };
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
  return getSessionState().user?.id?.trim() ?? '';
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

export function isDuplicateAas7Error(error: unknown): boolean {
  const { code, rawCode, message } = extractErrorMeta(error);
  if (rawCode === 'AAS7_RECORD_ALREADY_EXISTS_TODAY') {
    return true;
  }
  if (code === '1005') {
    const normalizedMsg = message.toLowerCase();
    return (
      normalizedMsg.includes('already') ||
      normalizedMsg.includes('tồn tại') ||
      normalizedMsg.includes('ghi nhận') ||
      normalizedMsg.includes('duplicate') ||
      normalizedMsg.includes('today')
    );
  }
  return false;
}

export function isAas7ScoreOutOfRangeError(error: unknown): boolean {
  const { code, rawCode } = extractErrorMeta(error);
  return rawCode === 'AAS7_SCORE_OUT_OF_RANGE' || code === '1001';
}

function validateAas7ScoreField(value: number | null | undefined): void {
  if (value === null || value === undefined) {
    return;
  }
  if (
    !Number.isInteger(value) ||
    value < AAS7_SCORE_MIN ||
    value > AAS7_SCORE_MAX
  ) {
    throw new ApiError(AAS7_OUT_OF_RANGE_ERROR_MESSAGE, {
      code: '1001',
      status: 400,
      normalized: {
        code: '1001',
        rawCode: 'AAS7_SCORE_OUT_OF_RANGE',
        httpStatus: 400,
        message: AAS7_OUT_OF_RANGE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: false,
      },
    });
  }
}

export interface Aas7RepositoryOptions {
  useMock?: boolean;
}

/**
 * `POST /api/v1/aas7-scores` — Create a daily AAS7 angioedema diary score.
 */
export async function createAas7Score(
  payload: CreateAasScoreRequest,
  options?: Aas7RepositoryOptions,
): Promise<AasScoreResponse> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(AAS7_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: AAS7_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }

  const recordIdStr = String(payload.record_id ?? '').trim();
  if (!recordIdStr) {
    throw new ApiError('Thiếu mã hồ sơ bệnh án đang hoạt động.', {
      code: '1005',
    });
  }

  if (!isValidScoreDate(payload.date)) {
    throw new ApiError('Ngày ghi nhận không hợp lệ (định dạng YYYY-MM-DD).', {
      code: '1001',
    });
  }

  if (payload.has_swelling_episode) {
    validateAas7ScoreField(payload.discomfort_level);
    validateAas7ScoreField(payload.activity_limitation);
    validateAas7ScoreField(payload.appearance_impact);
    validateAas7ScoreField(payload.overall_severity);
  }

  const requestBody: CreateAasScoreRequest = {
    record_id: toNumericIdIfPossible(recordIdStr),
    date: payload.date,
    has_swelling_episode: payload.has_swelling_episode,
    onset_at: payload.has_swelling_episode
      ? payload.onset_at?.trim() || null
      : null,
    discomfort_level: payload.has_swelling_episode
      ? payload.discomfort_level ?? 0
      : 0,
    activity_limitation: payload.has_swelling_episode
      ? payload.activity_limitation ?? 0
      : 0,
    appearance_impact: payload.has_swelling_episode
      ? payload.appearance_impact ?? 0
      : 0,
    overall_severity: payload.has_swelling_episode
      ? payload.overall_severity ?? 0
      : 0,
  };

  const useMock = options?.useMock ?? isMockEnabled('uas7');

  try {
    const rawResponse = useMock
      ? await mockCreateAas7Score(requestBody)
      : (await apiClient.post('/api/v1/aas7-scores', requestBody)).data;

    return aasScoreResponseSchema.parse(unwrapEnvelopeData(rawResponse));
  } catch (error) {
    if (isDuplicateAas7Error(error)) {
      const message =
        extractErrorMeta(error).message.trim() || AAS7_DUPLICATE_ERROR_MESSAGE;
      throw new ApiError(message, {
        code: '1005',
        status: 409,
        raw: error,
        normalized: {
          code: '1005',
          rawCode: 'AAS7_RECORD_ALREADY_EXISTS_TODAY',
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
 * `PUT /api/v1/aas7-scores/{aas7_score_id}` — Update an existing daily AAS7 diary score.
 */
export async function updateAas7Score(
  aas7ScoreId: string,
  payload: UpdateAasScoreRequest,
  options?: Aas7RepositoryOptions,
): Promise<AasScoreResponse> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(AAS7_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: AAS7_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }

  const trimmedId = aas7ScoreId.trim();
  if (!trimmedId) {
    throw new ApiError('Thiếu mã bản ghi AAS7 cần cập nhật.', {
      code: '1001',
    });
  }

  if (payload.has_swelling_episode) {
    validateAas7ScoreField(payload.discomfort_level);
    validateAas7ScoreField(payload.activity_limitation);
    validateAas7ScoreField(payload.appearance_impact);
    validateAas7ScoreField(payload.overall_severity);
  }

  const requestBody: UpdateAasScoreRequest = {
    has_swelling_episode: payload.has_swelling_episode,
    onset_at: payload.has_swelling_episode
      ? payload.onset_at?.trim() || null
      : null,
    discomfort_level: payload.has_swelling_episode
      ? payload.discomfort_level ?? 0
      : 0,
    activity_limitation: payload.has_swelling_episode
      ? payload.activity_limitation ?? 0
      : 0,
    appearance_impact: payload.has_swelling_episode
      ? payload.appearance_impact ?? 0
      : 0,
    overall_severity: payload.has_swelling_episode
      ? payload.overall_severity ?? 0
      : 0,
  };

  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const rawResponse = useMock
    ? await mockUpdateAas7Score(trimmedId, requestBody)
    : (
        await apiClient.put(
          `/api/v1/aas7-scores/${encodeURIComponent(trimmedId)}`,
          requestBody,
        )
      ).data;

  return aasScoreResponseSchema.parse(unwrapEnvelopeData(rawResponse));
}

/**
 * `GET /api/v1/aas7-scores/patient/{patient_id}` — Fetch AAS7 diary history for a patient.
 */
export async function getAas7ScoresByPatient(
  params?: Aas7HistoryParams,
  options?: Aas7RepositoryOptions,
): Promise<Aas7DailyScoreResponse[]> {
  const useMock = options?.useMock ?? isMockEnabled('uas7');
  const patientId = resolvePatientId(params?.patient_id);

  if (!useMock && !patientId) {
    throw new ApiError('Thiếu mã bệnh nhân để tải nhật ký AAS7.', {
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

  const hasQuery = Object.keys(queryParams).length > 0;
  const rawResponse = useMock
    ? await mockGetAas7ScoresByPatient(patientId || undefined, queryParams)
    : (
        await apiClient.get(
          `/api/v1/aas7-scores/patient/${encodeURIComponent(patientId)}`,
          hasQuery ? { params: queryParams } : undefined,
        )
      ).data;

  const parsed = z
    .array(aas7DailyScoreResponseSchema)
    .parse(extractArray(rawResponse));

  return [...parsed].sort((a, b) =>
    a.tracking_date.localeCompare(b.tracking_date),
  );
}
