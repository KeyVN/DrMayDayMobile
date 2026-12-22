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
import {
  createPrescription,
  getMedicines,
  upsertLabResultsByExam,
} from '../../src/features/clinical/api/clinicalRepository';
import {
  getLegacyPrescriptions,
  getRecordAttachments,
  getStopMedicationInstructions,
  upsertStopMedicationInstructions,
} from '../../src/features/doctor-clinical/api/clinicalCatalogRepository';
import { upsertInfectionStatus } from '../../src/features/doctor-clinical/api/examRepository';
import { formatWhealCharacteristicLabel } from '../../src/features/doctor-clinical/screens/DoctorWhealScreen';
import {
  getDoctorMedicalRecordSummary,
  listDoctorPendingRecords,
} from '../../src/features/doctor/api/doctorPendingRepository';
import {
  createDoctorPatient,
  searchDoctorPatients,
} from '../../src/features/doctor/api/doctorPatientRepository';
import { getDoctorSchedule } from '../../src/features/doctor/api/doctorScheduleRepository';
import { getDoctorCaseDetail } from '../../src/features/doctor/api/doctorCaseDetailRepository';
import {
  getNotificationSettings,
  updateNotificationSettings,
} from '../../src/features/profile/api/notificationSettingsRepository';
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

  describe('6. Prescriptions, Stop Instructions, Lab Results & Positive Triage', () => {
    it('maps POST /api/v1/prescriptions to OpenAPI record_id + custom_medicine_name and parses OpenAPI response', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Tạo thành công',
          data: {
            prescription_id: 10,
            record_id: 3,
            prescribed_date: '2026-12-21',
            prescription_status: 'active',
            treatment_notes: 'Bậc 1',
            items: [
              {
                item_id: 101,
                medicine_id: null,
                custom_medicine_name: 'Cetirizine 10mg',
                dosage: '1 viên • 1 lần/ngày',
                duration: '14 ngày',
              },
            ],
          },
        },
      } as never);

      const created = await createPrescription({
        medical_record_id: '3',
        note: 'Bậc 1',
        items: [
          {
            medicine_name: 'Cetirizine 10mg',
            dosage: '1 viên',
            frequency: '1 lần/ngày',
            duration: '14 ngày',
            instruction: 'Uống buổi tối',
          },
        ],
      });

      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/prescriptions',
        expect.objectContaining({
          record_id: 3,
          treatment_notes: 'Bậc 1',
          items: [
            expect.objectContaining({
              custom_medicine_name: 'Cetirizine 10mg',
              duration: '14 ngày',
            }),
          ],
        }),
      );
      expect(created.id).toBe('10');
      expect(created.medical_record_id).toBe('3');
      expect(created.items[0].medicine_name).toBe('Cetirizine 10mg');
    });

    it('maps PUT & GET /api/v1/stop-instructions between Vietnamese domain fields and OpenAPI English keys', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const serverPlan = {
        prescription_id: 10,
        stop_medication_next_time: true,
        instructions: [
          {
            instruction_id: 5,
            medication_to_stop: 'Cetirizine 10mg',
            stop_from_date: '2026-12-25',
            duration_off_days: 3,
            purpose: 'test_kich_thich',
            other_purpose_details: null,
          },
        ],
      };

      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: { code: '1000', data: serverPlan },
      } as never);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: { code: '1000', data: serverPlan },
      } as never);

      const saved = await upsertStopMedicationInstructions({
        don_thuoc_id: '10',
        instructions: [
          {
            thuoc_can_ngung: 'Cetirizine 10mg',
            ngung_tu_ngay: '2026-12-25',
            thoi_gian_ngung_ngay: 3,
            muc_dich: 'test_kich_thich',
            muc_dich_khac_ghi_ro: null,
          },
        ],
      });

      expect(putSpy).toHaveBeenCalledWith('/api/v1/stop-instructions', {
        prescription_id: 10,
        instructions: [
          expect.objectContaining({
            medication_to_stop: 'Cetirizine 10mg',
            stop_from_date: '2026-12-25',
            duration_off_days: 3,
            purpose: 'test_kich_thich',
          }),
        ],
      });
      expect(saved.don_thuoc_id).toBe('10');
      expect(saved.instructions[0].thuoc_can_ngung).toBe('Cetirizine 10mg');
      expect(saved.instructions[0].thoi_gian_ngung_ngay).toBe(3);

      const loaded = await getStopMedicationInstructions('10');
      expect(loaded.instructions[0].thuoc_can_ngung).toBe('Cetirizine 10mg');
    });

    it('parses OpenAPI English item fields in getLegacyPrescriptions', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              prescription_id: 10,
              record_id: 3,
              prescribed_date: '2026-12-21',
              prescription_status: 'active',
              treatment_notes: 'Bậc 1',
              stop_medication_next_time: false,
              items: [
                {
                  item_id: 101,
                  custom_medicine_name: 'Cetirizine 10mg',
                  dosage: '1 viên',
                  duration: '14 ngày',
                },
              ],
            },
          ],
        },
      } as never);

      const list = await getLegacyPrescriptions({ recordId: '3' });
      expect(list).toHaveLength(1);
      expect(list[0].items[0].ten_thuoc_bo_sung).toBe('Cetirizine 10mg');
      expect(list[0].items[0].lieu_dung).toBe('1 viên');
    });

    it('enforces record_id and normalizes crp/total_ige/wbc on PUT /api/v1/lab-results', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      await expect(
        upsertLabResultsByExam({
          exam_id: 1,
          crp: 2.5,
        } as never),
      ).rejects.toThrow(/record_id|cận lâm sàng/i);

      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            lab_result_id: '1',
            record_id: '3',
            exam_id: '1',
            crp: 2.5,
            total_ige: 120,
            wbc: 7.2,
          },
        },
      } as never);

      const saved = await upsertLabResultsByExam({
        record_id: '3',
        exam_id: '1',
        crp_value: 2.5,
        total_ige_value: 120,
        wbc_value: 7.2,
      } as never);

      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/lab-results',
        expect.objectContaining({
          record_id: 3,
          exam_id: 1,
          crp: 2.5,
          total_ige: 120,
          wbc: 7.2,
        }),
      );
      expect(saved.crp).toBe(2.5);
    });

    it('includes confirmed_emergency_call: false on positive POST /api/v1/triage/red-alert when omitted', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            screening_id: 118,
            application_session_id: 'f55b17e9-5587-4666-a191-c87699956b33',
            patient_id: null,
            questionnaire_version: 'APP_GD1_V1',
            has_breathing_difficulty: true,
            has_dizziness_or_chest_tightness: false,
            has_lip_tongue_or_throat_swelling: false,
            has_abdominal_pain_or_persistent_vomiting: false,
            has_anaphylaxis_risk: true,
            routing_result: 'NGUY_CO_PHAN_VE',
            confirmed_emergency_call: false,
            emergency_call_button_pressed: false,
          },
        },
      } as never);

      const res = await submitRedAlert({
        application_session_id: 'f55b17e9-5587-4666-a191-c87699956b33',
        questionnaire_version: 'APP_GD1_V1',
        has_breathing_difficulty: true,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
      });

      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/triage/red-alert',
        expect.objectContaining({
          has_breathing_difficulty: true,
          confirmed_emergency_call: false,
          emergency_call_button_pressed: false,
        }),
      );
      expect(res.has_anaphylaxis_risk).toBe(true);
    });
  });

  describe('7. Doctor connection fixes & Patient E2E fixes (6 bugs)', () => {
    it('unwraps Spring Page data.content and normalizes record_id/full_name/null template_id in listDoctorPendingRecords', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Thành công',
          data: {
            content: [
              {
                full_name: 'Nguyen Van A',
                patient_id: 2,
                record_id: 3,
                record_type: 'MAN',
                status: 'draft',
                template_id: null,
              },
            ],
            number: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
          },
        },
      } as never);

      const page = await listDoctorPendingRecords({ page: 1, limit: 20 });
      expect(page.items).toHaveLength(1);
      expect(page.items[0].id).toBe('3');
      expect(page.items[0].patient_id).toBe('2');
      expect(page.items[0].patient_name).toBe('Nguyen Van A');
      expect(page.total_records).toBe(1);
      expect(page.page).toBe(1);
    });

    it('falls back to GET /api/v1/medical-records/{id} when /summary returns HTTP 500 (1012)', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const getSpy = jest.spyOn(apiClient, 'get');
      getSpy
        .mockRejectedValueOnce(
          new ApiError('An unexpected error occurred', {
            code: '1012',
            status: 500,
          }),
        )
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: {
              record_id: 3,
              patient_id: 2,
              record_type: 'MAN',
              status: 'draft',
              template_id: null,
            },
          },
        } as never)
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: {
              patient_id: 2,
              full_name: 'Nguyen Van A',
              phone: '0912345678',
              health_insurance_number: 'DN4010123456789',
            },
          },
        } as never);

      const summary = await getDoctorMedicalRecordSummary('3');
      expect(summary.id).toBe('3');
      expect(summary.patient_id).toBe('2');
      expect(summary.patient_name).toBe('Nguyen Van A');
    });

    it('aggregates unique patients from /medical-records + /doctor/patients/{id} when searchDoctorPatients has empty keyword', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const getSpy = jest.spyOn(apiClient, 'get');
      getSpy
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: {
              content: [
                {
                  full_name: 'Nguyen Van A',
                  patient_id: 2,
                  record_id: 3,
                  record_type: 'MAN',
                  status: 'draft',
                  template_id: null,
                },
              ],
              number: 0,
              size: 50,
              totalElements: 1,
              totalPages: 1,
            },
          },
        } as never)
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: {
              patient_id: 2,
              full_name: 'Nguyen Van A',
              year_of_birth: 1990,
              gender: 'Nu',
              phone: '0912345678',
              health_insurance_number: 'DN4010123456789',
            },
          },
        } as never);

      const page = await searchDoctorPatients({});
      expect(page.items).toHaveLength(1);
      expect(page.items[0].id).toBe('2');
      expect(page.items[0].fullName).toBe('Nguyen Van A');
      expect(page.items[0].healthInsuranceNumber).toBe('DN4010123456789');
      expect(getSpy).not.toHaveBeenCalledWith(
        '/api/v1/doctor/patients/search',
        expect.anything(),
      );
    });

    it('deduplicates multiple exams sharing the same record_id in getMyMedicalRecords', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: { content: [] },
          },
        } as never)
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: [
              {
                exam_id: 1,
                record_id: 3,
                record_type: 'MAN',
                status: 'draft',
                exam_date: '2026-12-20',
                visit_number: 1,
              },
              {
                exam_id: 2,
                record_id: 3,
                record_type: 'MAN',
                status: 'draft',
                exam_date: '2026-12-21',
                visit_number: 2,
              },
            ],
          },
        } as never);

      const page = await patientRecordRepository.getMyMedicalRecords({
        patient_id: '2',
      });
      expect(page.items).toHaveLength(1);
      expect(page.items[0].id).toBe('3');
      expect(page.items[0].visit_number).toBe(2);
    });

    it('returns embedded fallback template directly in getTemplateById without HTTP call for fallback IDs', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const getSpy = jest.spyOn(apiClient, 'get');

      const chronic = await templateRepository.getTemplateById(
        CHRONIC_B_TEMPLATE_FALLBACK.id,
      );
      expect(chronic.id).toBe(CHRONIC_B_TEMPLATE_FALLBACK.id);
      expect(chronic.sections.length).toBeGreaterThan(0);

      const acute = await templateRepository.getTemplateById(
        ACUTE_A_TEMPLATE_FALLBACK.id,
      );
      expect(acute.id).toBe(ACUTE_A_TEMPLATE_FALLBACK.id);
      expect(getSpy).not.toHaveBeenCalled();
    });

    it('parses live GET /api/v1/medical-records/3 in getDoctorCaseDetail when record_id is used, template_id is null, and created_at is omitted', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Thành công',
          data: {
            diagnosis: { record_id: 3, record_type: 'MAN' },
            patient_id: 2,
            record_id: 3,
            record_type: 'MAN',
            status: 'draft',
            template_id: null,
          },
        },
      } as never);

      const detail = await getDoctorCaseDetail('3');
      expect(detail.id).toBe('3');
      expect(detail.patient_id).toBe('2');
      expect(detail.status).toBe('draft');
      expect(detail.template_id).toBe('');
      expect(detail.answers).toEqual([]);
    });

    it('parses live GET /api/v1/attachments in getRecordAttachments for both English and Vietnamese server keys', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          message: 'Thành công',
          data: [
            {
              attachment_id: 11,
              record_id: 3,
              original_file_name: 'lesion-arm.jpg',
              file_url: 'http://160.191.46.107:9000/drmayday/lesion-arm.jpg',
              file_format: 'jpg',
              media_type: 'image/jpeg',
              file_size_bytes: 4096,
              purpose_category: 'patient_photo',
              file_description: 'Cẳng tay phải',
              created_at: '2026-12-20T09:15:00Z',
            },
            {
              attachment_id: '12',
              record_id: '3',
              ten_tep_goc: 'legacy-photo.png',
              duong_dan_url: 'https://cdn.example.com/legacy-photo.png',
              dinh_dang_tep: 'png',
              loai_phuong_tien: 'image/png',
              dung_luong_byte: 2048,
              phan_loai_muc_dich: 'clinical_photo',
              mo_ta_tep: 'Ảnh bác sĩ chụp',
              thoi_diem_tao: '2026-12-20T10:00:00Z',
            },
          ],
        },
      } as never);

      const items = await getRecordAttachments('3');
      expect(items).toHaveLength(2);
      expect(items[0]).toMatchObject({
        attachment_id: '11',
        record_id: '3',
        ten_tep_goc: 'lesion-arm.jpg',
        duong_dan_url: 'http://160.191.46.107:9000/drmayday/lesion-arm.jpg',
        dinh_dang_tep: 'jpg',
        loai_phuong_tien: 'image/jpeg',
        dung_luong_byte: 4096,
        phan_loai_muc_dich: 'patient_photo',
        mo_ta_tep: 'Cẳng tay phải',
        thoi_diem_tao: '2026-12-20T09:15:00Z',
      });
      expect(items[1]).toMatchObject({
        attachment_id: '12',
        record_id: '3',
        ten_tep_goc: 'legacy-photo.png',
        duong_dan_url: 'https://cdn.example.com/legacy-photo.png',
      });
    });

    it('normalizes unaccented Vietnamese wheal characteristic labels for display', () => {
      expect(formatWhealCharacteristicLabel('Hình dang tron / bau duc')).toBe(
        'Hình dạng tròn / bầu dục',
      );
      expect(formatWhealCharacteristicLabel('Hinh dang dia ly')).toBe(
        'Hình dạng địa lý',
      );
      expect(formatWhealCharacteristicLabel('Mau do hong')).toBe('Màu đỏ hồng');
      expect(formatWhealCharacteristicLabel('Sẩn phù rải rác')).toBe(
        'Sẩn phù rải rác',
      );
    });
  });

  describe('8. Autonomous Mobile fallbacks for team server gaps (6 solutions)', () => {
    it('#1 resolves exam_id for POST /api/v1/prescriptions from options or GET /api/v1/exams', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            { exam_id: 1, visit_number: 1 },
            { exam_id: 2, visit_number: 2 },
          ],
        },
      } as never);
      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            prescription_id: 10,
            record_id: 3,
            prescribed_date: '2026-12-22',
            items: [],
          },
        },
      } as never);

      const created = await createPrescription({
        medical_record_id: '3',
        note: 'Khang histamine H1 TH2',
        items: [
          {
            medicine_name: 'Bilastine 20mg',
            dosage: '1 viên',
            frequency: '1 lần/ngày',
            duration: '14 ngày',
          },
        ],
      });

      expect(created.id).toBe('10');
      expect(getSpy).toHaveBeenCalledWith('/api/v1/exams', {
        params: { record_id: 3 },
      });
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/prescriptions',
        expect.objectContaining({
          record_id: 3,
          exam_id: 2,
        }),
      );
    });

    it('#2 skips PUT /api/v1/infection-status for MAN records and calls server for CAP records', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 9,
            infection_status_id: 5,
            cough: true,
          },
        },
      } as never);

      const skipped = await upsertInfectionStatus(
        { record_id: '3', cough: true },
        { recordType: 'MAN' },
      );
      expect(skipped.record_id).toBe('3');
      expect(putSpy).not.toHaveBeenCalled();

      const savedCap = await upsertInfectionStatus(
        { record_id: '9', cough: true },
        { recordType: 'CAP' },
      );
      expect(savedCap.infection_status_id).toBe('5');
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/infection-status',
        expect.objectContaining({ record_id: 9, cough: true }),
      );
    });

    it('#3 returns safe read-only fallback suggestions when GET /api/v1/medicines is empty', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: { code: '1000', data: [] },
      } as never);

      const meds = await getMedicines();
      expect(meds.length).toBeGreaterThanOrEqual(5);
      expect(meds.every(m => m.medicine_id === '')).toBe(true);
    });

    it('#4 derives DoctorSchedule from medical-records + exams when GET /doctor/schedule returns 500/1012', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const getSpy = jest.spyOn(apiClient, 'get').mockImplementation(((
        url: string,
      ) => {
        if (url === '/api/v1/doctor/schedule') {
          return Promise.reject(
            new ApiError('An unexpected error occurred', {
              code: '1012',
              status: 500,
            }),
          );
        }
        if (url === '/api/v1/medical-records') {
          return Promise.resolve({
            data: {
              code: '1000',
              data: {
                content: [
                  {
                    record_id: 3,
                    patient_id: 2,
                    patient_name: 'Nguyen Van A',
                    status: 'draft',
                    created_at: '2026-12-20T08:00:00Z',
                  },
                ],
                number: 0,
                size: 50,
                totalElements: 1,
                totalPages: 1,
              },
            },
          });
        }
        if (url === '/api/v1/exams') {
          return Promise.resolve({
            data: {
              code: '1000',
              data: [
                {
                  exam_id: 1,
                  record_id: 3,
                  visit_number: 1,
                  exam_date: '2026-12-20',
                  follow_up_appointment_date: '2027-01-04',
                },
              ],
            },
          });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      }) as never);

      const schedule = await getDoctorSchedule({
        filter: 'all',
        date: '2026-12-22',
      });
      expect(getSpy).toHaveBeenCalledWith(
        '/api/v1/doctor/schedule',
        expect.anything(),
      );
      expect(schedule.items.length).toBeGreaterThan(0);
      expect(schedule.items[0].medicalRecordId).toBe('3');
      expect(schedule.items[0].source).toBe('local_adapter');
    });

    it('#5 falls back notification-settings GET/PUT to MMKV on 500/1012', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const err500 = new ApiError('An unexpected error occurred', {
        code: '1012',
        status: 500,
      });
      jest.spyOn(apiClient, 'put').mockRejectedValueOnce(err500);
      jest.spyOn(apiClient, 'get').mockRejectedValueOnce(err500);

      const saved = await updateNotificationSettings(
        {
          appointmentReminderEnabled: false,
          labResultEnabled: true,
          uas7ReminderEnabled: false,
          soundEnabled: true,
        },
        { useMock: false },
      );
      expect(saved.appointmentReminderEnabled).toBe(false);
      expect(saved.uas7ReminderEnabled).toBe(false);

      const loaded = await getNotificationSettings({ useMock: false });
      expect(loaded.appointmentReminderEnabled).toBe(false);
      expect(loaded.uas7ReminderEnabled).toBe(false);
    });

    it('#6 falls back createDoctorPatient to POST /api/v1/auth/register + doctor search on 500/1012', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const err500 = new ApiError('An unexpected error occurred', {
        code: '1012',
        status: 500,
      });
      const postSpy = jest
        .spyOn(apiClient, 'post')
        .mockRejectedValueOnce(err500)
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: { user_id: 99, phone_number: '0971112233' },
          },
        } as never);
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            items: [
              {
                patient_id: 42,
                full_name: 'Bệnh nhân Fallback',
                phone_number: '0971112233',
                gender: 'Nam',
                date_of_birth: '1992-01-01',
              },
            ],
            page: 1,
            page_size: 10,
            total_items: 1,
          },
        },
      } as never);

      const created = await createDoctorPatient({
        full_name: 'Bệnh nhân Fallback',
        phone: '0971112233',
        gender: 'male',
        year_of_birth: 1992,
      });

      expect(created.id).toBe('42');
      expect(created.createdViaFallback).toBe(true);
      expect(created.temporaryPassword).toBe('DrMd@2233!');
      expect(postSpy).toHaveBeenNthCalledWith(
        2,
        '/api/v1/auth/register',
        expect.objectContaining({
          full_name: 'Bệnh nhân Fallback',
          phone_number: '0971112233',
          username: '0971112233',
          gender: 'Nam',
          date_of_birth: '1992-01-01',
        }),
      );
    });
  });
});
