import { ApiError, apiClient } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { resetPreVisitReportMockStore } from '../../../src/features/medical-record/api/preVisitReportMock';
import {
  getPreVisitReportErrorMessage,
  isPreVisitReportLockedError,
  isPreVisitReportNotFoundError,
  preVisitReportRepository,
} from '../../../src/features/medical-record/api/preVisitReportRepository';

describe('preVisitReportRepository', () => {
  beforeEach(() => {
    resetPreVisitReportMockStore();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns existing editable report in mock mode and updates it via PUT', async () => {
    const initial = await preVisitReportRepository.getPreVisitReport('exam-101');
    expect(initial.report_id).toBe('pvr-101');
    expect(initial.locked).toBe(false);
    expect(initial.medication_adherence).toBe('regular');

    const updated = await preVisitReportRepository.upsertPreVisitReport(
      'exam-101',
      {
        medication_adherence: 'occasional_miss',
        non_adherence_reasons: ['forgot', 'other'],
        non_adherence_other_reason: 'Đi công tác 2 ngày',
        has_side_effects: true,
        side_effects_description: 'Buồn ngủ nhẹ',
        treatment_response: 'improved_well',
        question_for_doctor: 'Có cần tiếp tục uống không?',
      },
    );

    expect(updated.medication_adherence).toBe('occasional_miss');
    expect(updated.non_adherence_reasons).toEqual(['forgot', 'other']);
    expect(updated.non_adherence_other_reason).toBe('Đi công tác 2 ngày');
    expect(updated.has_side_effects).toBe(true);
    expect(updated.side_effects_description).toBe('Buồn ngủ nhẹ');
    expect(updated.treatment_response).toBe('improved_well');
    expect(updated.locked).toBe(false);
  });

  it('throws 1004 when report does not exist yet and creates it on upsert', async () => {
    await expect(
      preVisitReportRepository.getPreVisitReport('exam-new'),
    ).rejects.toMatchObject({
      code: '1004',
      status: 404,
    });

    const notFoundErr = new ApiError('PRE_VISIT_REPORT_NOT_FOUND', {
      code: '1004',
      status: 404,
    });
    expect(isPreVisitReportNotFoundError(notFoundErr)).toBe(true);
    expect(getPreVisitReportErrorMessage(notFoundErr)).toContain(
      'Chưa có báo cáo trước tái khám',
    );

    const created = await preVisitReportRepository.upsertPreVisitReport(
      'exam-new',
      {
        medication_adherence: 'regular',
        has_side_effects: false,
        treatment_response: 'partially_improved',
        question_for_doctor: null,
      },
    );
    expect(created.exam_id).toBe('exam-new');
    expect(created.locked).toBe(false);
  });

  it('handles 1005 locked and follow-up-not-scheduled errors', async () => {
    const locked = await preVisitReportRepository.getPreVisitReport('exam-102');
    expect(locked.locked).toBe(true);

    await expect(
      preVisitReportRepository.upsertPreVisitReport('exam-102', {
        medication_adherence: 'regular',
        has_side_effects: false,
        treatment_response: 'improved_well',
      }),
    ).rejects.toMatchObject({
      code: '1005',
      status: 409,
    });

    await expect(
      preVisitReportRepository.getPreVisitReport('exam-no-followup'),
    ).rejects.toMatchObject({
      code: '1005',
      status: 400,
    });

    const lockedErr = new ApiError('PRE_VISIT_REPORT_LOCKED', {
      code: '1005',
      status: 409,
    });
    const noFollowUpErr = new ApiError('EXAM_FOLLOW_UP_NOT_SCHEDULED', {
      code: '1005',
      status: 400,
    });
    expect(isPreVisitReportLockedError(lockedErr)).toBe(true);
    expect(getPreVisitReportErrorMessage(lockedErr)).toContain('khóa');
    expect(getPreVisitReportErrorMessage(lockedErr)).not.toContain('Mã 1005');
    expect(getPreVisitReportErrorMessage(noFollowUpErr)).toContain(
      'chưa có lịch hẹn tái khám',
    );
    expect(getPreVisitReportErrorMessage(noFollowUpErr)).not.toContain(
      'Mã 1005',
    );
  });

  it('calls live GET/PUT /api/v1/exams/{exam_id}/pre-visit-report and coerces numeric IDs', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        data: {
          report_id: 55,
          exam_id: 99,
          record_id: 12,
          follow_up_date: '2026-12-30',
          medication_adherence: 'regular',
          non_adherence_reasons: null,
          has_side_effects: false,
          treatment_response: 'improved_well',
          locked: false,
        },
      },
    } as never);

    const fetched = await preVisitReportRepository.getPreVisitReport('99');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/exams/99/pre-visit-report');
    expect(fetched.report_id).toBe('55');
    expect(fetched.exam_id).toBe('99');
    expect(fetched.record_id).toBe('12');
    expect(fetched.non_adherence_reasons).toEqual([]);

    const payload = {
      medication_adherence: 'stopped',
      non_adherence_reasons: ['side_effects'],
      non_adherence_other_reason: null,
      has_side_effects: true,
      side_effects_description: 'Nổi mẩn thêm',
      treatment_response: 'worsened',
      question_for_doctor: 'Có đổi thuốc không?',
    };
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        data: {
          report_id: 55,
          exam_id: 99,
          ...payload,
          locked: false,
        },
      },
    } as never);

    const saved = await preVisitReportRepository.upsertPreVisitReport(
      '99',
      payload,
    );
    expect(putSpy).toHaveBeenCalledWith(
      '/api/v1/exams/99/pre-visit-report',
      payload,
    );
    expect(saved.treatment_response).toBe('worsened');
  });
});
