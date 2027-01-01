import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  CreateUas7CycleRequest,
  Uas7HistoryParams,
  Uas7SubmitPayload,
  Uas7UpdateDailyScorePayload,
  UpdateUas7CycleRequest,
} from '../../../contracts/uas7.contract';
import { ApiError } from '../../../core/api/apiClient';
import {
  addDaysToScoreDate,
  formatLocalScoreDate,
} from '../utils/uas7Calculator';

export const DEFAULT_MOCK_MEDICAL_RECORD_ID = 'mr-active-001';
export const DEFAULT_MOCK_PATIENT_ID = 'patient-mock-001';
export const DEFAULT_MOCK_CYCLE_ID = 'cycle-mock-001';

/**
 * Raw OpenAPI & legacy shapes with string-encoded booleans/numbers
 * so mock mode exercises the exact same Zod coercion path as live APIs.
 */
export interface RawUas7Eligibility {
  is_eligible?: string | boolean;
  active_record_id?: string | number | null;
  active_cycle_id?: string | number | null;
  current_day_in_cycle?: string | number | null;
  scored_today?: string | boolean;
  today_score_id?: string | number | null;
  eligible?: string | boolean;
  medical_record_id?: string | number | null;
  reason?: string | null;
}

export interface RawUas7ScoreResponse {
  uas7_id: string | number;
  record_id?: string | number | null;
  cycle_id?: string | number | null;
  hss_score: string | number;
  iss_score: string | number;
  total_score: string | number;
  score_date: string;
  cycle_day_number?: string | number | null;
  daily_status?: string | null;
  medication_adherence_status?: string | null;
  note?: string | null;
  created_at?: string | null;
}

export interface RawUas7HistoryEntry {
  id?: string | number;
  uas7_id?: string | number;
  medical_record_id?: string;
  record_id?: string | number;
  cycle_id?: string | number | null;
  score_date: string;
  cycle_day_number?: string | number | null;
  hss7?: string | number;
  iss7?: string | number;
  hss_score?: string | number;
  iss_score?: string | number;
  daily_total?: string | number;
  total_score?: string | number;
  daily_status?: string | null;
  medication_adherence_status?: string | null;
  note?: string | null;
  created_at?: string | null;
}

export interface RawUas7DailyScoreResponse {
  uas7_score_id: string | number | null;
  uas7_id?: string | number | null;
  cycle_id?: string | number | null;
  record_id?: string | number | null;
  chronic_record_id?: string | number | null;
  patient_id?: string | number | null;
  score_date: string | number | null;
  cycle_day_number?: string | number | null;
  hss_score: string | number | null;
  iss_score: string | number | null;
  total_score?: string | number | null;
  daily_uas_score?: string | number | null;
  medication_adherence_status?: string | number | null;
  daily_status?: string | number | null;
  note?: string | null;
  created_at?: string | null;
  updated_at?: string | number | null;
}

export interface RawUas7CycleResponse {
  cycle_id: string | number;
  patient_id: string | number;
  start_date: string;
  end_date: string;
  cycle_status: string;
  eligible_day_count: string | number;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RawUas7CycleDetailResponse extends RawUas7CycleResponse {
  logs: RawUas7ScoreResponse[];
}

function createInitialMockHistory(): RawUas7HistoryEntry[] {
  const today = formatLocalScoreDate(new Date());
  const seed: Array<{
    offset: number;
    dayNumber: number;
    hss7: number;
    iss7: number;
    note: string | null;
  }> = [
    {
      offset: -6,
      dayNumber: 1,
      hss7: 2,
      iss7: 2,
      note: 'Nổi mẩn sau ăn hải sản',
    },
    { offset: -5, dayNumber: 2, hss7: 2, iss7: 1, note: null },
    {
      offset: -4,
      dayNumber: 3,
      hss7: 1,
      iss7: 2,
      note: 'Giảm ngứa buổi sáng',
    },
    { offset: -3, dayNumber: 4, hss7: 1, iss7: 1, note: null },
    {
      offset: -2,
      dayNumber: 5,
      hss7: 2,
      iss7: 2,
      note: 'Ngứa lại vào chiều tối',
    },
    {
      offset: -1,
      dayNumber: 6,
      hss7: 1,
      iss7: 2,
      note: 'Đã uống thuốc kháng histamin',
    },
  ];

  return seed.map((item, idx) => {
    const scoreDate = addDaysToScoreDate(today, item.offset);
    const id = `uas7-mock-${idx + 1}`;
    const total = item.hss7 + item.iss7;
    return {
      uas7_id: id,
      record_id: DEFAULT_MOCK_MEDICAL_RECORD_ID,
      cycle_id: DEFAULT_MOCK_CYCLE_ID,
      score_date: scoreDate,
      cycle_day_number: String(item.dayNumber),
      hss_score: String(item.hss7),
      iss_score: String(item.iss7),
      total_score: String(total),
      daily_status: 'HOP_LE',
      medication_adherence_status: null,
      note: item.note,
      created_at: `${scoreDate}T08:30:00+07:00`,
    };
  });
}

function createInitialMockCycles(): RawUas7CycleResponse[] {
  const today = formatLocalScoreDate(new Date());
  const startDate = addDaysToScoreDate(today, -6);
  return [
    {
      cycle_id: DEFAULT_MOCK_CYCLE_ID,
      patient_id: DEFAULT_MOCK_PATIENT_ID,
      start_date: startDate,
      end_date: today,
      cycle_status: 'DANG_HOAT_DONG',
      eligible_day_count: '6',
      created_at: `${startDate}T00:00:00+07:00`,
      updated_at: `${today}T08:30:00+07:00`,
    },
  ];
}

function createDefaultMockEligibility(): RawUas7Eligibility {
  return {
    is_eligible: 'true',
    active_record_id: DEFAULT_MOCK_MEDICAL_RECORD_ID,
    active_cycle_id: DEFAULT_MOCK_CYCLE_ID,
    current_day_in_cycle: '7',
    scored_today: 'false',
    today_score_id: null,
    reason: null,
  };
}

let mockEligibilityState: RawUas7Eligibility = createDefaultMockEligibility();
let mockHistoryState: RawUas7HistoryEntry[] = createInitialMockHistory();
let mockCyclesState: RawUas7CycleResponse[] = createInitialMockCycles();
let mockNextId = 100;
let mockNextCycleId = 10;

function toRawScoreResponse(entry: RawUas7HistoryEntry): RawUas7ScoreResponse {
  const hss = entry.hss_score ?? entry.hss7 ?? '0';
  const iss = entry.iss_score ?? entry.iss7 ?? '0';
  const total =
    entry.total_score ?? entry.daily_total ?? String(Number(hss) + Number(iss));
  return {
    uas7_id: entry.uas7_id ?? entry.id ?? '',
    record_id: entry.record_id ?? entry.medical_record_id ?? null,
    cycle_id: entry.cycle_id ?? DEFAULT_MOCK_CYCLE_ID,
    hss_score: hss,
    iss_score: iss,
    total_score: total,
    score_date: entry.score_date,
    cycle_day_number: entry.cycle_day_number ?? null,
    daily_status: entry.daily_status ?? 'HOP_LE',
    medication_adherence_status: entry.medication_adherence_status ?? null,
    note: entry.note ?? null,
    created_at: entry.created_at ?? null,
  };
}

export function setMockUas7Eligibility(next: RawUas7Eligibility): void {
  mockEligibilityState = { ...next };
}

export function setMockUas7History(entries: RawUas7HistoryEntry[]): void {
  mockHistoryState = entries.map(item => ({ ...item }));
}

export function setMockUas7Cycles(cycles: RawUas7CycleResponse[]): void {
  mockCyclesState = cycles.map(item => ({ ...item }));
}

export function resetMockUas7State(): void {
  mockEligibilityState = createDefaultMockEligibility();
  mockHistoryState = createInitialMockHistory();
  mockCyclesState = createInitialMockCycles();
  mockNextId = 100;
  mockNextCycleId = 10;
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
): Promise<SlideApiEnvelope<RawUas7ScoreResponse>> {
  const duplicated = mockHistoryState.some(entry => {
    const entryRecordId = entry.record_id ?? entry.medical_record_id;
    return (
      entry.score_date === payload.score_date &&
      (!entryRecordId || String(entryRecordId) === payload.medical_record_id)
    );
  });

  if (duplicated) {
    throw new ApiError(
      'Bạn đã chấm điểm UAS7 cho ngày này rồi. Mỗi ngày chỉ được gửi một lần.',
      {
        code: '1005',
        status: 409,
        normalized: {
          code: '1005',
          rawCode: 'UAS7_RECORD_ALREADY_EXISTS_TODAY',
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
  const createdId = `uas7-mock-${mockNextId}`;
  const total = payload.hss7 + payload.iss7;
  const created: RawUas7HistoryEntry = {
    uas7_id: createdId,
    record_id: payload.medical_record_id,
    cycle_id: mockEligibilityState.active_cycle_id ?? DEFAULT_MOCK_CYCLE_ID,
    score_date: payload.score_date,
    cycle_day_number: mockEligibilityState.current_day_in_cycle ?? 7,
    hss_score: String(payload.hss7),
    iss_score: String(payload.iss7),
    total_score: String(total),
    daily_status: 'HOP_LE',
    medication_adherence_status: payload.medication_adherence_status ?? null,
    note: payload.note ?? null,
    created_at: new Date().toISOString(),
  };

  mockHistoryState = [...mockHistoryState, created];

  const today = formatLocalScoreDate(new Date());
  if (payload.score_date === today) {
    mockEligibilityState = {
      ...mockEligibilityState,
      scored_today: 'true',
      today_score_id: createdId,
    };
  }

  return {
    code: '1000',
    message: 'OK',
    data: toRawScoreResponse(created),
  };
}

export async function mockUpdateUas7DailyScore(
  scoreId: string,
  payload: Uas7UpdateDailyScorePayload,
): Promise<SlideApiEnvelope<RawUas7DailyScoreResponse>> {
  const index = mockHistoryState.findIndex(
    entry => String(entry.uas7_id ?? entry.id ?? '') === scoreId,
  );
  if (index === -1) {
    throw new ApiError('Không tìm thấy bản ghi điểm UAS7.', {
      code: '1004',
      status: 404,
    });
  }

  const existing = mockHistoryState[index];
  const dailyTotal = payload.hss7 + payload.iss7;
  const updatedAt = new Date().toISOString();
  const updatedEntry: RawUas7HistoryEntry = {
    ...existing,
    hss_score: String(payload.hss7),
    iss_score: String(payload.iss7),
    total_score: String(dailyTotal),
    ...(payload.note !== undefined ? { note: payload.note } : {}),
    ...(payload.medication_adherence_status !== undefined
      ? {
          medication_adherence_status: payload.medication_adherence_status,
        }
      : {}),
  };

  mockHistoryState = mockHistoryState.map((item, idx) =>
    idx === index ? updatedEntry : item,
  );

  return {
    code: '1000',
    message: 'OK',
    data: {
      uas7_score_id: updatedEntry.uas7_id ?? updatedEntry.id ?? scoreId,
      uas7_id: updatedEntry.uas7_id ?? updatedEntry.id ?? scoreId,
      cycle_id: updatedEntry.cycle_id ?? DEFAULT_MOCK_CYCLE_ID,
      record_id:
        updatedEntry.record_id ?? updatedEntry.medical_record_id ?? null,
      chronic_record_id:
        updatedEntry.record_id ?? updatedEntry.medical_record_id ?? null,
      score_date: updatedEntry.score_date,
      cycle_day_number: updatedEntry.cycle_day_number ?? null,
      hss_score: String(payload.hss7),
      iss_score: String(payload.iss7),
      total_score: String(dailyTotal),
      daily_uas_score: String(dailyTotal),
      daily_status: updatedEntry.daily_status ?? 'HOP_LE',
      note: updatedEntry.note ?? null,
      medication_adherence_status:
        updatedEntry.medication_adherence_status ?? null,
      updated_at: updatedAt,
    },
  };
}

export async function mockGetUas7History(
  params?: Uas7HistoryParams & { patient_id?: string },
): Promise<SlideApiEnvelope<RawUas7ScoreResponse[]>> {
  const filtered = mockHistoryState.filter(entry => {
    const entryRecordId = entry.record_id ?? entry.medical_record_id;
    if (
      params?.medical_record_id &&
      entryRecordId &&
      String(entryRecordId) !== params.medical_record_id
    ) {
      return false;
    }
    if (
      params?.cycle_id &&
      entry.cycle_id &&
      String(entry.cycle_id) !== params.cycle_id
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
    data: filtered.map(toRawScoreResponse),
  };
}

export async function mockGetUas7Cycles(
  patientId?: string,
): Promise<SlideApiEnvelope<RawUas7CycleResponse[]>> {
  const resolvedPatientId = patientId?.trim();
  const filtered = resolvedPatientId
    ? mockCyclesState.filter(
        cycle =>
          String(cycle.patient_id) === resolvedPatientId ||
          resolvedPatientId === DEFAULT_MOCK_PATIENT_ID,
      )
    : mockCyclesState;
  return {
    code: '1000',
    message: 'OK',
    data: filtered.map(item => ({ ...item })),
  };
}

export async function mockCreateUas7Cycle(
  patientId: string,
  payload: CreateUas7CycleRequest,
): Promise<SlideApiEnvelope<RawUas7CycleResponse>> {
  const endDate = payload.end_date ?? addDaysToScoreDate(payload.start_date, 6);
  const overlaps = mockCyclesState.some(
    cycle =>
      String(cycle.patient_id) === patientId &&
      cycle.cycle_status !== 'DA_HUY' &&
      payload.start_date <= cycle.end_date &&
      endDate >= cycle.start_date,
  );
  if (overlaps) {
    throw new ApiError('Chu kỳ UAS7 bị chồng lấn với chu kỳ đã tồn tại.', {
      code: '1005',
      status: 409,
      normalized: {
        code: '1005',
        rawCode: 'UAS7_OVERLAPPING_CYCLE',
        httpStatus: 409,
        message: 'Chu kỳ UAS7 bị chồng lấn với chu kỳ đã tồn tại.',
        isAuthExpired: false,
        retryable: false,
      },
    });
  }

  mockNextCycleId += 1;
  const now = new Date().toISOString();
  const created: RawUas7CycleResponse = {
    cycle_id: `cycle-mock-${mockNextCycleId}`,
    patient_id: patientId,
    start_date: payload.start_date,
    end_date: endDate,
    cycle_status: 'DANG_HOAT_DONG',
    eligible_day_count: '0',
    created_at: now,
    updated_at: now,
  };
  mockCyclesState = [...mockCyclesState, created];

  return {
    code: '1000',
    message: 'OK',
    data: { ...created },
  };
}

export async function mockGetUas7CycleDetail(
  cycleId: string,
): Promise<SlideApiEnvelope<RawUas7CycleDetailResponse>> {
  const found = mockCyclesState.find(
    cycle => String(cycle.cycle_id) === cycleId,
  );
  if (!found) {
    throw new ApiError('Không tìm thấy chu kỳ UAS7.', {
      code: '1004',
      status: 404,
      normalized: {
        code: '1004',
        rawCode: 'UAS7_CYCLE_NOT_FOUND',
        httpStatus: 404,
        message: 'Không tìm thấy chu kỳ UAS7.',
        isAuthExpired: false,
        retryable: false,
      },
    });
  }

  const logs = mockHistoryState
    .filter(
      entry => String(entry.cycle_id ?? DEFAULT_MOCK_CYCLE_ID) === cycleId,
    )
    .map(toRawScoreResponse);

  return {
    code: '1000',
    message: 'OK',
    data: {
      ...found,
      logs,
    },
  };
}

export async function mockUpdateUas7Cycle(
  cycleId: string,
  payload: UpdateUas7CycleRequest,
): Promise<SlideApiEnvelope<RawUas7CycleResponse>> {
  const index = mockCyclesState.findIndex(
    cycle => String(cycle.cycle_id) === cycleId,
  );
  if (index === -1) {
    throw new ApiError('Không tìm thấy chu kỳ UAS7.', {
      code: '1004',
      status: 404,
      normalized: {
        code: '1004',
        rawCode: 'UAS7_CYCLE_NOT_FOUND',
        httpStatus: 404,
        message: 'Không tìm thấy chu kỳ UAS7.',
        isAuthExpired: false,
        retryable: false,
      },
    });
  }

  const existing = mockCyclesState[index];
  if (
    existing.cycle_status === 'HOAN_THANH' &&
    payload.cycle_status === 'DANG_HOAT_DONG'
  ) {
    throw new ApiError('Chuyển trạng thái chu kỳ UAS7 không hợp lệ.', {
      code: '1001',
      status: 400,
      normalized: {
        code: '1001',
        rawCode: 'UAS7_INVALID_CYCLE_STATUS_TRANSITION',
        httpStatus: 400,
        message: 'Chuyển trạng thái chu kỳ UAS7 không hợp lệ.',
        isAuthExpired: false,
        retryable: false,
      },
    });
  }

  const updated: RawUas7CycleResponse = {
    ...existing,
    ...(payload.start_date !== undefined
      ? { start_date: payload.start_date }
      : {}),
    ...(payload.end_date !== undefined && payload.end_date !== null
      ? { end_date: payload.end_date }
      : {}),
    ...(payload.cycle_status !== undefined
      ? { cycle_status: payload.cycle_status }
      : {}),
    updated_at: new Date().toISOString(),
  };

  mockCyclesState = mockCyclesState.map((item, idx) =>
    idx === index ? updated : item,
  );

  return {
    code: '1000',
    message: 'OK',
    data: { ...updated },
  };
}
