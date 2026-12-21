import {
  DEFAULT_RED_ALERT_CONFIG,
  type SubmitRedAlertRequest,
} from '../../../src/contracts/triage.contract';
import { ApiError, apiClient } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { resetTriageMockStore } from '../../../src/features/triage/api/triageMock';
import {
  attachRedAlertPatient,
  getRedAlertConfig,
  listRedAlerts,
  recordEmergencyCall,
  submitRedAlert,
} from '../../../src/features/triage/api/triageRepository';

describe('triageRepository', () => {
  beforeEach(() => {
    resetTriageMockStore();
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'PATIENT',
      user: { id: 'pat-42', role: 'PATIENT', fullName: 'Nguyễn Thị An' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('mock mode', () => {
    it('returns config with 4 symptom questions and phone 115', async () => {
      const config = await getRedAlertConfig();
      expect(config.default_emergency_phone).toBe('115');
      expect(config.questions).toHaveLength(4);
      expect(config.questions.map(q => q.key)).toEqual([
        'has_breathing_difficulty',
        'has_dizziness_or_chest_tightness',
        'has_lip_tongue_or_throat_swelling',
        'has_abdominal_pain_or_persistent_vomiting',
      ]);
    });

    it('submits safe and high-risk screenings, lists them with filters', async () => {
      const safePayload: SubmitRedAlertRequest = {
        application_session_id: 'sess-safe-1',
        questionnaire_version: 'v1.0',
        has_breathing_difficulty: false,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      };
      const riskPayload: SubmitRedAlertRequest = {
        application_session_id: 'sess-risk-1',
        questionnaire_version: 'v1.0',
        has_breathing_difficulty: true,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      };

      const safeResult = await submitRedAlert(safePayload);
      const riskResult = await submitRedAlert(riskPayload);

      expect(safeResult.has_anaphylaxis_risk).toBe(false);
      expect(riskResult.has_anaphylaxis_risk).toBe(true);
      expect(riskResult.recommended_emergency_phone).toBe('115');

      const all = await listRedAlerts();
      expect(all).toHaveLength(2);

      const onlyRisk = await listRedAlerts({ has_anaphylaxis_risk: true });
      expect(onlyRisk).toHaveLength(1);
      expect(onlyRisk[0].application_session_id).toBe('sess-risk-1');
    });

    it('attaches patient and rejects 1004 not found / 1005 already attached', async () => {
      await expect(
        attachRedAlertPatient('missing-session'),
      ).rejects.toMatchObject({
        code: '1004',
      });

      await submitRedAlert({
        application_session_id: 'sess-attach-1',
        questionnaire_version: 'v1.0',
        has_breathing_difficulty: false,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      });

      const attached = await attachRedAlertPatient('sess-attach-1');
      expect(attached.patient_id).toBe(42);

      await expect(
        attachRedAlertPatient('sess-attach-1'),
      ).rejects.toMatchObject({
        code: '1005',
      });
    });

    it('records emergency call only for high-risk screenings (1004 / 1005)', async () => {
      const callPayload = {
        confirmed_emergency_call: true,
        emergency_call_button_pressed: true,
        emergency_phone_number: '115',
        emergency_call_pressed_at: '2026-12-20T12:00:00.000Z',
      };

      await expect(
        recordEmergencyCall('missing-session', callPayload),
      ).rejects.toMatchObject({ code: '1004' });

      await submitRedAlert({
        application_session_id: 'sess-no-risk',
        questionnaire_version: 'v1.0',
        has_breathing_difficulty: false,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      });

      await expect(
        recordEmergencyCall('sess-no-risk', callPayload),
      ).rejects.toMatchObject({ code: '1005' });

      await submitRedAlert({
        application_session_id: 'sess-risk-call',
        questionnaire_version: 'v1.0',
        has_breathing_difficulty: false,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: true,
        has_abdominal_pain_or_persistent_vomiting: false,
      });

      const updated = await recordEmergencyCall('sess-risk-call', callPayload);
      expect(updated.confirmed_emergency_call).toBe(true);
      expect(updated.emergency_call_button_pressed).toBe(true);
      expect(updated.emergency_phone_number).toBe('115');
    });
  });

  describe('live API mode', () => {
    beforeEach(() => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    });

    it('falls back to DEFAULT_RED_ALERT_CONFIG when config request fails', async () => {
      jest
        .spyOn(apiClient, 'get')
        .mockRejectedValueOnce(new Error('Network down'));

      const config = await getRedAlertConfig();
      expect(config).toEqual(DEFAULT_RED_ALERT_CONFIG);
    });

    it('calls all 5 REST endpoints with expected methods, paths, and params', async () => {
      const sampleScreening = {
        screening_id: 7,
        application_session_id: 'sess-live-7',
        patient_id: 42,
        questionnaire_version: 'v2',
        has_breathing_difficulty: true,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
        has_anaphylaxis_risk: true,
        routing_result: 'EMERGENCY_CALL_115',
        confirmed_emergency_call: false,
        emergency_call_button_pressed: false,
        emergency_phone_number: null,
        emergency_call_pressed_at: null,
        started_at: '2026-12-20T10:00:00Z',
        completed_at: '2026-12-20T10:00:10Z',
        updated_at: '2026-12-20T10:00:10Z',
        recommended_emergency_phone: '115',
      };

      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            code: 1000,
            data: {
              questionnaire_version: 'v2',
              default_emergency_phone: '115',
              emergency_warning_message: 'Cảnh báo phản vệ',
              questions: [],
            },
          },
        })
        .mockResolvedValueOnce({
          data: {
            code: 1000,
            data: [sampleScreening],
          },
        });

      const postSpy = jest
        .spyOn(apiClient, 'post')
        .mockResolvedValueOnce({
          data: { code: 1000, data: sampleScreening },
        })
        .mockResolvedValueOnce({
          data: { code: 1000, data: sampleScreening },
        });

      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: {
          code: 1000,
          data: {
            ...sampleScreening,
            confirmed_emergency_call: true,
            emergency_call_button_pressed: true,
            emergency_phone_number: '115',
          },
        },
      });

      const config = await getRedAlertConfig();
      expect(config.questionnaire_version).toBe('v2');
      expect(config.questions).toHaveLength(4);
      expect(getSpy).toHaveBeenNthCalledWith(
        1,
        '/api/v1/triage/red-alert/config',
      );

      const submitPayload: SubmitRedAlertRequest = {
        application_session_id: 'sess-live-7',
        questionnaire_version: 'v2',
        has_breathing_difficulty: true,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      };
      await submitRedAlert(submitPayload);
      expect(postSpy).toHaveBeenNthCalledWith(1, '/api/v1/triage/red-alert', {
        ...submitPayload,
        confirmed_emergency_call: false,
        emergency_call_button_pressed: false,
      });

      await listRedAlerts({ patient_id: 42, has_anaphylaxis_risk: true });
      expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v1/triage/red-alert', {
        params: { patient_id: 42, has_anaphylaxis_risk: true },
      });

      await attachRedAlertPatient('sess-live-7');
      expect(postSpy).toHaveBeenNthCalledWith(
        2,
        '/api/v1/triage/red-alert/sess-live-7/attach-patient',
      );

      const callPayload = {
        confirmed_emergency_call: true,
        emergency_call_button_pressed: true,
        emergency_phone_number: '115',
        emergency_call_pressed_at: '2026-12-20T10:01:00Z',
      };
      await recordEmergencyCall('sess-live-7', callPayload);
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/triage/red-alert/sess-live-7/emergency-call',
        callPayload,
      );
    });

    it('throws ApiError when envelope returns non-1000 error code', async () => {
      jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: 1004,
          message: 'Không tìm thấy phiên sàng lọc',
          data: null,
        },
      });

      await expect(attachRedAlertPatient('not-found')).rejects.toBeInstanceOf(
        ApiError,
      );
    });

    it('sanitizes malicious or non-numeric emergency phone numbers to fallback 115', async () => {
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: 1000,
          data: {
            questionnaire_version: 'v1.0',
            default_emergency_phone: '*21*0909123456#',
          },
        },
      });
      const cfg = await getRedAlertConfig();
      expect(cfg.default_emergency_phone).toBe('115');

      jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: 1000,
          data: {
            screening_id: 99,
            application_session_id: 'sess-inject',
            patient_id: null,
            questionnaire_version: 'v1.0',
            has_breathing_difficulty: '1',
            has_dizziness_or_chest_tightness: '0',
            has_lip_tongue_or_throat_swelling: false,
            has_abdominal_pain_or_persistent_vomiting: false,
            has_anaphylaxis_risk: 'true',
            routing_result: 'EMERGENCY_CALL',
            recommended_emergency_phone: '115,9999#',
          },
        },
      });
      const res = await submitRedAlert({
        application_session_id: 'sess-inject',
        questionnaire_version: 'v1.0',
        has_breathing_difficulty: true,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      });
      expect(res.has_breathing_difficulty).toBe(true);
      expect(res.has_anaphylaxis_risk).toBe(true);
      expect(res.recommended_emergency_phone).toBe('115');
    });
  });
});
