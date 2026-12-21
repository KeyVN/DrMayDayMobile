import { apiClient, ApiError } from '../../src/core/api/apiClient';
import * as mockConfig from '../../src/core/config/mockConfig';
import {
  listRedAlerts,
  submitRedAlert,
} from '../../src/features/triage/api/triageRepository';
import { createSessionId } from '../../src/features/triage/screens/RedAlertScreeningScreen';
import { templateRepository } from '../../src/features/dynamic-form/api/templateRepository';
import {
  createAas7Score,
  getAas7ScoresByPatient,
  updateAas7Score,
} from '../../src/features/uas7/api/aas7Repository';
import { getNotifications } from '../../src/features/notifications/api/notificationRepository';
import { patientRecordRepository } from '../../src/features/medical-record/api/patientRecordRepository';
import { mediaRepository } from '../../src/features/media/api/mediaRepository';
import { ACUTE_A_TEMPLATE_FALLBACK } from '../../src/features/dynamic-form/templates/acuteATemplateFallback';
import { CHRONIC_B_TEMPLATE_FALLBACK } from '../../src/features/dynamic-form/templates/chronicBTemplateFallback';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('Live API contract regressions (160.191.46.107:8090)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Triage: nullable boolean flags & UUID v4 session id', () => {
    it('generates RFC 4122 UUID v4 for application_session_id', () => {
      const id1 = createSessionId();
      const id2 = createSessionId();
      expect(id1).toMatch(UUID_V4_REGEX);
      expect(id2).toMatch(UUID_V4_REGEX);
      expect(id1).not.toBe(id2);
    });

    it('parses POST and GET /api/v1/triage/red-alert when confirmed_emergency_call is null', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const serverItem = {
        screening_id: 115,
        application_session_id: '957f193c-717e-4b27-b442-416b51f7a16c',
        patient_id: null,
        questionnaire_version: 'APP_GD1_V1',
        has_breathing_difficulty: false,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
        has_anaphylaxis_risk: false,
        routing_result: 'CHUYEN_BUOC_1',
        confirmed_emergency_call: null,
        emergency_call_button_pressed: null,
        emergency_phone_number: null,
        emergency_call_pressed_at: null,
        started_at: '2026-12-21T11:48:00Z',
        completed_at: '2026-12-21T11:48:01Z',
      };

      jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: { code: '1000', message: 'Thành công', data: serverItem },
      } as never);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: { code: '1000', message: 'Thành công', data: [serverItem] },
      } as never);

      const submitted = await submitRedAlert({
        application_session_id: serverItem.application_session_id,
        questionnaire_version: 'APP_GD1_V1',
        has_breathing_difficulty: false,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      });
      expect(submitted.confirmed_emergency_call).toBe(false);
      expect(submitted.emergency_call_button_pressed).toBe(false);

      const listed = await listRedAlerts();
      expect(listed).toHaveLength(1);
      expect(listed[0].confirmed_emergency_call).toBe(false);
    });
  });

  describe('2. Templates: Spring Page data.content & real field aliases', () => {
    it('unwraps Spring Page data.content and maps code_template -> id on GET /api/v1/templates/all', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Lấy danh sách mẫu phiếu thành công',
          data: {
            content: [
              {
                code_template: 'CAP_TU_KHAI',
                name: 'Bệnh án mày đay cấp - bệnh nhân tự khai',
                description: 'Nhánh A',
                version: '1.0',
                is_active: true,
              },
            ],
            page: 1,
            size: 20,
            total_elements: 1,
            total_pages: 1,
          },
        },
      } as never);

      const list = await templateRepository.getTemplates();
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe('CAP_TU_KHAI');
      expect(list[0].name).toContain('mày đay cấp');
    });

    it('normalizes code_template, section_id, question_id, type_question (incl. label), and option_text on GET /api/v1/templates/{id}', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Lấy chi tiết mẫu phiếu thành công',
          data: {
            code_template: 'CAP_TU_KHAI',
            name: 'Bệnh án mày đay cấp',
            version: '1.0',
            is_active: true,
            sections: [
              {
                section_id: 6,
                template_id: 'CAP_TU_KHAI',
                title: 'A.0 Tư vấn ban đầu',
                order: 0,
                is_required: false,
                filled_by: 'patient',
                questions: [
                  {
                    question_id: 'CAP_A0_TU_VAN',
                    section_id: 6,
                    question_text: 'Tư vấn ban đầu',
                    type_question: 'label',
                    order: 1,
                    is_required: false,
                    allow_image: false,
                    options: [],
                  },
                  {
                    question_id: 'CAP_A2_TRIEU_CHUNG',
                    section_id: 6,
                    question_text: 'Biểu hiện ở da?',
                    type_question: 'checkbox',
                    order: 2,
                    is_required: false,
                    allow_image: false,
                    show_if_answer: { value: 'co' },
                    options: [
                      {
                        id: 19,
                        option_text: 'Phù mạch (sưng nề)',
                        option_value: 'phu_mach',
                        order: 1,
                        trigger_image_upload: false,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
      } as never);

      const tmpl = await templateRepository.getTemplateById('CAP_TU_KHAI');
      expect(tmpl.id).toBe('CAP_TU_KHAI');
      expect(tmpl.sections[0].id).toBe('6');
      expect(tmpl.sections[0].questions[0].id).toBe('CAP_A0_TU_VAN');
      expect(tmpl.sections[0].questions[0].question_type).toBe('label');
      expect(tmpl.sections[0].questions[1].show_if_answer).toBe('co');
      expect(tmpl.sections[0].questions[1].options?.[0].option_label).toBe(
        'Phù mạch (sưng nề)',
      );
    });
  });

  describe('3. AAS7: nullable chronic_record_id/record_id & no-swelling score payload', () => {
    it('parses GET /api/v1/aas7-scores/patient/{id} when chronic_record_id is null', async () => {
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Thành công',
          data: [
            {
              aas7_score_id: 1,
              patient_id: 2,
              chronic_record_id: null,
              tracking_date: '2026-12-21',
              has_swelling_episode: false,
              onset_time: null,
              discomfort_level: null,
              activity_limitation: null,
              appearance_impact: null,
              overall_severity: null,
              daily_aas_score: 0,
              updated_at: '2026-12-21T08:14:15Z',
            },
          ],
        },
      } as never);

      const list = await getAas7ScoresByPatient(
        { patient_id: '2' },
        { useMock: false },
      );
      expect(list).toHaveLength(1);
      expect(list[0].chronic_record_id).toBe('');
      expect(list[0].daily_aas_score).toBe(0);
    });

    it('sends null (not 0) for 4 score fields on POST and PUT when has_swelling_episode is false', async () => {
      const serverResp = {
        code: '1000',
        message: 'Thành công',
        data: {
          aas_id: 1,
          record_id: null,
          patient_id: 2,
          tracking_date: '2026-12-21',
          has_swelling_episode: false,
          onset_at: null,
          discomfort_level: null,
          activity_limitation: null,
          appearance_impact: null,
          overall_severity: null,
          daily_aas_score: 0,
          updated_at: '2026-12-21T12:04:58Z',
        },
      };

      const postSpy = jest
        .spyOn(apiClient, 'post')
        .mockResolvedValueOnce({ data: serverResp } as never);
      const putSpy = jest
        .spyOn(apiClient, 'put')
        .mockResolvedValueOnce({ data: serverResp } as never);

      const created = await createAas7Score(
        {
          record_id: '3',
          date: '2026-12-21',
          has_swelling_episode: false,
        },
        { useMock: false },
      );
      expect(created.record_id).toBe('');
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/aas7-scores',
        expect.objectContaining({
          has_swelling_episode: false,
          onset_at: null,
          discomfort_level: null,
          activity_limitation: null,
          appearance_impact: null,
          overall_severity: null,
        }),
      );

      const updated = await updateAas7Score(
        '1',
        { has_swelling_episode: false },
        { useMock: false },
      );
      expect(updated.aas_id).toBe('1');
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/aas7-scores/1',
        expect.objectContaining({
          has_swelling_episode: false,
          onset_at: null,
          discomfort_level: null,
          activity_limitation: null,
          appearance_impact: null,
          overall_severity: null,
        }),
      );
    });
  });

  describe('4. Notifications: Spring Page data.content', () => {
    it('unwraps Spring Page data.content on GET /api/v1/notifications', async () => {
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Thành công',
          data: {
            content: [
              {
                id: 4,
                user_id: 2,
                title: 'Nhắc lịch khám',
                body: 'Bạn có lịch tái khám vào ngày mai.',
                type: 'appointment',
                avatar: null,
                reference_id: null,
                is_read: true,
                read_at: '2026-12-20T16:41:53Z',
                created_at: '2026-12-16T16:20:02Z',
                updated_at: '2026-12-20T16:41:53Z',
              },
            ],
            page: 1,
            size: 20,
            total_elements: 1,
            total_pages: 1,
          },
        },
      } as never);

      const page = await getNotifications(
        { page: 1, limit: 20 },
        { useMock: false },
      );
      expect(page.items).toHaveLength(1);
      expect(page.items[0].id).toBe('4');
      expect(page.limit).toBe(20);
      expect(page.total_records).toBe(1);
      expect(page.total_pages).toBe(1);
    });
  });

  describe('5. Live guards: Classify 404 fallback & Media GET /{id} 405', () => {
    it('falls back to local classify questions and CAP/MAN routing on 404/1004', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const err404 = new ApiError('Resource was not found', {
        code: '1004',
        status: 404,
      });

      jest.spyOn(apiClient, 'get').mockRejectedValueOnce(err404);
      const questions = await patientRecordRepository.getClassifyQuestions();
      expect(questions.length).toBeGreaterThanOrEqual(2);

      // Acute (< 6 weeks) -> prefers live CAP template from /templates/all when available (also handles HTTP 405)
      const err405 = new ApiError('Request contains invalid fields', {
        code: '1001',
        status: 405,
      });
      jest.spyOn(apiClient, 'post').mockRejectedValueOnce(err405);
      jest.spyOn(templateRepository, 'getTemplates').mockResolvedValueOnce([
        {
          id: 'CAP_TU_KHAI',
          name: 'Bệnh án mày đay cấp - bệnh nhân tự khai',
          sections: [],
        },
      ]);
      const capRes = await patientRecordRepository.classifyTemplate([
        { question_id: 'cq-2', option_value: 'acute_lt_6w' },
      ]);
      expect(capRes.template_id).toBe('CAP_TU_KHAI');

      // Chronic (>= 6 weeks) -> falls back to CHRONIC_B_TEMPLATE_FALLBACK if no MAN template on server
      jest.spyOn(apiClient, 'post').mockRejectedValueOnce(err404);
      jest.spyOn(templateRepository, 'getTemplates').mockResolvedValueOnce([
        {
          id: 'CAP_TU_KHAI',
          name: 'Bệnh án mày đay cấp',
          sections: [],
        },
      ]);
      const manRes = await patientRecordRepository.classifyTemplate([
        { question_id: 'cq-2', option_value: 'chronic_gte_6w' },
      ]);
      expect(manRes.template_id).toBe(CHRONIC_B_TEMPLATE_FALLBACK.id);

      // Acute fallback when /templates/all fails
      jest.spyOn(apiClient, 'post').mockRejectedValueOnce(err404);
      jest
        .spyOn(templateRepository, 'getTemplates')
        .mockRejectedValueOnce(new Error('offline'));
      const capFallback = await patientRecordRepository.classifyTemplate([
        { question_id: 'cq-2', option_value: 'acute_lt_6w' },
      ]);
      expect(capFallback.template_id).toBe(ACUTE_A_TEMPLATE_FALLBACK.id);
    });

    it('uses listAttachments(recordId) in getMediaAttachment when recordId is provided and handles 405 clearly', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              attachment_id: 3,
              record_id: 3,
              file_url: 'http://160.191.46.107:9000/drmayday/a.jpg',
            },
          ],
        },
      } as never);

      const found = await mediaRepository.getMediaAttachment('3', {
        recordId: '3',
      });
      expect(found.id).toBe('3');
      expect(getSpy).toHaveBeenCalledWith('/api/v1/attachments', {
        params: { record_id: '3' },
      });

      getSpy.mockRejectedValueOnce(
        new ApiError('Request contains invalid fields', {
          code: '1001',
          status: 405,
        }),
      );
      await expect(mediaRepository.getMediaAttachment('3')).rejects.toThrow(
        /listAttachments|không hỗ trợ/i,
      );
    });
  });
});
