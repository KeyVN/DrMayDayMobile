import { onlineManager } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { resetMockAas7State } from '../../../src/features/uas7/api/aas7Mock';
import {
  createAas7Score,
  getAas7ScoresByPatient,
  isAas7ScoreOutOfRangeError,
  isDuplicateAas7Error,
  updateAas7Score,
} from '../../../src/features/uas7/api/aas7Repository';
import { formatLocalScoreDate } from '../../../src/features/uas7/utils/uas7Calculator';

describe('aas7Repository', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockAas7State();
    useSessionStore.setState({
      token: null,
      refreshToken: null,
      role: null,
      user: null,
    });
    jest.restoreAllMocks();
  });

  it('creates a daily AAS7 score with swelling episode and normalizes IDs to string (mock)', async () => {
    const today = formatLocalScoreDate(new Date());
    const created = await createAas7Score(
      {
        record_id: 42,
        date: today,
        has_swelling_episode: true,
        onset_at: '09:30',
        discomfort_level: 2,
        activity_limitation: 1,
        appearance_impact: 2,
        overall_severity: 3,
      },
      { useMock: true },
    );

    expect(typeof created.aas_id).toBe('string');
    expect(created.record_id).toBe('42');
    expect(created.has_swelling_episode).toBe(true);
    expect(created.onset_at).toBe('09:30');
    expect(created.daily_aas_score).toBe(8);
  });

  it('forces score fields and daily_aas_score to 0 when has_swelling_episode is false', async () => {
    const today = formatLocalScoreDate(new Date());
    const created = await createAas7Score(
      {
        record_id: 'mr-active-001',
        date: today,
        has_swelling_episode: false,
        onset_at: '10:00',
        discomfort_level: 3,
        activity_limitation: 2,
        appearance_impact: 2,
        overall_severity: 3,
      },
      { useMock: true },
    );

    expect(created.has_swelling_episode).toBe(false);
    expect(created.onset_at).toBeNull();
    expect(created.discomfort_level).toBe(0);
    expect(created.daily_aas_score).toBe(0);
  });

  it('rejects duplicate-date create with error code 1005 (AAS7_RECORD_ALREADY_EXISTS_TODAY)', async () => {
    const today = formatLocalScoreDate(new Date());
    await createAas7Score(
      {
        record_id: 'mr-active-001',
        date: today,
        has_swelling_episode: false,
      },
      { useMock: true },
    );

    let caught: unknown;
    try {
      await createAas7Score(
        {
          record_id: 'mr-active-001',
          date: today,
          has_swelling_episode: true,
          discomfort_level: 1,
        },
        { useMock: true },
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(isDuplicateAas7Error(caught)).toBe(true);
    expect((caught as ApiError).code).toBe('1005');
  });

  it('rejects out-of-range scores with error code 1001 (AAS7_SCORE_OUT_OF_RANGE)', async () => {
    const today = formatLocalScoreDate(new Date());
    let caught: unknown;
    try {
      await createAas7Score(
        {
          record_id: 'mr-active-001',
          date: today,
          has_swelling_episode: true,
          discomfort_level: 4 as unknown as 3,
        },
        { useMock: true },
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(isAas7ScoreOutOfRangeError(caught)).toBe(true);
    expect((caught as ApiError).code).toBe('1001');
  });

  it('updates an existing AAS7 score via mock and recalculates total', async () => {
    const list = await getAas7ScoresByPatient(undefined, { useMock: true });
    expect(list.length).toBeGreaterThan(0);

    const target = list[0];
    const updated = await updateAas7Score(
      target.aas7_score_id,
      {
        has_swelling_episode: true,
        onset_at: '14:15',
        discomfort_level: 3,
        activity_limitation: 2,
        appearance_impact: 1,
        overall_severity: 2,
      },
      { useMock: true },
    );

    expect(updated.aas_id).toBe(target.aas7_score_id);
    expect(updated.onset_at).toBe('14:15');
    expect(updated.daily_aas_score).toBe(8);
  });

  it('blocks create and update when offline', async () => {
    onlineManager.setOnline(false);
    const today = formatLocalScoreDate(new Date());

    await expect(
      createAas7Score(
        {
          record_id: 'mr-active-001',
          date: today,
          has_swelling_episode: false,
        },
        { useMock: true },
      ),
    ).rejects.toThrow(/ngoại tuyến/i);

    await expect(
      updateAas7Score(
        'aas7-mock-1',
        { has_swelling_episode: false },
        { useMock: true },
      ),
    ).rejects.toThrow(/ngoại tuyến/i);
  });

  it('calls exact OpenAPI endpoints in live mode and falls back patient_id from sessionStore', async () => {
    useSessionStore.setState({
      token: 'token-123',
      role: 'PATIENT',
      user: {
        id: '99',
        role: 'PATIENT',
        fullName: 'Benh nhan Test',
      },
    });

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        code: '200',
        message: 'OK',
        data: {
          aas_id: 501,
          record_id: 12,
          patient_id: 99,
          tracking_date: '2026-12-20',
          has_swelling_episode: true,
          onset_at: '08:00',
          discomfort_level: 1,
          activity_limitation: 1,
          appearance_impact: 0,
          overall_severity: 1,
          daily_aas_score: 3,
          updated_at: '2026-12-20T08:30:00Z',
        },
      },
    });

    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({
      data: {
        code: '200',
        message: 'OK',
        data: {
          aas_id: 501,
          record_id: 12,
          patient_id: 99,
          tracking_date: '2026-12-20',
          has_swelling_episode: true,
          onset_at: '08:30',
          discomfort_level: 2,
          activity_limitation: 1,
          appearance_impact: 1,
          overall_severity: 2,
          daily_aas_score: 6,
          updated_at: '2026-12-20T09:00:00Z',
        },
      },
    });

    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        code: '200',
        message: 'OK',
        data: [
          {
            aas7_score_id: 501,
            patient_id: 99,
            chronic_record_id: 12,
            tracking_date: '2026-12-20',
            has_swelling_episode: true,
            onset_time: '08:30',
            discomfort_level: 2,
            activity_limitation: 1,
            appearance_impact: 1,
            overall_severity: 2,
            daily_aas_score: 6,
            updated_at: '2026-12-20T09:00:00Z',
          },
        ],
      },
    });

    const created = await createAas7Score(
      {
        record_id: '12',
        date: '2026-12-20',
        has_swelling_episode: true,
        onset_at: '08:00',
        discomfort_level: 1,
        activity_limitation: 1,
        appearance_impact: 0,
        overall_severity: 1,
      },
      { useMock: false },
    );
    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/aas7-scores',
      expect.objectContaining({ record_id: 12, date: '2026-12-20' }),
    );
    expect(created.aas_id).toBe('501');
    expect(created.record_id).toBe('12');

    const updated = await updateAas7Score(
      '501',
      {
        has_swelling_episode: true,
        onset_at: '08:30',
        discomfort_level: 2,
        activity_limitation: 1,
        appearance_impact: 1,
        overall_severity: 2,
      },
      { useMock: false },
    );
    expect(putSpy).toHaveBeenCalledWith(
      '/api/v1/aas7-scores/501',
      expect.objectContaining({ onset_at: '08:30', overall_severity: 2 }),
    );
    expect(updated.daily_aas_score).toBe(6);

    const history = await getAas7ScoresByPatient(
      { from_date: '2026-12-01', to_date: '2026-12-20' },
      { useMock: false },
    );
    expect(getSpy).toHaveBeenCalledWith('/api/v1/aas7-scores/patient/99', {
      params: { from_date: '2026-12-01', to_date: '2026-12-20' },
    });
    expect(history[0].aas7_score_id).toBe('501');
    expect(history[0].chronic_record_id).toBe('12');
    expect(history[0].onset_time).toBe('08:30');
  });
});
