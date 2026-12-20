import { ApiError } from '../../../core/api/apiClient';
import type {
  PreVisitReportResponse,
  UpsertPreVisitReportRequest,
} from './preVisitReportRepository';

const INITIAL_REPORTS: Record<string, PreVisitReportResponse> = {
  'exam-101': {
    report_id: 'pvr-101',
    exam_id: 'exam-101',
    record_id: 'mr-001',
    follow_up_date: '2026-12-28',
    medication_adherence: 'regular',
    non_adherence_reasons: [],
    non_adherence_other_reason: null,
    has_side_effects: false,
    side_effects_description: null,
    treatment_response: 'partially_improved',
    question_for_doctor: 'Tôi có thể giảm liều thuốc buổi tối không?',
    locked: false,
    created_at: '2026-12-20T08:00:00.000Z',
    updated_at: '2026-12-20T09:00:00.000Z',
  },
  'exam-102': {
    report_id: 'pvr-102',
    exam_id: 'exam-102',
    record_id: 'mr-002',
    follow_up_date: '2026-11-26',
    medication_adherence: 'occasional_miss',
    non_adherence_reasons: ['forgot'],
    non_adherence_other_reason: null,
    has_side_effects: true,
    side_effects_description: 'Hơi buồn ngủ nhẹ sau khi uống thuốc sáng.',
    treatment_response: 'improved_well',
    question_for_doctor: 'Có cần làm lại xét nghiệm CRP không?',
    locked: true,
    created_at: '2026-11-24T07:30:00.000Z',
    updated_at: '2026-11-25T10:15:00.000Z',
  },
};

let reportStore: Record<string, PreVisitReportResponse> = cloneInitialReports();

function cloneInitialReports(): Record<string, PreVisitReportResponse> {
  return Object.fromEntries(
    Object.entries(INITIAL_REPORTS).map(([key, value]) => [
      key,
      {
        ...value,
        non_adherence_reasons: [...value.non_adherence_reasons],
      },
    ]),
  );
}

export function resetPreVisitReportMockStore(): void {
  reportStore = cloneInitialReports();
}

export function getPreVisitReportMock(examId: string): PreVisitReportResponse {
  if (examId === 'exam-no-followup') {
    throw new ApiError('EXAM_FOLLOW_UP_NOT_SCHEDULED', {
      code: '1005',
      status: 400,
    });
  }

  const existing = reportStore[examId];
  if (!existing) {
    throw new ApiError('PRE_VISIT_REPORT_NOT_FOUND', {
      code: '1004',
      status: 404,
    });
  }

  return {
    ...existing,
    non_adherence_reasons: [...existing.non_adherence_reasons],
  };
}

export function upsertPreVisitReportMock(
  examId: string,
  payload: UpsertPreVisitReportRequest,
): PreVisitReportResponse {
  if (examId === 'exam-no-followup') {
    throw new ApiError('EXAM_FOLLOW_UP_NOT_SCHEDULED', {
      code: '1005',
      status: 400,
    });
  }

  const existing = reportStore[examId];
  if (existing?.locked) {
    throw new ApiError('PRE_VISIT_REPORT_LOCKED', {
      code: '1005',
      status: 409,
    });
  }

  const now = new Date().toISOString();
  const next: PreVisitReportResponse = {
    report_id: existing?.report_id ?? `pvr-${examId}`,
    exam_id: examId,
    record_id: existing?.record_id ?? null,
    follow_up_date: existing?.follow_up_date ?? null,
    medication_adherence: payload.medication_adherence,
    non_adherence_reasons: payload.non_adherence_reasons
      ? [...payload.non_adherence_reasons]
      : [],
    non_adherence_other_reason: payload.non_adherence_other_reason ?? null,
    has_side_effects: payload.has_side_effects,
    side_effects_description: payload.side_effects_description ?? null,
    treatment_response: payload.treatment_response,
    question_for_doctor: payload.question_for_doctor ?? null,
    locked: false,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };

  reportStore[examId] = next;
  return {
    ...next,
    non_adherence_reasons: [...next.non_adherence_reasons],
  };
}
