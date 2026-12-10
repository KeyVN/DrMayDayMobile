import { onlineManager } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import {
  resetMockUas7State,
  setMockUas7Eligibility,
} from '../../../src/features/uas7/api/uas7Mock';
import {
  checkUas7Eligibility,
  getUas7History,
  isDuplicateUas7Error,
  submitUas7DailyScore,
  updateUas7DailyScore,
  UAS7_DUPLICATE_ERROR_MESSAGE,
} from '../../../src/features/uas7/api/uas7Repository';
import { formatLocalScoreDate } from '../../../src/features/uas7/utils/uas7Calculator';

describe('uas7Repository', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockUas7State();
    jest.restoreAllMocks();
  });

  it('coerces string-encoded eligibility ("true"/"false") from Slide APIs', async () => {
    const eligible = await checkUas7Eligibility({ useMock: true });
    expect(eligible.eligible).toBe(true);
    expect(typeof eligible.eligible).toBe('boolean');
    expect(eligible.medical_record_id).toBeTruthy();

    setMockUas7Eligibility({
      eligible: 'false',
      medical_record_id: null,
      reason: 'Chưa có hồ sơ bệnh án đang hoạt động.',
    });
    const ineligible = await checkUas7Eligibility({ useMock: true });
    expect(ineligible.eligible).toBe(false);
    expect(ineligible.medical_record_id).toBeNull();
    expect(ineligible.reason).toContain('hồ sơ bệnh án');
  });

  it('coerces string-encoded numeric scores ("0", "2", "3", "5") in history', async () => {
    const history = await getUas7History(undefined, { useMock: true });
    expect(history.length).toBeGreaterThan(0);
    for (const entry of history) {
      expect(typeof entry.hss7).toBe('number');
      expect(typeof entry.iss7).toBe('number');
      expect(typeof entry.daily_total).toBe('number');
      expect(entry.daily_total).toBe(entry.hss7 + entry.iss7);
    }
  });

  it('submits daily score with medical_record_id, local YYYY-MM-DD date, and note', async () => {
    const today = formatLocalScoreDate(new Date());
    const created = await submitUas7DailyScore(
      {
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 2,
        iss7: 3,
        note: 'Ngứa nhiều vào buổi tối',
      },
      { useMock: true },
    );

    expect(created.medical_record_id).toBe('mr-active-001');
    expect(created.score_date).toBe(today);
    expect(created.hss7).toBe(2);
    expect(created.iss7).toBe(3);
    expect(created.daily_total).toBe(5);
    expect(created.note).toBe('Ngứa nhiều vào buổi tối');

    const history = await getUas7History(
      { medical_record_id: 'mr-active-001' },
      { useMock: true },
    );
    expect(history.some(e => e.score_date === today)).toBe(true);
  });

  it('blocks duplicate submission on client when date already exists in history (code 1010)', async () => {
    const today = formatLocalScoreDate(new Date());
    const existing = [
      {
        id: 'existing-today',
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 1 as const,
        iss7: 1 as const,
        daily_total: 2,
        note: null,
      },
    ];

    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: 'mr-active-001',
          score_date: today,
          hss7: 2,
          iss7: 2,
          note: null,
        },
        { useMock: true, existingEntries: existing },
      ),
    ).rejects.toMatchObject({
      code: '1010',
    });
  });

  it('handles server duplicate-day error 1010 in mock mode', async () => {
    const today = formatLocalScoreDate(new Date());
    await submitUas7DailyScore(
      {
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 1,
        iss7: 2,
        note: 'Lần 1',
      },
      { useMock: true },
    );

    try {
      await submitUas7DailyScore(
        {
          medical_record_id: 'mr-active-001',
          score_date: today,
          hss7: 2,
          iss7: 2,
          note: 'Lần 2 trùng ngày',
        },
        { useMock: true },
      );
      throw new Error('Expected duplicate submission to throw');
    } catch (error) {
      expect(isDuplicateUas7Error(error)).toBe(true);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('1010');
    }
  });

  it('passes exact payload to apiClient and coerces string response in non-mock mode', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1001',
        data: {
          id: 'uas7-999',
          medical_record_id: 'mr-live-01',
          score_date: '2026-05-15',
          hss7: '3',
          iss7: '2',
          daily_total: '5',
          note: 'Đau rát nhẹ',
        },
      },
    });

    const result = await submitUas7DailyScore(
      {
        medical_record_id: 'mr-live-01',
        score_date: '2026-05-15',
        hss7: 3,
        iss7: 2,
        note: 'Đau rát nhẹ',
      },
      { useMock: false },
    );

    expect(postSpy).toHaveBeenCalledWith('/api/v1/uas7/scores', {
      medical_record_id: 'mr-live-01',
      score_date: '2026-05-15',
      hss7: 3,
      iss7: 2,
      note: 'Đau rát nhẹ',
    });
    expect(result).toMatchObject({
      id: 'uas7-999',
      medical_record_id: 'mr-live-01',
      score_date: '2026-05-15',
      hss7: 3,
      iss7: 2,
      daily_total: 5,
      note: 'Đau rát nhẹ',
    });
  });

  it('blocks submit when offline (ADR-0004 read-only mode)', async () => {
    onlineManager.setOnline(false);

    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: 'mr-active-001',
          score_date: '2026-05-15',
          hss7: 1,
          iss7: 1,
        },
        { useMock: true },
      ),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('preserves specific server 1010 message (e.g. closed medical record) in non-mock mode', async () => {
    const serverMessage = 'Hồ sơ bệnh án đã đóng, không thể chấm điểm UAS7 mới';
    jest.spyOn(apiClient, 'post').mockRejectedValueOnce(
      new ApiError(serverMessage, {
        code: '1010',
        status: 409,
        normalized: {
          code: '1010',
          rawCode: '3102',
          httpStatus: 409,
          message: serverMessage,
          isAuthExpired: false,
          retryable: false,
        },
      }),
    );

    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: 'mr-closed-001',
          score_date: '2026-05-15',
          hss7: 2,
          iss7: 1,
        },
        { useMock: false },
      ),
    ).rejects.toMatchObject({
      code: '1010',
      message: serverMessage,
    });
  });

  it('falls back to UAS7_DUPLICATE_ERROR_MESSAGE when 1010 server message is empty or default conflict text', async () => {
    const postSpy = jest.spyOn(apiClient, 'post');
    postSpy.mockRejectedValueOnce(
      new ApiError('', {
        code: '1010',
        status: 409,
      }),
    );

    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: 'mr-live-01',
          score_date: '2026-05-15',
          hss7: 1,
          iss7: 1,
        },
        { useMock: false },
      ),
    ).rejects.toMatchObject({
      code: '1010',
      message: UAS7_DUPLICATE_ERROR_MESSAGE,
    });

    postSpy.mockRejectedValueOnce(
      new ApiError('Thao tác bị xung đột hoặc hồ sơ đã hoàn tất.', {
        code: '1010',
        status: 409,
      }),
    );

    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: 'mr-live-01',
          score_date: '2026-05-15',
          hss7: 1,
          iss7: 1,
        },
        { useMock: false },
      ),
    ).rejects.toMatchObject({
      code: '1010',
      message: UAS7_DUPLICATE_ERROR_MESSAGE,
    });
  });

  it('updates daily score in mock mode and throws 9994 when ID does not exist', async () => {
    const today = formatLocalScoreDate(new Date());
    const created = await submitUas7DailyScore(
      {
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 1,
        iss7: 2,
        note: 'Ghi chú ban đầu',
      },
      { useMock: true },
    );

    const updated = await updateUas7DailyScore(
      created.id,
      { hss7: 3, iss7: 1 },
      { useMock: true },
    );

    expect(updated.id).toBe(created.id);
    expect(updated.medical_record_id).toBe('mr-active-001');
    expect(updated.score_date).toBe(today);
    expect(updated.hss7).toBe(3);
    expect(updated.iss7).toBe(1);
    expect(updated.daily_total).toBe(4);
    expect(updated.created_at).toBeTruthy();

    const history = await getUas7History(
      { medical_record_id: 'mr-active-001' },
      { useMock: true },
    );
    const todayItem = history.find(item => item.id === created.id);
    expect(todayItem).toMatchObject({
      hss7: 3,
      iss7: 1,
      daily_total: 4,
      note: 'Ghi chú ban đầu',
    });

    await expect(
      updateUas7DailyScore(
        'uas7-not-found',
        { hss7: 2, iss7: 2 },
        { useMock: true },
      ),
    ).rejects.toMatchObject({
      code: '9994',
      status: 404,
    });
  });

  it('calls PUT /api/v1/uas7-scores/:id with only { hss_score, iss_score } and coerces Uas7DailyScoreResponse', async () => {
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          uas7_score_id: 101,
          cycle_id: 12,
          chronic_record_id: 55,
          patient_id: 8,
          score_date: '2026-05-15',
          cycle_day_number: 3,
          hss_score: '3',
          iss_score: '1',
          daily_uas_score: '4',
          medication_adherence_status: null,
          daily_status: 'HOP_LE',
          updated_at: '2026-05-15T10:30:00Z',
        },
      },
    });

    const result = await updateUas7DailyScore(
      '101',
      { hss7: 3, iss7: 1 },
      { useMock: false },
    );

    expect(putSpy).toHaveBeenCalledWith('/api/v1/uas7-scores/101', {
      hss_score: 3,
      iss_score: 1,
    });
    expect(result).toEqual({
      id: '101',
      medical_record_id: '55',
      score_date: '2026-05-15',
      hss7: 3,
      iss7: 1,
      daily_total: 4,
      created_at: '2026-05-15T10:30:00Z',
    });
  });

  it('blocks updateUas7DailyScore when offline (ADR-0004 read-only mode)', async () => {
    onlineManager.setOnline(false);

    await expect(
      updateUas7DailyScore('101', { hss7: 2, iss7: 1 }, { useMock: true }),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });
});
