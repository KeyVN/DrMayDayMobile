import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  Uas7HistoryParams,
  Uas7SubmitPayload,
} from '../../../contracts/uas7.contract';
import { ApiError } from '../../../core/api/apiClient';
import {
  addDaysToScoreDate,
  formatLocalScoreDate,
} from '../utils/uas7Calculator';

export const DEFAULT_MOCK_MEDICAL_RECORD_ID = 'mr-active-001';

/**
 * Raw Slide APIs shapes (SLIDE 6) with string-encoded booleans/numbers
 * so mock mode exercises the exact same Zod coercion path as live APIs (ADR-0005).
 */
export interface RawUas7Eligibility {
  eligible: string | boolean;
  medical_record_id?: string | null;
  reason?: string | null;
}

export interface RawUas7HistoryEntry {
  id: string | number;
  medical_record_id?: string;
  score_date: string;
  hss7: string | number;
  iss7: string | number;
  daily_total: string | number;
  note?: string | null;
  created_at?: string;
}

function createInitialMockHistory(): RawUas7HistoryEntry[] {
  const today = formatLocalScoreDate(new Date());
  const seed: Array<{
    offset: number;
    hss7: number;
    iss7: number;
    note: string | null;
  }> = [
    { offset: -6, hss7: 2, iss7: 2, note: 'Nổi mẩn sau ăn hải sản' },
    { offset: -5, hss7: 2, iss7: 1, note: null },
    { offset: -4, hss7: 1, iss7: 2, note: 'Giảm ngứa buổi sáng' },
    { offset: -3, hss7: 1, iss7: 1, note: null },
    { offset: -2, hss7: 2, iss7: 2, note: 'Ngứa lại vào chiều tối' },
    { offset: -1, hss7: 1, iss7: 2, note: 'Đã uống thuốc kháng histamin' },
  ];

  return seed.map((item, idx) => {
    const scoreDate = addDaysToScoreDate(today, item.offset);
    return {
      id: `uas7-mock-${idx + 1}`,
      medical_record_id: DEFAULT_MOCK_MEDICAL_RECORD_ID,
      score_date: scoreDate,
      hss7: String(item.hss7),
      iss7: String(item.iss7),
      daily_total: String(item.hss7 + item.iss7),
      note: item.note,
      created_at: `${scoreDate}T08:30:00+07:00`,
    };
  });
}

let mockEligibilityState: RawUas7Eligibility = {
  eligible: 'true',
  medical_record_id: DEFAULT_MOCK_MEDICAL_RECORD_ID,
  reason: null,
};

let mockHistoryState: RawUas7HistoryEntry[] = createInitialMockHistory();
let mockNextId = 100;

export function setMockUas7Eligibility(next: RawUas7Eligibility): void {
  mockEligibilityState = { ...next };
}

export function setMockUas7History(entries: RawUas7HistoryEntry[]): void {
  mockHistoryState = entries.map(item => ({ ...item }));
}

export function resetMockUas7State(): void {
  mockEligibilityState = {
    eligible: 'true',
    medical_record_id: DEFAULT_MOCK_MEDICAL_RECORD_ID,
    reason: null,
  };
  mockHistoryState = createInitialMockHistory();
  mockNextId = 100;
}

export async function mockCheckUas7Eligibility(): Promise<
  SlideApiEnvelope<RawUas7Eligibility>
> {
  return {
    code: '1000',
    message: 'OK',
    data: { ...mockEligibilityState },
  };
}

export async function mockSubmitUas7DailyScore(
  payload: Uas7SubmitPayload,
): Promise<SlideApiEnvelope<RawUas7HistoryEntry>> {
  const duplicated = mockHistoryState.some(
    entry =>
      entry.score_date === payload.score_date &&
      (!entry.medical_record_id ||
        entry.medical_record_id === payload.medical_record_id),
  );

  if (duplicated) {
    throw new ApiError(
      'Bạn đã chấm điểm UAS7 cho ngày này rồi. Mỗi ngày chỉ được gửi một lần.',
      {
        code: '1010',
        status: 409,
        normalized: {
          code: '1010',
          rawCode: '1010',
          httpStatus: 409,
          message:
            'Bạn đã chấm điểm UAS7 cho ngày này rồi. Mỗi ngày chỉ được gửi một lần.',
          isAuthExpired: false,
          retryable: false,
        },
      },
    );
  }

  mockNextId += 1;
  const created: RawUas7HistoryEntry = {
    id: `uas7-mock-${mockNextId}`,
    medical_record_id: payload.medical_record_id,
    score_date: payload.score_date,
    hss7: String(payload.hss7),
    iss7: String(payload.iss7),
    daily_total: String(payload.hss7 + payload.iss7),
    note: payload.note ?? null,
    created_at: new Date().toISOString(),
  };

  mockHistoryState = [...mockHistoryState, created];

  return {
    code: '1001',
    message: 'Created successfully',
    data: { ...created },
  };
}

export async function mockGetUas7History(
  params?: Uas7HistoryParams & { patient_id?: string },
): Promise<SlideApiEnvelope<RawUas7HistoryEntry[]>> {
  const filtered = mockHistoryState.filter(entry => {
    if (
      params?.medical_record_id &&
      entry.medical_record_id &&
      entry.medical_record_id !== params.medical_record_id
    ) {
      return false;
    }
    if (params?.from_date && entry.score_date < params.from_date) {
      return false;
    }
    if (params?.to_date && entry.score_date > params.to_date) {
      return false;
    }
    return true;
  });

  return {
    code: '1000',
    message: 'OK',
    data: filtered.map(item => ({ ...item })),
  };
}
