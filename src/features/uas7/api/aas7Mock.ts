import type {
  CreateAasScoreRequest,
  UpdateAasScoreRequest,
} from '../../../contracts/aas7.contract';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import { ApiError } from '../../../core/api/apiClient';
import {
  addDaysToScoreDate,
  formatLocalScoreDate,
} from '../utils/uas7Calculator';
import {
  DEFAULT_MOCK_MEDICAL_RECORD_ID,
  DEFAULT_MOCK_PATIENT_ID,
} from './uas7Mock';

/**
 * Raw OpenAPI shapes with string-encoded booleans/numbers
 * so mock mode exercises the same Zod coercion path as live APIs.
 */
export interface RawAasScoreResponse {
  aas_id: string | number;
  record_id: string | number;
  patient_id: string | number;
  tracking_date: string;
  has_swelling_episode: boolean | string;
  onset_at: string | null;
  discomfort_level: number | string;
  activity_limitation: number | string;
  appearance_impact: number | string;
  overall_severity: number | string;
  daily_aas_score: number | string;
  updated_at: string | null;
}

export interface RawAas7DailyScoreResponse {
  aas7_score_id: string | number;
  patient_id: string | number;
  chronic_record_id: string | number;
  tracking_date: string;
  has_swelling_episode: boolean | string;
  onset_time: string | null;
  discomfort_level: number | string;
  activity_limitation: number | string;
  appearance_impact: number | string;
  overall_severity: number | string;
  daily_aas_score: number | string;
  updated_at: string | null;
}

interface StoredAas7Record {
  id: string;
  record_id: string;
  patient_id: string;
  tracking_date: string;
  has_swelling_episode: boolean;
  onset_at: string | null;
  discomfort_level: number;
  activity_limitation: number;
  appearance_impact: number;
  overall_severity: number;
  daily_aas_score: number;
  updated_at: string;
}

function createInitialMockRecords(): StoredAas7Record[] {
  const today = formatLocalScoreDate(new Date());
  return [
    {
      id: 'aas7-mock-1',
      record_id: DEFAULT_MOCK_MEDICAL_RECORD_ID,
      patient_id: DEFAULT_MOCK_PATIENT_ID,
      tracking_date: addDaysToScoreDate(today, -2),
      has_swelling_episode: true,
      onset_at: '08:30',
      discomfort_level: 2,
      activity_limitation: 1,
      appearance_impact: 1,
      overall_severity: 2,
      daily_aas_score: 6,
      updated_at: `${addDaysToScoreDate(today, -2)}T09:00:00+07:00`,
    },
    {
      id: 'aas7-mock-2',
      record_id: DEFAULT_MOCK_MEDICAL_RECORD_ID,
      patient_id: DEFAULT_MOCK_PATIENT_ID,
      tracking_date: addDaysToScoreDate(today, -1),
      has_swelling_episode: false,
      onset_at: null,
      discomfort_level: 0,
      activity_limitation: 0,
      appearance_impact: 0,
      overall_severity: 0,
      daily_aas_score: 0,
      updated_at: `${addDaysToScoreDate(today, -1)}T20:15:00+07:00`,
    },
  ];
}

let mockRecords: StoredAas7Record[] = createInitialMockRecords();
let nextMockId = 3;

export function resetMockAas7State(): void {
  mockRecords = createInitialMockRecords();
  nextMockId = 3;
}

function toAasScoreResponse(record: StoredAas7Record): RawAasScoreResponse {
  return {
    aas_id: record.id,
    record_id: record.record_id,
    patient_id: record.patient_id,
    tracking_date: record.tracking_date,
    has_swelling_episode: String(record.has_swelling_episode),
    onset_at: record.onset_at,
    discomfort_level: String(record.discomfort_level),
    activity_limitation: String(record.activity_limitation),
    appearance_impact: String(record.appearance_impact),
    overall_severity: String(record.overall_severity),
    daily_aas_score: String(record.daily_aas_score),
    updated_at: record.updated_at,
  };
}

function toDailyScoreResponse(
  record: StoredAas7Record,
): RawAas7DailyScoreResponse {
  return {
    aas7_score_id: record.id,
    patient_id: record.patient_id,
    chronic_record_id: record.record_id,
    tracking_date: record.tracking_date,
    has_swelling_episode: String(record.has_swelling_episode),
    onset_time: record.onset_at,
    discomfort_level: String(record.discomfort_level),
    activity_limitation: String(record.activity_limitation),
    appearance_impact: String(record.appearance_impact),
    overall_severity: String(record.overall_severity),
    daily_aas_score: String(record.daily_aas_score),
    updated_at: record.updated_at,
  };
}

function assertScoreInRange(value: number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }
  if (!Number.isInteger(value) || value < 0 || value > 3) {
    throw new ApiError(
      'Điểm đánh giá AAS7 phải nằm trong khoảng từ 0 đến 3.',
      {
        code: '1001',
        status: 400,
        normalized: {
          code: '1001',
          rawCode: 'AAS7_SCORE_OUT_OF_RANGE',
          httpStatus: 400,
          message: 'Điểm đánh giá AAS7 phải nằm trong khoảng từ 0 đến 3.',
          isAuthExpired: false,
          retryable: false,
        },
      },
    );
  }
  return value;
}

export async function mockCreateAas7Score(
  payload: CreateAasScoreRequest,
): Promise<SlideApiEnvelope<RawAasScoreResponse>> {
  const existing = mockRecords.find(r => r.tracking_date === payload.date);
  if (existing) {
    throw new ApiError(
      'Bạn đã ghi nhận nhật ký phù mạch AAS7 cho ngày này rồi.',
      {
        code: '1005',
        status: 409,
        normalized: {
          code: '1005',
          rawCode: 'AAS7_RECORD_ALREADY_EXISTS_TODAY',
          httpStatus: 409,
          message: 'Bạn đã ghi nhận nhật ký phù mạch AAS7 cho ngày này rồi.',
          isAuthExpired: false,
          retryable: false,
        },
      },
    );
  }

  const discomfort = payload.has_swelling_episode
    ? assertScoreInRange(payload.discomfort_level)
    : 0;
  const activity = payload.has_swelling_episode
    ? assertScoreInRange(payload.activity_limitation)
    : 0;
  const appearance = payload.has_swelling_episode
    ? assertScoreInRange(payload.appearance_impact)
    : 0;
  const overall = payload.has_swelling_episode
    ? assertScoreInRange(payload.overall_severity)
    : 0;

  const created: StoredAas7Record = {
    id: `aas7-mock-${nextMockId++}`,
    record_id: String(payload.record_id),
    patient_id: DEFAULT_MOCK_PATIENT_ID,
    tracking_date: payload.date,
    has_swelling_episode: payload.has_swelling_episode,
    onset_at: payload.has_swelling_episode ? payload.onset_at ?? null : null,
    discomfort_level: discomfort,
    activity_limitation: activity,
    appearance_impact: appearance,
    overall_severity: overall,
    daily_aas_score: discomfort + activity + appearance + overall,
    updated_at: new Date().toISOString(),
  };

  mockRecords.push(created);

  return {
    code: '200',
    message: 'OK',
    data: toAasScoreResponse(created),
  };
}

export async function mockUpdateAas7Score(
  aas7ScoreId: string,
  payload: UpdateAasScoreRequest,
): Promise<SlideApiEnvelope<RawAasScoreResponse>> {
  const index = mockRecords.findIndex(r => r.id === aas7ScoreId);
  if (index < 0) {
    throw new ApiError('Không tìm thấy bản ghi nhật ký phù mạch AAS7.', {
      code: '1004',
      status: 404,
      normalized: {
        code: '1004',
        rawCode: 'AAS7_RECORD_NOT_FOUND',
        httpStatus: 404,
        message: 'Không tìm thấy bản ghi nhật ký phù mạch AAS7.',
        isAuthExpired: false,
        retryable: false,
      },
    });
  }

  const discomfort = payload.has_swelling_episode
    ? assertScoreInRange(payload.discomfort_level)
    : 0;
  const activity = payload.has_swelling_episode
    ? assertScoreInRange(payload.activity_limitation)
    : 0;
  const appearance = payload.has_swelling_episode
    ? assertScoreInRange(payload.appearance_impact)
    : 0;
  const overall = payload.has_swelling_episode
    ? assertScoreInRange(payload.overall_severity)
    : 0;

  const updated: StoredAas7Record = {
    ...mockRecords[index],
    has_swelling_episode: payload.has_swelling_episode,
    onset_at: payload.has_swelling_episode ? payload.onset_at ?? null : null,
    discomfort_level: discomfort,
    activity_limitation: activity,
    appearance_impact: appearance,
    overall_severity: overall,
    daily_aas_score: discomfort + activity + appearance + overall,
    updated_at: new Date().toISOString(),
  };

  mockRecords[index] = updated;

  return {
    code: '200',
    message: 'OK',
    data: toAasScoreResponse(updated),
  };
}

export async function mockGetAas7ScoresByPatient(
  _patientId?: string,
  params?: { from_date?: string; to_date?: string },
): Promise<SlideApiEnvelope<RawAas7DailyScoreResponse[]>> {
  const filtered = mockRecords.filter(record => {
    if (params?.from_date && record.tracking_date < params.from_date) {
      return false;
    }
    if (params?.to_date && record.tracking_date > params.to_date) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) =>
    a.tracking_date.localeCompare(b.tracking_date),
  );

  return {
    code: '200',
    message: 'OK',
    data: sorted.map(toDailyScoreResponse),
  };
}
