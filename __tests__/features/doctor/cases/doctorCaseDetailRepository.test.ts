import { apiClient } from '../../../../src/core/api/apiClient';
import * as mockConfig from '../../../../src/core/config/mockConfig';
import {
  closeDoctorCase,
  getDoctorCaseDetail,
  upsertDoctorCaseAnswers,
} from '../../../../src/features/doctor/api/doctorCaseDetailRepository';

describe('doctorCaseDetailRepository', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('preserves answers[].attachments and coerces nullable media fields via Zod on getDoctorCaseDetail', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          id: 9001,
          patient_id: 101,
          patient_name: 'Nguyễn Văn An',
          template_id: 12,
          template_name: 'Phiếu khám Mề đay',
          assigned_doctor_id: 77,
          assigned_doctor_name: 'BS. Trần Minh Khoa',
          status: 'in_progress',
          instructions: null,
          created_at: '2026-12-01T08:00:00Z',
          updated_at: null,
          completed_at: null,
          template: {
            id: 12,
            name: 'Phiếu khám Mề đay',
            version: null,
            is_active: '1',
            sections: [
              {
                id: 501,
                title: 'Triệu chứng',
                filled_by: 'patient',
                order: null,
                is_required: '1',
                questions: [],
              },
            ],
          },
          answers: [
            {
              id: 301,
              question_id: 401,
              question_option_id: null,
              answer_text: 'Có sẩn phù',
              answer_value: 'yes',
              attachments: [
                {
                  id: 801,
                  file_url: 'https://cdn.example.com/lesion-1.jpg',
                  media_type: null,
                  category: null,
                  description: null,
                  size_bytes: null,
                  mime_type: null,
                  created_at: null,
                },
                {
                  id: '802',
                  file_url: 'https://cdn.example.com/lesion-2.jpg',
                  media_type: 'image',
                  category: 'answer',
                  description: 'Ảnh vùng tay',
                  size_bytes: '20480',
                  mime_type: 'image/jpeg',
                  created_at: '2026-12-01T08:05:00Z',
                },
              ],
            },
          ],
        },
      },
    });

    const detail = await getDoctorCaseDetail('9001');

    expect(detail.id).toBe('9001');
    expect(detail.template?.version).toBeUndefined();
    expect(detail.template?.sections[0].order).toBe(0);
    expect(detail.answers).toHaveLength(1);
    expect(detail.answers[0].attachments).toEqual([
      {
        id: '801',
        file_url: 'https://cdn.example.com/lesion-1.jpg',
        media_type: undefined,
        category: undefined,
        description: null,
        size_bytes: undefined,
        mime_type: undefined,
        created_at: undefined,
      },
      {
        id: '802',
        file_url: 'https://cdn.example.com/lesion-2.jpg',
        media_type: 'image',
        category: 'answer',
        description: 'Ảnh vùng tay',
        size_bytes: 20480,
        mime_type: 'image/jpeg',
        created_at: '2026-12-01T08:05:00Z',
      },
    ]);
  });

  it('uses /api/v1/medical_records/{id}/answers (underscore) when upserting answers in live mode', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          id: 9001,
          patient_id: 101,
          template_id: 12,
          status: 'in_progress',
          created_at: '2026-12-01T08:00:00Z',
          template: {
            id: 12,
            name: 'Phiếu khám Mề đay',
            is_active: true,
            sections: [],
          },
          answers: [],
        },
      },
    });

    await upsertDoctorCaseAnswers('9001', {
      answers: [{ question_id: 'q1', answer_text: 'Có' }],
    });
    expect(putSpy).toHaveBeenCalledWith(
      '/api/v1/medical_records/9001/answers',
      { answers: [{ question_id: 'q1', answer_text: 'Có' }] },
    );

    putSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          id: 9001,
          patient_id: 101,
          template_id: 12,
          status: 'completed',
          created_at: '2026-12-01T08:00:00Z',
          template: {
            id: 12,
            name: 'Phiếu khám Mề đay',
            is_active: true,
            sections: [],
          },
          answers: [],
        },
      },
    });
    const closed = await closeDoctorCase('9001', {
      status: 'completed',
      instructions: 'Tái khám 2 tuần',
    });
    expect(putSpy).toHaveBeenLastCalledWith('/api/v1/medical-records/9001', {
      instructions: 'Tái khám 2 tuần',
      status: 'completed',
    });
    expect(closed.status).toBe('completed');
  });
});
