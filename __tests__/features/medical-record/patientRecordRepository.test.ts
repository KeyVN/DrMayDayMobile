import { onlineManager } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { resetDynamicFormMocks } from '../../../src/features/dynamic-form/api/templateMock';
import { resetPatientRecordMockStore } from '../../../src/features/medical-record/api/patientRecordMock';
import {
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

  it('upserts answers (medrec10) when active and rejects with 1010 when completed', async () => {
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
    ).rejects.toMatchObject({ code: '1010' });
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
});
