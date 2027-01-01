import { onlineManager } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { resetDynamicFormMocks } from '../../../src/features/dynamic-form/api/templateMock';
import { resetPatientRecordMockStore } from '../../../src/features/medical-record/api/patientRecordMock';
import {
  getPatientRecordErrorMessage,
  isMedicalRecordConflictError,
  medicalRecordDetailSchema,
  patientRecordRepository,
} from '../../../src/features/medical-record/api/patientRecordRepository';

describe('patientRecordRepository (EPIC-06)', () => {
  beforeEach(() => {
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv?.();
    const keychain = require('react-native-keychain');
    keychain.__resetMockKeychain?.();

    clearMedicalCache();
    resetDynamicFormMocks();
    resetPatientRecordMockStore();
    onlineManager.setOnline(true);
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(() => {
    clearMedicalCache();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('fetches classify questions (medrec01) and classifies template (medrec02)', async () => {
    const questions = await patientRecordRepository.getClassifyQuestions();
    expect(questions.length).toBeGreaterThanOrEqual(2);
    expect(questions[0].options?.length).toBeGreaterThan(0);

    const result = await patientRecordRepository.classifyTemplate([
      {
        question_id: questions[0].id,
        option_id: questions[0].options?.[0].id,
        option_value: questions[0].options?.[0].option_value,
      },
    ]);
    expect(result.template_id).toBe('tmpl-urticaria-v1');
  });

  it('creates medical record (medrec03) and blocks write when offline (ADR-0004)', async () => {
    const created = await patientRecordRepository.createMedicalRecord({
      template_id: 'tmpl-urticaria-v1',
      status: 'pending',
      answers: [
        {
          question_id: 'q-onset-date',
          answer_text: '2026-11-24',
          answer_value: '2026-11-24',
        },
      ],
    });
    expect(created.id).toBeTruthy();
    expect(created.status).toBe('pending');
    expect(created.answers).toHaveLength(1);

    onlineManager.setOnline(false);
    await expect(
      patientRecordRepository.createMedicalRecord({
        template_id: 'tmpl-urticaria-v1',
        status: 'pending',
        answers: [],
      }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('lists patient records across all 5 statuses (medrec13) and fetches summary (medrec06)', async () => {
    const all = await patientRecordRepository.getMyMedicalRecords();
    const statuses = new Set(all.items.map(item => item.status));
    expect(statuses).toEqual(
      new Set(['draft', 'pending', 'in_progress', 'completed', 'cancelled']),
    );

    const completedOnly = await patientRecordRepository.getMyMedicalRecords({
      status: 'completed',
    });
    expect(completedOnly.items.length).toBeGreaterThan(0);
    expect(completedOnly.items.every(item => item.status === 'completed')).toBe(
      true,
    );

    const summary = await patientRecordRepository.getMedicalRecordSummary(
      'mr-001',
    );
    expect(summary.id).toBe('mr-001');
    expect(summary.status).toBe('in_progress');
  });

  it('upserts answers (medrec10) when active and rejects with 1005 when completed', async () => {
    const updated = await patientRecordRepository.upsertMedicalRecordAnswers(
      'mr-001',
      {
        answers: [
          {
            question_id: 'q-itch-days',
            answer_text: '12',
            answer_value: '12',
          },
        ],
      },
    );
    const itchAnswer = updated.answers.find(
      item => item.question_id === 'q-itch-days',
    );
    expect(itchAnswer?.answer_value).toBe('12');

    await expect(
      patientRecordRepository.upsertMedicalRecordAnswers('mr-002', {
        answers: [
          {
            question_id: 'q-itch-days',
            answer_text: '99',
            answer_value: '99',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ApiError);

    await expect(
      patientRecordRepository.upsertMedicalRecordAnswers('mr-002', {
        answers: [
          {
            question_id: 'q-itch-days',
            answer_text: '99',
            answer_value: '99',
          },
        ],
      }),
    ).rejects.toMatchObject({ code: '1005' });
  });

  it('fetches lab requests (lab02) and prescriptions for a medical record', async () => {
    const labs = await patientRecordRepository.getLabRequestsByMedicalRecord(
      'mr-001',
    );
    expect(labs).toHaveLength(1);
    expect(labs[0].items).toHaveLength(2);
    expect(labs[0].items[0].result_id).toBe('lab-res-1');
    expect(labs[0].items[1].result_id).toBe('');

    const rxs = await patientRecordRepository.getPrescriptionsByMedicalRecord(
      'mr-001',
    );
    expect(rxs).toHaveLength(1);
    expect(rxs[0].note).toBeTruthy();
    expect(rxs[0].items).toHaveLength(2);
    expect(rxs[0].items[0].medicine_name).toBe('Cetirizine 10mg');
  });

  it('preserves answers[].attachments and coerces string pagination fields via Zod', async () => {
    const parsedDetail = medicalRecordDetailSchema.parse({
      id: 501,
      patient_id: 201,
      patient_name: 'Nguyễn Thị Minh',
      template_id: 10,
      template_name: 'Phiếu khám Mề đay',
      assigned_doctor_id: null,
      assigned_doctor_name: null,
      status: 'pending',
      instructions: null,
      created_at: '2026-12-01T08:00:00Z',
      updated_at: null,
      completed_at: null,
      answers: [
        {
          id: 901,
          question_id: 'q-has-rash',
          question_option_id: 'opt-rash-yes',
          answer_text: 'Có nổi mẩn',
          answer_value: 'yes',
          attachments: [
            {
              id: 301,
              file_url: 'https://cdn.example.com/rash-1.jpg',
              media_type: null,
              category: null,
              description: 'Vùng cổ tay',
              size_bytes: '10240',
              mime_type: 'image/jpeg',
              created_at: null,
            },
          ],
        },
      ],
    });

    expect(parsedDetail.answers[0].attachments).toEqual([
      {
        id: '301',
        file_url: 'https://cdn.example.com/rash-1.jpg',
        media_type: undefined,
        category: undefined,
        description: 'Vùng cổ tay',
        size_bytes: 10240,
        mime_type: 'image/jpeg',
        created_at: undefined,
      },
    ]);

    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            content: [
              {
                record_id: 501,
                patient_id: 'pat-1',
                template_id: 10,
                status: 'pending',
                created_at: '2026-12-01T08:00:00Z',
              },
            ],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [],
        },
      });

    const pageResult = await patientRecordRepository.getMyMedicalRecords({
      page: 2,
      limit: 10,
    });
    expect(pageResult.page).toBe(2);
    expect(pageResult.limit).toBe(10);
    expect(pageResult.total_records).toBe(1);
    expect(pageResult.total_pages).toBe(1);
    expect(pageResult.items[0].id).toBe('501');
  });

  it('calls new team backend endpoints and maps ExamHistoryResponse fields', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get');
    const postSpy = jest.spyOn(apiClient, 'post');
    const putSpy = jest.spyOn(apiClient, 'put');

    getSpy
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            content: [
              {
                record_id: 701,
                patient_id: 'pat-1',
                record_type: 'chronic',
                status: 'in_progress',
                created_at: '2026-12-01T08:00:00Z',
              },
              {
                record_id: 711,
                patient_id: 'pat-1',
                record_type: 'acute',
                status: 'pending',
                created_at: '2026-12-03T08:00:00Z',
              },
              {
                record_id: 999,
                patient_id: 'other-patient',
                record_type: 'acute',
                status: 'pending',
                created_at: '2026-12-03T08:00:00Z',
              },
            ],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              record_id: 701,
              record_type: 'chronic',
              exam_id: 801,
              status: 'draft',
              visit_number: 3,
              exam_date: '2026-12-01',
              doctor_id: 55,
              doctor: { doctor_id: 55, full_name: 'BS. Trần B' },
              clinic: { clinic_id: 9, name: 'Phòng khám Da liễu 2' },
              exam_session_type: 'follow_up',
              follow_up_date: '2026-12-15',
            },
          ],
        },
      });
    const history = await patientRecordRepository.getMyMedicalRecords({
      status: 'in_progress',
    });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/medical-records', {
      params: { page: 1, size: 50 },
    });
    expect(getSpy).toHaveBeenCalledWith(
      '/api/v1/patients/pat-1/medical-records/history',
    );
    expect(history.items).toHaveLength(1);
    expect(history.items[0]).toMatchObject({
      id: '701',
      status: 'in_progress',
      exam_id: '801',
      visit_number: 3,
      follow_up_date: '2026-12-15',
      assigned_doctor_name: 'BS. Trần B',
      clinic_name: 'Phòng khám Da liễu 2',
      record_type: 'chronic',
    });

    postSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          record_id: 702,
          patient_id: 'pat-1',
          template_id: 'tmpl-1',
          status: 'draft',
          first_examination_at: '2026-12-02',
        },
      },
    });
    const created = await patientRecordRepository.createMedicalRecord({
      template_id: 'tmpl-1',
      answers: [],
    });
    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/patients/pat-1/medical-records',
      { template_id: 'tmpl-1', answers: [] },
    );
    expect(created.id).toBe('702');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          record_id: 701,
          patient_id: 'pat-1',
          template_id: 'tmpl-1',
          status: 'in_progress',
          exam_id: 801,
          visit_number: 3,
          follow_up_date: '2026-12-15',
          instructions: 'Uống thuốc đúng giờ',
          next_visit_plan: 'Tái khám đánh giá UAS7',
          visit_summary: 'Đáp ứng tốt',
        },
      },
    });
    const detail = await patientRecordRepository.getMedicalRecordDetail('701');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/medical-records/701');
    expect(detail).toMatchObject({
      id: '701',
      exam_id: '801',
      visit_number: 3,
      follow_up_date: '2026-12-15',
      instructions: 'Uống thuốc đúng giờ',
      next_visit_plan: 'Tái khám đánh giá UAS7',
      visit_summary: 'Đáp ứng tốt',
    });

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            exam_id: 801,
            record_id: 701,
            follow_up_date: '2026-12-15',
            instructions: 'Tránh hải sản',
            next_visit_plan: 'Đánh giá lại sau 2 tuần',
            visit_summary: 'Ổn định',
          },
        ],
      },
    });
    const exams = await patientRecordRepository.getExamsByRecord('701');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/exams', {
      params: { record_id: '701' },
    });
    expect(exams[0].follow_up_date).toBe('2026-12-15');

    putSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            id: 'ans-1',
            question_id: 'q-1',
            answer_text: 'yes',
            answer_value: 'yes',
          },
        ],
      },
    });
    const upserted = await patientRecordRepository.upsertMedicalRecordAnswers(
      '701',
      {
        answers: [
          { question_id: 'q-1', answer_text: 'yes', answer_value: 'yes' },
        ],
      },
    );
    expect(putSpy).toHaveBeenCalledWith('/api/v1/medical_records/701/answers', {
      answers: [{ question_id: 'q-1', answer_text: 'yes' }],
    });
    expect(upserted.answers[0].answer_value).toBe('yes');

    getSpy.mockResolvedValueOnce({
      data: { code: '1000', data: [] },
    });
    await patientRecordRepository.getLabRequestsByMedicalRecord('701', {
      examId: '801',
    });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/lab-results', {
      params: { exam_id: '801' },
    });

    getSpy.mockResolvedValueOnce({
      data: { code: '1000', data: [] },
    });
    await patientRecordRepository.getPrescriptionsByMedicalRecord('701');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/prescriptions', {
      params: { record_id: '701' },
    });

    const err1005 = new ApiError('', { code: '1005', status: 409 });
    const err1003 = new ApiError('', { code: '1003', status: 403 });
    const err1001 = new ApiError('', { code: '1001', status: 400 });
    expect(isMedicalRecordConflictError(err1005)).toBe(true);
    expect(getPatientRecordErrorMessage(err1005)).toContain(
      'hồ sơ đang hoạt động',
    );
    expect(getPatientRecordErrorMessage(err1005)).not.toContain('Mã 1005');
    expect(getPatientRecordErrorMessage(err1003)).toContain(
      'không dành cho bệnh nhân',
    );
    expect(getPatientRecordErrorMessage(err1003)).not.toContain('Mã 1003');
    expect(getPatientRecordErrorMessage(err1001)).toContain('không hợp lệ');
    expect(getPatientRecordErrorMessage(err1001)).not.toContain('Mã 1001');
  });

  it('routes patient flow createMedicalRecord to POST /api/v1/medical_records with CAP/MAN while keeping doctor flow intact', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          medical_record_id: 901,
          patient_id: 'pat-1',
          record_type: 'CAP',
          template_id: 'tmpl-acute-a',
          status: 'pending',
          created_at: '2026-12-22T09:00:00Z',
        },
      },
    });

    const created = await patientRecordRepository.createMedicalRecord(
      {
        template_id: 'tmpl-acute-a',
        status: 'pending',
        answers: [
          {
            question_id: 'q-1',
            question_option_id: null,
            answer_text: 'Đau rát',
            answer_value: 'burn',
          },
        ],
      },
      {
        useFormBuilderEndpoint: true,
        templateName: 'Phiếu khám mày đay cấp tính (Nhánh A)',
      },
    );

    expect(postSpy).toHaveBeenCalledWith('/api/v1/medical_records', {
      template_id: 'tmpl-acute-a',
      loai_benh_an: 'CAP',
      patient_id: 'pat-1',
      answers: [
        {
          question_id: 'q-1',
          question_option_id: null,
          answer_text: 'Đau rát',
          answer_value: 'burn',
        },
      ],
    });
    expect(created.id).toBe('901');
    expect(created.record_type).toBe('CAP');
    expect(created.answers).toHaveLength(1);
  });

  it('parses real prescription payloads, fetches stop-instructions by prescription_id, and merges labs across all exams skipping 404', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get');

    // Prescriptions with server-native fields (prescription_id, custom_medicine_name, missing frequency)
    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          items: [
            {
              prescription_id: 42,
              record_id: 701,
              prescribed_date: '2026-12-20',
              treatment_notes: 'Tái khám sau 2 tuần',
              stop_medication_next_time: true,
              medications_to_stop_before_follow_up: 'Ngừng Cetirizine 3 ngày',
              items: [
                {
                  prescription_item_id: 501,
                  custom_medicine_name: 'Bilastine 20mg',
                  dosage: '1 viên',
                  duration: '14 ngày',
                },
              ],
            },
          ],
        },
      },
    });
    const rxs = await patientRecordRepository.getPrescriptionsByMedicalRecord(
      '701',
    );
    expect(rxs).toHaveLength(1);
    expect(rxs[0]).toMatchObject({
      id: '42',
      medical_record_id: '701',
      note: 'Tái khám sau 2 tuần',
      treatment_notes: 'Tái khám sau 2 tuần',
      stop_medication_next_time: true,
      medications_to_stop_before_follow_up: 'Ngừng Cetirizine 3 ngày',
      created_at: '2026-12-20',
    });
    expect(rxs[0].items[0]).toMatchObject({
      id: '501',
      medicine_name: 'Bilastine 20mg',
      dosage: '1 viên',
      frequency: '',
      duration: '14 ngày',
    });

    // Stop instructions strictly by prescription_id (no record_id)
    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          prescription_id: 42,
          instructions: [
            {
              instruction_id: 7,
              medication_to_stop: 'Cetirizine 10mg',
              stop_from_date: '2027-01-01',
              duration_off_days: 3,
              purpose: 'Làm test da',
            },
          ],
        },
      },
    });
    const stopItems =
      await patientRecordRepository.getStopInstructionsByPrescription('42');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/stop-instructions', {
      params: { prescription_id: 42 },
    });
    expect(stopItems).toEqual([
      {
        id: '7',
        medication_to_stop: 'Cetirizine 10mg',
        stop_from_date: '2027-01-01',
        duration_off_days: 3,
        purpose: 'Làm test da',
        other_purpose_details: null,
      },
    ]);

    // Lab results across multiple exams: exam 1 has results, exam 2 returns 404, exam 3 has results
    getSpy
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [{ exam_id: 1 }, { exam_id: 2 }, { exam_id: 3 }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            lab_result_id: 11,
            record_id: 701,
            exam_id: 1,
            wbc: 7.4,
            crp: 2.1,
            total_ige: 115,
            performed_at: '2026-12-01T08:00:00Z',
          },
        },
      })
      .mockRejectedValueOnce(
        new ApiError('Not found', { code: '1004', status: 404 }),
      )
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            lab_result_id: 13,
            record_id: 701,
            exam_id: 3,
            total_ige: 180,
            performed_at: '2026-12-20T08:00:00Z',
          },
        },
      });

    const mergedLabs =
      await patientRecordRepository.getLabRequestsByMedicalRecord('701');
    expect(mergedLabs.map(l => l.id)).toEqual(['11', '13']);
    expect(mergedLabs[0].items.map(i => i.result_value)).toEqual([
      '7.4 G/L',
      '2.1 mg/L',
      '115 IU/mL',
    ]);
    expect(mergedLabs[1].items[0].result_value).toBe('180 IU/mL');
  });

  it('maps doctor_name fallback and CAP/MAN labels in history & detail hydration', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            record_id: 801,
            record_type: 'MAN',
            exam_id: 901,
            status: 'closed',
            exam_date: '2026-12-10',
            doctor: { doctor_id: 5, doctor_name: 'BS. Lê Văn C' },
          },
        ],
      },
    });
    const history = await patientRecordRepository.getMyMedicalRecords();
    expect(history.items[0]).toMatchObject({
      id: '801',
      status: 'completed',
      template_name: 'Mày đay mạn tính',
      assigned_doctor_name: 'BS. Lê Văn C',
      created_at: '2026-12-10',
    });

    getSpy
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 802,
            record_type: 'CAP',
            template_id: null,
            status: 'active',
          },
        },
      })
      .mockResolvedValueOnce({
        data: { code: '1000', data: [] },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              exam_id: 902,
              record_id: 802,
              exam_date: '2026-12-18',
              doctor: { doctor_id: 7, doctor_name: 'BS. Phạm D' },
            },
          ],
        },
      });
    const detail = await patientRecordRepository.getMedicalRecordDetail('802');
    expect(detail).toMatchObject({
      id: '802',
      status: 'in_progress',
      template_id: '',
      template_name: 'Mày đay cấp tính',
      assigned_doctor_name: 'BS. Phạm D',
      created_at: '2026-12-18',
    });
  });

  it('P1-1: keeps own patient records when person_id differs from user_id and backfills created_at from answers', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    useSessionStore.setState({
      token: 'jwt-b',
      role: 'PATIENT',
      user: { id: '94', role: 'PATIENT', fullName: 'Tran Thi Angio' },
      isHydrated: true,
    });
    const getSpy = jest.spyOn(apiClient, 'get');
    getSpy.mockImplementation(async (url: string) => {
      if (url === '/api/v1/medical-records') {
        return {
          data: {
            code: '1000',
            data: {
              content: [
                {
                  record_id: 86,
                  patient_id: 113,
                  record_type: 'MAN',
                  status: 'pending',
                  template_id: null,
                },
              ],
            },
          },
        };
      }
      if (url.includes('/medical-records/history')) {
        return { data: { code: '1000', data: [] } };
      }
      if (url === '/api/v1/medical_records/86/answers') {
        return {
          data: {
            code: '1000',
            data: [
              { id: 1, created_at: '2026-12-28T10:15:00.000Z' },
              { id: 2, created_at: '2026-12-28T10:20:00.000Z' },
            ],
          },
        };
      }
      return { data: { code: '1000', data: [] } };
    });

    const page = await patientRecordRepository.getMyMedicalRecords();
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      id: '86',
      status: 'pending',
      created_at: '2026-12-28T10:15:00.000Z',
    });
  });

  it('hydrates follow-up/exam fields via GET /api/v1/exams and normalizes OpenAPI LabResultResponse & paginated prescriptions', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get');

    getSpy
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 709,
            patient_id: 'pat-1',
            template_id: 'tmpl-1',
            status: 'in_progress',
          },
        },
      })
      .mockResolvedValueOnce({
        data: { code: '1000', data: [] },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              exam_id: 809,
              record_id: 709,
              visit_number: 2,
              follow_up_date: '2027-01-10',
              instructions: 'Uống thuốc sau ăn tối',
              next_visit_plan: 'Tái khám kiểm tra AAS7',
            },
          ],
        },
      });

    const detail = await patientRecordRepository.getMedicalRecordDetail('709');
    expect(detail.exam_id).toBe('809');
    expect(detail.follow_up_date).toBe('2027-01-10');
    expect(detail.instructions).toBe('Uống thuốc sau ăn tối');
    expect(detail.next_visit_plan).toBe('Tái khám kiểm tra AAS7');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          lab_result_id: 99,
          record_id: 709,
          exam_id: 809,
          wbc: 7.2,
          total_ige: 210,
          performed_at: '2026-12-20T09:00:00Z',
        },
      },
    });
    const labs = await patientRecordRepository.getLabRequestsByMedicalRecord(
      '709',
      { examId: '809' },
    );
    expect(labs).toHaveLength(1);
    expect(labs[0].items.map(i => i.test_name)).toEqual([
      'WBC',
      'IgE toàn phần',
    ]);

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          items: [
            {
              id: 'rx-9',
              medical_record_id: '709',
              note: 'Uống sáng tối',
              created_at: '2026-12-20',
              items: [],
            },
          ],
        },
      },
    });
    const rxs = await patientRecordRepository.getPrescriptionsByMedicalRecord(
      '709',
    );
    expect(rxs).toHaveLength(1);
    expect(rxs[0].id).toBe('rx-9');
  });

  it('normalizes id-keyed live detail payload statuses and returns empty labs when a record has no exams', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get');

    getSpy
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            id: 909,
            record_type: 'CAP',
            status: 'ACTIVE',
            patient_id: null,
            created_at: null,
          },
        },
      })
      .mockResolvedValueOnce({
        data: { code: '1000', data: [] },
      });

    const detail = await patientRecordRepository.getMedicalRecordDetail('909');
    expect(detail.id).toBe('909');
    expect(detail.status).toBe('in_progress');
    expect(detail.patient_id).toBe('');

    getSpy.mockResolvedValueOnce({
      data: { code: '1000', data: [] },
    });
    const emptyLabs =
      await patientRecordRepository.getLabRequestsByMedicalRecord('909');
    expect(emptyLabs).toEqual([]);

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          medical_record_id: 910,
          patient_id: 77,
          record_type: 'CAP',
          template_id: 'CAP_TU_KHAI',
          status: 'pending',
          created_at: '2026-12-22T05:30:00Z',
        },
      },
    });
    const created = await patientRecordRepository.createMedicalRecord(
      {
        patient_id: '77',
        template_id: 'CAP_TU_KHAI',
        status: 'pending',
        answers: [
          {
            question_id: 'CAP_A3_TRIEU_CHUNG',
            answer_value: JSON.stringify(['kho_tho']),
            answer_text: JSON.stringify(['kho_tho']),
          },
          {
            question_id: 'CAP_A9_TIEN_SU_GIA_DINH',
            question_option_id: '28',
            answer_value: 'khong',
            answer_text: 'khong',
          },
          {
            question_id: 'CAP_A1_THOI_GIAN',
            question_option_id: null,
            answer_text: '3 ngay',
            answer_value: '3 ngay',
          },
        ],
      },
      {
        useFormBuilderEndpoint: true,
        templateName: 'Bệnh án Mày đay Cấp tính',
      },
    );
    expect(created.id).toBe('910');
    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/medical_records',
      expect.objectContaining({
        answers: [
          {
            question_id: 'CAP_A3_TRIEU_CHUNG',
            answer_value: ['kho_tho'],
            answer_text: null,
          },
          {
            question_id: 'CAP_A9_TIEN_SU_GIA_DINH',
            question_option_id: 28,
          },
          {
            question_id: 'CAP_A1_THOI_GIAN',
            answer_text: '3 ngay',
          },
        ],
      }),
    );
  });

  it('handles AnswerCountResponse {"count": N} on upsertMedicalRecordAnswers without ZodError', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        code: '1000',
        message: 'Lưu câu trả lời thành công',
        data: { count: 2 },
      },
    });
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          record_id: 910,
          patient_id: 'pat-1',
          template_id: 'CAP_TU_KHAI',
          status: 'in_progress',
          answers: [
            {
              question_id: 'CAP_A1_THOI_GIAN',
              answer_text: '4 ngay',
            },
          ],
        },
      },
    });

    const updated = await patientRecordRepository.upsertMedicalRecordAnswers(
      '910',
      {
        answers: [
          {
            question_id: 'CAP_A1_THOI_GIAN',
            answer_text: '4 ngay',
            answer_value: '4 ngay',
          },
          {
            question_id: 'CAP_A2_SO_VOI_THUONG_NGAY',
            question_option_id: '28',
            answer_value: 'moi_xuat_hien',
            answer_text: 'moi_xuat_hien',
          },
        ],
      },
    );

    expect(putSpy).toHaveBeenCalledWith('/api/v1/medical_records/910/answers', {
      answers: [
        { question_id: 'CAP_A1_THOI_GIAN', answer_text: '4 ngay' },
        { question_id: 'CAP_A2_SO_VOI_THUONG_NGAY', question_option_id: 28 },
      ],
    });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/medical-records/910');
    expect(updated.id).toBe('910');
    expect(updated.answers).toEqual([
      expect.objectContaining({
        question_id: 'CAP_A1_THOI_GIAN',
        answer_text: '4 ngay',
      }),
    ]);

    // Refetch failure still returns safe MedicalRecordDetail without crashing
    putSpy.mockResolvedValueOnce({
      data: { code: '1000', data: { count: 1 } },
    });
    getSpy.mockRejectedValueOnce(new Error('network down'));
    const fallbackUpdated =
      await patientRecordRepository.upsertMedicalRecordAnswers('910', {
        answers: [{ question_id: 'CAP_A1_THOI_GIAN', answer_text: '5 ngay' }],
      });
    expect(fallbackUpdated.id).toBe('910');
    expect(fallbackUpdated.answers[0]?.answer_text).toBe('5 ngay');
  });

  it('hydrates instructions and next_visit_plan from GET /api/v1/exams/{exam_id} when list response omits them', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 3,
            patient_id: 'pat-1',
            record_type: 'MAN',
            status: 'in_progress',
            follow_up_date: '2027-01-04',
          },
        },
      })
      .mockResolvedValueOnce({
        data: { code: '1000', data: [] },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              exam_id: 1,
              record_id: 3,
              visit_number: 1,
              exam_date: '2026-12-21',
              follow_up_date: '2027-01-04',
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            exam_id: 1,
            record_id: 3,
            visit_number: 1,
            follow_up_date: '2027-01-04',
            instructions: 'Uống thuốc đều, tránh dị nguyên',
            next_visit_plan: 'Đánh giá lại UAS7 sau 14 ngày',
          },
        },
      });

    const detail = await patientRecordRepository.getMedicalRecordDetail('3');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/exams/1');
    expect(detail.instructions).toBe('Uống thuốc đều, tránh dị nguyên');
    expect(detail.next_visit_plan).toBe('Đánh giá lại UAS7 sau 14 ngày');

    // Network failure on /exams/{exam_id} safely falls back
    getSpy
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 4,
            patient_id: 'pat-1',
            record_type: 'MAN',
            status: 'in_progress',
          },
        },
      })
      .mockResolvedValueOnce({
        data: { code: '1000', data: [] },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [{ exam_id: 9, record_id: 4, follow_up_date: '2027-02-01' }],
        },
      })
      .mockRejectedValueOnce(new Error('timeout'));

    const safeFallback = await patientRecordRepository.getMedicalRecordDetail(
      '4',
    );
    expect(safeFallback.exam_id).toBe('9');
    expect(safeFallback.follow_up_date).toBe('2027-02-01');
    expect(safeFallback.instructions ?? null).toBeNull();
  });

  it('reads stop_instruction_id fallback in getStopInstructionsByPrescription', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          prescription_id: '19',
          instructions: [
            {
              stop_instruction_id: 3,
              medication_to_stop: 'Bilastine 20mg',
              stop_from_date: '2026-12-30',
              duration_off_days: 5,
              purpose: 'Test kich thich',
            },
          ],
        },
      },
    });

    const stopItems =
      await patientRecordRepository.getStopInstructionsByPrescription('19');
    expect(stopItems[0]?.id).toBe('3');
  });

  it('creates MAN record safely without fake local fallback template_id for patient and doctor flows', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const postSpy = jest
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            medical_record_id: 15,
            patient_id: 24,
            record_type: 'MAN',
            template_id: null,
            status: 'pending',
            created_at: '2026-12-22T00:00:00Z',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 16,
            patient_id: 24,
            record_type: 'MAN',
            template_id: null,
            status: 'draft',
          },
        },
      });

    const patientCreated = await patientRecordRepository.createMedicalRecord(
      {
        patient_id: '24',
        template_id: 'tmpl-chronic-b-fallback-v1',
        status: 'pending',
        answers: [
          {
            question_id: 'cb-b1-previous-diagnosis',
            answer_text: 'Mày đay mạn tính',
          },
        ],
      },
      {
        useFormBuilderEndpoint: true,
        templateName: 'Phiếu khai báo mày đay mạn tính (B.1–B.10)',
      },
    );
    expect(postSpy).toHaveBeenNthCalledWith(1, '/api/v1/medical_records', {
      loai_benh_an: 'MAN',
      patient_id: 24,
      answers: [],
    });
    expect(patientCreated.id).toBe('15');
    expect(patientCreated.record_type).toBe('MAN');
    expect(patientCreated.answers).toEqual([
      {
        question_id: 'cb-b1-previous-diagnosis',
        question_option_id: null,
        answer_text: 'Mày đay mạn tính',
        answer_value: null,
      },
    ]);

    const doctorCreated = await patientRecordRepository.createMedicalRecord({
      patient_id: '24',
      template_id: 'tmpl-chronic-b-fallback-v1',
      status: 'pending',
      answers: [
        {
          question_id: 'cb-b1-previous-diagnosis',
          answer_text: 'Mày đay mạn tính',
        },
      ],
    });
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      '/api/v1/patients/24/medical-records',
      {
        loai_benh_an: 'MAN',
        trang_thai: 'pending',
      },
    );
    expect(doctorCreated.id).toBe('16');
    expect(doctorCreated.record_type).toBe('MAN');
  });

  it('hydrates answers from /api/v1/medical_records/{id}/answers, coerces array values, and backfills created_at (Bug 4)', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 82,
            patient_id: 86,
            record_type: 'CAP',
            status: 'pending',
            template_id: 'CAP_TU_KHAI',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              id: 209,
              medical_record_id: 82,
              question_id: 'CAP_A1_THOI_GIAN',
              question_option_id: null,
              answer_text: '2026-12-26',
              answer_value: null,
              created_at: '2026-12-28T14:45:52.610681Z',
            },
            {
              id: 210,
              medical_record_id: 82,
              question_id: 'CAP_A2_TRIEU_CHUNG',
              question_option_id: null,
              answer_text: null,
              answer_value: ['san_phu_lan_rong'],
              created_at: '2026-12-28T14:46:00.000000Z',
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: { code: '1000', data: [] },
      });

    const detail = await patientRecordRepository.getMedicalRecordDetail('82');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/medical_records/82/answers');
    expect(detail.answers).toHaveLength(2);
    expect(detail.answers[0].answer_text).toBe('2026-12-26');
    expect(detail.answers[1].answer_value).toBe('["san_phu_lan_rong"]');
    expect(detail.created_at).toBe('2026-12-28T14:45:52.610681Z');
  });

  it('serializes MAN_TU_KHAI number questions as JSON numeric answer_value only across create and upsert', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const manTemplate = {
      id: 'MAN_TU_KHAI',
      name: 'Bệnh án mày đay mạn tính - bệnh nhân tự khai',
      sections: [
        {
          id: 'sec-man',
          title: 'MAN',
          filled_by: 'patient' as const,
          order: 1,
          is_required: false,
          questions: [
            {
              id: 'MAN_B1_TUYEN_TRUOC',
              question_text: 'Chẩn đoán tuyến trước',
              question_type: 'text' as const,
              allow_image: false,
              is_required: false,
              order: 1,
            },
            {
              id: 'MAN_B2_SO_TUAN',
              question_text: 'Số tuần',
              question_type: 'number' as const,
              allow_image: false,
              is_required: false,
              order: 2,
            },
            {
              id: 'MAN_B4_SO_LAN',
              question_text: 'Số lần phù mạch',
              question_type: 'number' as const,
              allow_image: false,
              is_required: false,
              order: 3,
            },
            {
              id: 'MAN_B2_BIEU_HIEN',
              question_text: 'Biểu hiện',
              question_type: 'radio' as const,
              allow_image: false,
              is_required: true,
              order: 4,
              options: [
                {
                  id: '64',
                  option_value: 'ca_hai',
                  option_label: 'Cả hai',
                  trigger_image_upload: false,
                },
              ],
            },
            {
              id: 'MAN_B4_VI_TRI',
              question_text: 'Vị trí',
              question_type: 'checkbox' as const,
              allow_image: false,
              is_required: false,
              order: 5,
            },
            {
              id: 'MAN_B10_ANH',
              question_text: 'Ảnh',
              question_type: 'image_upload' as const,
              allow_image: true,
              is_required: false,
              order: 6,
            },
            {
              id: 'MAN_LABEL',
              question_text: 'Label',
              question_type: 'label' as const,
              allow_image: false,
              is_required: false,
              order: 7,
            },
          ],
        },
      ],
    };

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          medical_record_id: 99,
          patient_id: 50,
          record_type: 'MAN',
          template_id: 'MAN_TU_KHAI',
          status: 'pending',
          created_at: '2026-12-29T06:00:00Z',
        },
      },
    });

    await patientRecordRepository.createMedicalRecord(
      {
        patient_id: '50',
        template_id: 'MAN_TU_KHAI',
        status: 'pending',
        answers: [
          {
            question_id: 'MAN_B1_TUYEN_TRUOC',
            answer_text: 'Phòng khám tư',
            answer_value: 'Phòng khám tư',
          },
          {
            question_id: 'MAN_B2_SO_TUAN',
            answer_text: '14',
            answer_value: '14',
          },
          {
            question_id: 'MAN_B4_SO_LAN',
            answer_text: '3',
            answer_value: null,
          },
          {
            question_id: 'MAN_B2_BIEU_HIEN',
            answer_text: null,
            answer_value: 'ca_hai',
          },
          {
            question_id: 'MAN_B4_VI_TRI',
            answer_text: null,
            answer_value: '["moi","mi_mat"]',
          },
          {
            question_id: 'MAN_B10_ANH',
            answer_text: 'ignored',
            answer_value: 'ignored',
          },
          {
            question_id: 'MAN_LABEL',
            answer_text: 'ignored',
            answer_value: 'ignored',
          },
        ],
      },
      {
        useFormBuilderEndpoint: true,
        templateName: manTemplate.name,
        template: manTemplate,
      },
    );

    const expectedWire = [
      { question_id: 'MAN_B1_TUYEN_TRUOC', answer_text: 'Phòng khám tư' },
      { question_id: 'MAN_B2_SO_TUAN', answer_value: 14 },
      { question_id: 'MAN_B4_SO_LAN', answer_value: 3 },
      { question_id: 'MAN_B2_BIEU_HIEN', question_option_id: 64 },
      { question_id: 'MAN_B4_VI_TRI', answer_value: ['moi', 'mi_mat'] },
    ];
    expect(postSpy).toHaveBeenCalledWith('/api/v1/medical_records', {
      template_id: 'MAN_TU_KHAI',
      loai_benh_an: 'MAN',
      patient_id: 50,
      answers: expectedWire,
    });

    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: { code: '1000', data: { count: 5 } },
    });
    jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 99,
            patient_id: 50,
            record_type: 'MAN',
            template_id: 'MAN_TU_KHAI',
            status: 'pending',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: [
            {
              id: 1,
              question_id: 'MAN_B4_SO_LAN',
              answer_value: 3,
              answer_text: null,
            },
          ],
        },
      })
      .mockResolvedValueOnce({ data: { code: '1000', data: [] } });

    const refreshed = await patientRecordRepository.upsertMedicalRecordAnswers(
      '99',
      {
        answers: [
          {
            question_id: 'MAN_B1_TUYEN_TRUOC',
            answer_text: 'Phòng khám tư',
            answer_value: 'Phòng khám tư',
          },
          {
            question_id: 'MAN_B2_SO_TUAN',
            answer_text: '14',
            answer_value: '14',
          },
          {
            question_id: 'MAN_B4_SO_LAN',
            answer_text: '3',
            answer_value: '3',
          },
          {
            question_id: 'MAN_B2_BIEU_HIEN',
            answer_text: null,
            answer_value: 'ca_hai',
          },
          {
            question_id: 'MAN_B4_VI_TRI',
            answer_text: null,
            answer_value: '["moi","mi_mat"]',
          },
        ],
      },
      { template: manTemplate },
    );

    expect(putSpy).toHaveBeenCalledWith('/api/v1/medical_records/99/answers', {
      answers: expectedWire,
    });
    expect(refreshed.answers[0]?.answer_value).toBe('3');
  });

  it('Bug 6: serializes JSON array strings in MAN_B6_CHI_TIET and MAN_B8_GHI_RO as answer_text ONLY (with and without template)', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const medJson = JSON.stringify([
      {
        id: 'med-1',
        drugName: 'Loratadin 10mg',
        dosage: '1 viên/ngày',
        duration: '3 tuần',
        adherence: 'irregular',
        response: 'partial',
      },
    ]);
    const famJson = JSON.stringify([
      {
        id: 'fam-1',
        relation: 'Mẹ',
        condition: 'Hen phế quản',
        note: 'Từ nhỏ',
      },
    ]);
    const checkboxJson = JSON.stringify(['hen', 'copd']);

    const manTemplate = {
      id: 'MAN_TU_KHAI',
      name: 'Bệnh án mạn tính',
      sections: [
        {
          id: '22',
          title: 'B.6 Thuốc đã dùng',
          filled_by: 'patient' as const,
          order: 6,
          is_required: false,
          questions: [
            {
              id: 'MAN_B6_CHI_TIET',
              question_text: 'Chi tiết thuốc',
              question_type: 'text' as const,
              allow_image: false,
              is_required: false,
            },
          ],
        },
        {
          id: '24',
          title: 'B.8 Tiền sử gia đình',
          filled_by: 'patient' as const,
          order: 8,
          is_required: false,
          questions: [
            {
              id: 'MAN_B8_GHI_RO',
              question_text: 'Ghi rõ',
              question_type: 'text' as const,
              allow_image: false,
              is_required: false,
            },
          ],
        },
        {
          id: '27',
          title: 'S. Sàng lọc ban đầu (từ app)',
          filled_by: 'patient' as const,
          order: 11,
          is_required: false,
          questions: [
            {
              id: 'MAN_S3_BENH_NEN',
              question_text: 'Bệnh nền',
              question_type: 'checkbox' as const,
              allow_image: false,
              is_required: false,
              options: [
                {
                  id: '269',
                  option_value: 'hen',
                  option_label: 'Hen phế quản',
                  trigger_image_upload: false,
                },
                {
                  id: '270',
                  option_value: 'copd',
                  option_label: 'COPD',
                  trigger_image_upload: false,
                },
              ],
            },
          ],
        },
      ],
    };

    const answersPayload = [
      {
        question_id: 'MAN_B6_CHI_TIET',
        answer_text: medJson,
        answer_value: medJson,
      },
      {
        question_id: 'MAN_B8_GHI_RO',
        answer_text: famJson,
        answer_value: famJson,
      },
      {
        question_id: 'MAN_S3_BENH_NEN',
        answer_text: checkboxJson,
        answer_value: checkboxJson,
      },
    ];

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          record_id: 105,
          patient_id: '334',
          template_id: 'MAN_TU_KHAI',
          status: 'pending',
        },
      },
    });

    await patientRecordRepository.createMedicalRecord(
      {
        template_id: 'MAN_TU_KHAI',
        status: 'pending',
        answers: answersPayload,
      },
      { useFormBuilderEndpoint: true, template: manTemplate },
    );

    expect(postSpy).toHaveBeenCalledWith(
      '/api/v1/medical_records',
      expect.objectContaining({
        answers: [
          { question_id: 'MAN_B6_CHI_TIET', answer_text: medJson },
          { question_id: 'MAN_B8_GHI_RO', answer_text: famJson },
          { question_id: 'MAN_S3_BENH_NEN', answer_value: ['hen', 'copd'] },
        ],
      }),
    );

    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: { code: '1000', data: { count: 3 } },
    });
    jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            record_id: 105,
            patient_id: '334',
            template_id: 'MAN_TU_KHAI',
            status: 'pending',
          },
        },
      })
      .mockResolvedValueOnce({ data: { code: '1000', data: [] } })
      .mockResolvedValueOnce({ data: { code: '1000', data: [] } });

    await patientRecordRepository.upsertMedicalRecordAnswers('105', {
      answers: answersPayload,
    });

    expect(putSpy).toHaveBeenCalledWith('/api/v1/medical_records/105/answers', {
      answers: [
        { question_id: 'MAN_B6_CHI_TIET', answer_text: medJson },
        { question_id: 'MAN_B8_GHI_RO', answer_text: famJson },
        {
          question_id: 'MAN_S3_BENH_NEN',
          answer_text: null,
          answer_value: ['hen', 'copd'],
        },
      ],
    });
  });
});
