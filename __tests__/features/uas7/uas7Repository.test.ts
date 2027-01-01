import { onlineManager } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  DEFAULT_MOCK_CYCLE_ID,
  DEFAULT_MOCK_PATIENT_ID,
  resetMockUas7State,
  setMockUas7Eligibility,
} from '../../../src/features/uas7/api/uas7Mock';
import {
  checkUas7Eligibility,
  createUas7Cycle,
  getUas7CycleDetail,
  getUas7Cycles,
  getUas7History,
  isDuplicateUas7Error,
  submitUas7DailyScore,
  updateUas7Cycle,
  updateUas7DailyScore,
  UAS7_DUPLICATE_ERROR_MESSAGE,
} from '../../../src/features/uas7/api/uas7Repository';
import {
  addDaysToScoreDate,
  formatLocalScoreDate,
} from '../../../src/features/uas7/utils/uas7Calculator';

describe('uas7Repository', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockUas7State();
    useSessionStore.setState({
      token: 'tok-test',
      refreshToken: null,
      role: 'PATIENT',
      user: { id: '42', role: 'PATIENT', fullName: 'Bệnh nhân test' },
      isHydrated: true,
      sessionExpiredMessage: null,
      sessionNoticeType: 'error',
    });
    jest.restoreAllMocks();
  });

  it('coerces OpenAPI and legacy eligibility shapes from GET /api/v1/uas7-scores/eligibility', async () => {
    const eligible = await checkUas7Eligibility({ useMock: true });
    expect(eligible.eligible).toBe(true);
    expect(eligible.is_eligible).toBe(true);
    expect(eligible.medical_record_id).toBeTruthy();
    expect(eligible.active_record_id).toBe(eligible.medical_record_id);
    expect(eligible.active_cycle_id).toBe(DEFAULT_MOCK_CYCLE_ID);
    expect(eligible.current_day_in_cycle).toBe(7);
    expect(eligible.scored_today).toBe(false);

    setMockUas7Eligibility({
      eligible: 'false',
      medical_record_id: null,
      reason: 'Chưa có hồ sơ bệnh án đang hoạt động.',
    });
    const ineligible = await checkUas7Eligibility({ useMock: true });
    expect(ineligible.eligible).toBe(false);
    expect(ineligible.is_eligible).toBe(false);
    expect(ineligible.medical_record_id).toBeNull();
    expect(ineligible.reason).toContain('hồ sơ bệnh án');

    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          is_eligible: true,
          active_record_id: '55',
          active_cycle_id: '12',
          current_day_in_cycle: 4,
          scored_today: true,
          today_score_id: '901',
        },
      },
    });
    const live = await checkUas7Eligibility({ useMock: false });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/uas7-scores/eligibility', {
      params: { date: formatLocalScoreDate(new Date()) },
    });
    expect(live).toMatchObject({
      eligible: true,
      is_eligible: true,
      medical_record_id: '55',
      active_record_id: '55',
      active_cycle_id: '12',
      current_day_in_cycle: 4,
      scored_today: true,
      today_score_id: '901',
    });
  });

  it('coerces string-encoded numeric scores in history and calls GET /api/v1/uas7-scores/patient/:id', async () => {
    const history = await getUas7History(undefined, { useMock: true });
    expect(history.length).toBeGreaterThan(0);
    for (const entry of history) {
      expect(typeof entry.hss7).toBe('number');
      expect(typeof entry.iss7).toBe('number');
      expect(typeof entry.daily_total).toBe('number');
      expect(entry.daily_total).toBe(entry.hss7 + entry.iss7);
      expect(entry.cycle_id).toBe(DEFAULT_MOCK_CYCLE_ID);
      expect(typeof entry.cycle_day_number).toBe('number');
    }

    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            uas7_id: '702',
            record_id: '55',
            cycle_id: '12',
            hss_score: 2,
            iss_score: 1,
            total_score: 3,
            score_date: '2026-05-16',
            cycle_day_number: 2,
            daily_status: 'HOP_LE',
            medication_adherence_status: 'REGULAR',
            created_at: '2026-05-16T08:00:00Z',
          },
          {
            uas7_id: '701',
            record_id: '55',
            cycle_id: '12',
            hss_score: '1',
            iss_score: '1',
            total_score: '2',
            score_date: '2026-05-15',
            cycle_day_number: 1,
            daily_status: 'HOP_LE',
            medication_adherence_status: null,
            created_at: '2026-05-15T08:00:00Z',
          },
        ],
      },
    });

    const liveHistory = await getUas7History(
      {
        medical_record_id: '55',
        from_date: '2026-05-15',
        to_date: '2026-05-21',
        cycle_id: '12',
      },
      { useMock: false },
    );

    expect(getSpy).toHaveBeenCalledWith('/api/v1/uas7-scores/patient/42', {
      params: {
        from_date: '2026-05-15',
        to_date: '2026-05-21',
        cycle_id: '12',
      },
    });
    expect(liveHistory.map(e => e.id)).toEqual(['701', '702']);
    expect(liveHistory[0]).toMatchObject({
      id: '701',
      medical_record_id: '55',
      cycle_id: '12',
      cycle_day_number: 1,
      hss7: 1,
      iss7: 1,
      daily_total: 2,
    });
  });

  it('submits daily score in mock mode and updates eligibility today_score_id', async () => {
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

    const eligibilityAfter = await checkUas7Eligibility({ useMock: true });
    expect(eligibilityAfter.scored_today).toBe(true);
    expect(eligibilityAfter.today_score_id).toBe(created.id);
  });

  it('blocks duplicate submission on client and server with code 1005 (and detects legacy 1010)', async () => {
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
      code: '1005',
    });

    expect(
      isDuplicateUas7Error(
        new ApiError('duplicate', { code: '1010', status: 409 }),
      ),
    ).toBe(true);
    expect(
      isDuplicateUas7Error(
        new ApiError('Request conflicts with the current resource state', {
          code: '1005',
          status: 409,
          normalized: {
            code: '1005',
            rawCode: '1005',
            httpStatus: 409,
            message: 'Request conflicts with the current resource state',
            isAuthExpired: false,
            retryable: false,
          },
        }),
      ),
    ).toBe(true);
    expect(
      isDuplicateUas7Error(
        new ApiError('Thao tác bị xung đột hoặc dữ liệu đã tồn tại.', {
          code: '1005',
          status: 409,
          normalized: {
            code: '1005',
            rawCode: '1005',
            httpStatus: 409,
            message: 'Thao tác bị xung đột hoặc dữ liệu đã tồn tại.',
            isAuthExpired: false,
            retryable: false,
          },
        }),
      ),
    ).toBe(true);
    expect(
      isDuplicateUas7Error(
        new ApiError('Không có hồ sơ bệnh án hoạt động', {
          code: '1005',
          status: 409,
          normalized: {
            code: '1005',
            rawCode: 'UAS7_NO_ACTIVE_RECORD',
            httpStatus: 409,
            message: 'Không có hồ sơ bệnh án hoạt động',
            isAuthExpired: false,
            retryable: false,
          },
        }),
      ),
    ).toBe(false);

    await submitUas7DailyScore(
      {
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 1,
        iss7: 2,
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
        },
        { useMock: true },
      );
      throw new Error('Expected duplicate submission to throw');
    } catch (error) {
      expect(isDuplicateUas7Error(error)).toBe(true);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('1005');
    }
  });

  it('calls POST /api/v1/uas7-scores with numeric record_id coercion and OpenAPI fields', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          uas7_id: 'uas7-999',
          record_id: '55',
          cycle_id: '12',
          score_date: '2026-05-15',
          hss_score: 3,
          iss_score: 2,
          total_score: 5,
          cycle_day_number: 4,
          daily_status: 'HOP_LE',
          medication_adherence_status: 'REGULAR',
          created_at: '2026-05-15T09:00:00Z',
        },
      },
    });

    const result = await submitUas7DailyScore(
      {
        medical_record_id: '55',
        score_date: '2026-05-15',
        hss7: 3,
        iss7: 2,
        medication_adherence_status: 'REGULAR',
      },
      { useMock: false },
    );

    expect(postSpy).toHaveBeenCalledWith('/api/v1/uas7-scores', {
      record_id: 55,
      hss_score: 3,
      iss_score: 2,
      date: '2026-05-15',
      medication_adherence_status: 'REGULAR',
    });
    expect(result).toMatchObject({
      id: 'uas7-999',
      medical_record_id: '55',
      cycle_id: '12',
      cycle_day_number: 4,
      score_date: '2026-05-15',
      hss7: 3,
      iss7: 2,
      daily_total: 5,
      daily_status: 'HOP_LE',
      medication_adherence_status: 'REGULAR',
    });
  });

  it('preserves specific 1005/1010 server message and falls back when empty', async () => {
    const postSpy = jest.spyOn(apiClient, 'post');
    const serverMessage =
      'Bản ghi hôm nay đã tồn tại (UAS7_RECORD_ALREADY_EXISTS_TODAY)';
    postSpy.mockRejectedValueOnce(
      new ApiError(serverMessage, {
        code: '1005',
        status: 409,
        normalized: {
          code: '1005',
          rawCode: 'UAS7_RECORD_ALREADY_EXISTS_TODAY',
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
          medical_record_id: '55',
          score_date: '2026-05-15',
          hss7: 2,
          iss7: 1,
        },
        { useMock: false },
      ),
    ).rejects.toMatchObject({
      code: '1005',
      message: serverMessage,
    });

    postSpy.mockRejectedValueOnce(
      new ApiError('', {
        code: '1010',
        status: 409,
      }),
    );

    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: '55',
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

  it('validates score range with error code 1001 and blocks submit/update when offline', async () => {
    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: '55',
          score_date: '2026-05-15',
          hss7: 4 as never,
          iss7: 1,
        },
        { useMock: true },
      ),
    ).rejects.toMatchObject({
      code: '1001',
    });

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

    await expect(
      updateUas7DailyScore('101', { hss7: 2, iss7: 1 }, { useMock: true }),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('updates daily score in mock mode and throws 1004 when ID does not exist', async () => {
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

    expect(updated).toMatchObject({
      id: created.id,
      medical_record_id: 'mr-active-001',
      score_date: today,
      hss7: 3,
      iss7: 1,
      daily_total: 4,
    });

    await expect(
      updateUas7DailyScore(
        'uas7-not-found',
        { hss7: 2, iss7: 2 },
        { useMock: true },
      ),
    ).rejects.toMatchObject({
      code: '1004',
      status: 404,
    });
  });

  it('calls PUT /api/v1/uas7-scores/:id and coerces response', async () => {
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          uas7_id: 101,
          cycle_id: 12,
          record_id: 55,
          score_date: '2026-05-15',
          cycle_day_number: 3,
          hss_score: '3',
          iss_score: '1',
          total_score: '4',
          medication_adherence_status: null,
          daily_status: 'HOP_LE',
          created_at: '2026-05-15T10:30:00Z',
        },
      },
    });

    const result = await updateUas7DailyScore(
      '101',
      { hss7: 3, iss7: 1, note: 'Cập nhật ghi chú' },
      { useMock: false },
    );

    expect(putSpy).toHaveBeenCalledWith('/api/v1/uas7-scores/101', {
      hss_score: 3,
      iss_score: 1,
      note: 'Cập nhật ghi chú',
    });
    expect(result).toMatchObject({
      id: '101',
      medical_record_id: '55',
      cycle_id: '12',
      cycle_day_number: 3,
      score_date: '2026-05-15',
      hss7: 3,
      iss7: 1,
      daily_total: 4,
      daily_status: 'HOP_LE',
      created_at: '2026-05-15T10:30:00Z',
    });
  });

  it('supports all 4 uas7-cycles endpoints in mock mode and handles 1004/1005/1001 errors', async () => {
    const cycles = await getUas7Cycles(DEFAULT_MOCK_PATIENT_ID, {
      useMock: true,
    });
    expect(cycles.length).toBeGreaterThan(0);
    expect(cycles[0].cycle_id).toBe(DEFAULT_MOCK_CYCLE_ID);

    const detail = await getUas7CycleDetail(DEFAULT_MOCK_CYCLE_ID, {
      useMock: true,
    });
    expect(detail.cycle_id).toBe(DEFAULT_MOCK_CYCLE_ID);
    expect(Array.isArray(detail.logs)).toBe(true);
    expect(detail.logs.length).toBe(6);

    await expect(
      getUas7CycleDetail('missing-cycle', { useMock: true }),
    ).rejects.toMatchObject({
      code: '1004',
      status: 404,
    });

    const today = formatLocalScoreDate(new Date());
    await expect(
      createUas7Cycle(
        DEFAULT_MOCK_PATIENT_ID,
        { start_date: today },
        { useMock: true },
      ),
    ).rejects.toMatchObject({
      code: '1005',
      status: 409,
    });

    const nextStart = addDaysToScoreDate(today, 10);
    const created = await createUas7Cycle(
      DEFAULT_MOCK_PATIENT_ID,
      { start_date: nextStart },
      { useMock: true },
    );
    expect(created.start_date).toBe(nextStart);
    expect(created.end_date).toBe(addDaysToScoreDate(nextStart, 6));

    const completed = await updateUas7Cycle(
      created.cycle_id,
      { cycle_status: 'HOAN_THANH' },
      { useMock: true },
    );
    expect(completed.cycle_status).toBe('HOAN_THANH');

    await expect(
      updateUas7Cycle(
        created.cycle_id,
        { cycle_status: 'DANG_HOAT_DONG' },
        { useMock: true },
      ),
    ).rejects.toMatchObject({
      code: '1001',
      status: 400,
    });
  });

  it('calls all 4 live uas7-cycles endpoints with exact URLs and payloads', async () => {
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              cycle_id: '12',
              patient_id: '42',
              start_date: '2026-05-15',
              end_date: '2026-05-21',
              cycle_status: 'DANG_HOAT_DONG',
              eligible_day_count: 3,
              created_at: '2026-05-15T00:00:00Z',
              updated_at: '2026-05-17T00:00:00Z',
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            cycle_id: '12',
            patient_id: '42',
            start_date: '2026-05-15',
            end_date: '2026-05-21',
            cycle_status: 'DANG_HOAT_DONG',
            eligible_day_count: 1,
            created_at: '2026-05-15T00:00:00Z',
            logs: [
              {
                uas7_id: '701',
                record_id: '55',
                cycle_id: '12',
                hss_score: 2,
                iss_score: 1,
                total_score: 3,
                score_date: '2026-05-15',
                cycle_day_number: 1,
                daily_status: 'HOP_LE',
                medication_adherence_status: null,
                created_at: '2026-05-15T08:00:00Z',
              },
            ],
          },
        },
      });

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          cycle_id: '13',
          patient_id: '42',
          start_date: '2026-05-22',
          end_date: '2026-05-28',
          cycle_status: 'DANG_HOAT_DONG',
          eligible_day_count: 0,
          created_at: '2026-05-22T00:00:00Z',
        },
      },
    });

    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          cycle_id: '13',
          patient_id: '42',
          start_date: '2026-05-22',
          end_date: '2026-05-28',
          cycle_status: 'HOAN_THANH',
          eligible_day_count: 7,
          created_at: '2026-05-22T00:00:00Z',
          updated_at: '2026-05-28T23:00:00Z',
        },
      },
    });

    const list = await getUas7Cycles('42', { useMock: false });
    expect(getSpy).toHaveBeenNthCalledWith(
      1,
      '/api/v1/patients/42/uas7-cycles',
    );
    expect(list[0].cycle_id).toBe('12');

    const detail = await getUas7CycleDetail('12', { useMock: false });
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v1/uas7-cycles/12');
    expect(detail.logs[0].uas7_id).toBe('701');
    expect(detail.logs[0].cycle_day_number).toBe(1);

    const created = await createUas7Cycle(
      '42',
      { start_date: '2026-05-22', end_date: '2026-05-28' },
      { useMock: false },
    );
    expect(postSpy).toHaveBeenCalledWith('/api/v1/patients/42/uas7-cycles', {
      start_date: '2026-05-22',
      end_date: '2026-05-28',
    });
    expect(created.cycle_id).toBe('13');

    const updated = await updateUas7Cycle(
      '13',
      { cycle_status: 'HOAN_THANH' },
      { useMock: false },
    );
    expect(putSpy).toHaveBeenCalledWith('/api/v1/uas7-cycles/13', {
      cycle_status: 'HOAN_THANH',
    });
    expect(updated.cycle_status).toBe('HOAN_THANH');
  });

  it('unlocks eligibility when active_record_id is present without blocking reason even if server sends is_eligible false', async () => {
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            is_eligible: false,
            active_record_id: '14',
            active_cycle_id: null,
            current_day_in_cycle: null,
            scored_today: false,
            today_score_id: null,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            is_eligible: false,
            active_record_id: '14',
            reason: 'Hồ sơ đã bị khóa.',
          },
        },
      });

    const unlocked = await checkUas7Eligibility({ useMock: false });
    expect(unlocked.eligible).toBe(true);
    expect(unlocked.is_eligible).toBe(true);
    expect(unlocked.active_record_id).toBe('14');
    expect(unlocked.medical_record_id).toBe('14');

    const blocked = await checkUas7Eligibility({ useMock: false });
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(blocked.eligible).toBe(false);
    expect(blocked.is_eligible).toBe(false);
    expect(blocked.reason).toBe('Hồ sơ đã bị khóa.');
  });

  it('converts HTTP 409 / code 1005 on eligibility into structured ineligible state instead of throwing (Bug 8)', async () => {
    jest.spyOn(apiClient, 'get').mockRejectedValueOnce(
      new ApiError('Request conflicts with the current resource state', {
        code: '1005',
        status: 409,
        normalized: {
          code: '1005',
          rawCode: '1005',
          httpStatus: 409,
          message: 'Request conflicts with the current resource state',
          isAuthExpired: false,
          retryable: false,
        },
      }),
    );

    const result = await checkUas7Eligibility({ useMock: false });
    expect(result.eligible).toBe(false);
    expect(result.is_eligible).toBe(false);
    expect(result.reason).toContain('mạn tính');
  });

  it('Bug 12: prefers user.personId over user.id when resolving patient_id for UAS7 history', async () => {
    await useSessionStore.getState().setSession({
      token: 'tok-test',
      role: 'PATIENT',
      user: {
        id: '301',
        personId: '334',
        role: 'PATIENT',
      },
    });
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { code: '1000', data: [] },
    });

    await getUas7History(undefined, { useMock: false });
    expect(getSpy).toHaveBeenCalledWith(
      '/api/v1/uas7-scores/patient/334',
      undefined,
    );
  });
});
