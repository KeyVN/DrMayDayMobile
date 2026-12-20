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
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          items: [
            {
              id: 501,
              patient_id: 201,
              template_id: 10,
              status: 'pending',
              created_at: '2026-12-01T08:00:00Z',
            },
          ],
          page: '2',
          limit: '10',
          total_records: '25',
          total_pages: '3',
        },
      },
    });

    const pageResult = await patientRecordRepository.getMyMedicalRecords({
      page: 2,
      limit: 10,
    });
    expect(pageResult.page).toBe(2);
    expect(pageResult.limit).toBe(10);
    expect(pageResult.total_records).toBe(25);
    expect(pageResult.total_pages).toBe(3);
  });

  it('calls new team backend endpoints and maps ExamHistoryResponse fields', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get');
    const postSpy = jest.spyOn(apiClient, 'post');
    const putSpy = jest.spyOn(apiClient, 'put');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            record_id: 701,
            record_type: 'chronic',
            exam_id: 801,
            status: 'in_progress',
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
    expect(getSpy).toHaveBeenCalledWith(
      '/api/v1/patients/pat-1/medical-records/history',
      { params: { status: 'in_progress' } },
    );
    expect(history.items[0]).toMatchObject({
      id: '701',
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
      answers: [
        { question_id: 'q-1', answer_text: 'yes', answer_value: 'yes' },
      ],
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
    expect(getPatientRecordErrorMessage(err1005)).toContain('1005');
    expect(getPatientRecordErrorMessage(err1003)).toContain('1003');
    expect(getPatientRecordErrorMessage(err1001)).toContain('1001');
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
});
