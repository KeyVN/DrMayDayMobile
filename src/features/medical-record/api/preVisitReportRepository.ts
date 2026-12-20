import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  getPreVisitReportMock,
  upsertPreVisitReportMock,
} from './preVisitReportMock';

export interface PreVisitReportResponse {
  report_id: string;
  exam_id: string;
  record_id?: string | null;
  follow_up_date?: string | null;
  medication_adherence: string;
  non_adherence_reasons: string[];
  non_adherence_other_reason?: string | null;
  has_side_effects: boolean;
  side_effects_description?: string | null;
  treatment_response: string;
  question_for_doctor?: string | null;
  locked: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface UpsertPreVisitReportRequest {
  medication_adherence: string;
  non_adherence_reasons?: string[];
  non_adherence_other_reason?: string | null;
  has_side_effects: boolean;
  side_effects_description?: string | null;
  treatment_response: string;
  question_for_doctor?: string | null;
}

export const MEDICATION_ADHERENCE_OPTIONS = [
  { value: 'regular', label: 'Dùng đều đặn' },
  { value: 'occasional_miss', label: 'Đôi khi quên liều' },
  { value: 'stopped', label: 'Đã ngừng thuốc' },
] as const;

export const NON_ADHERENCE_REASON_OPTIONS = [
  { value: 'forgot', label: 'Quên uống thuốc' },
  { value: 'side_effects', label: 'Gặp tác dụng phụ' },
  { value: 'felt_better', label: 'Thấy đỡ triệu chứng' },
  { value: 'cost_or_access', label: 'Khó mua / hết thuốc' },
  { value: 'other', label: 'Lý do khác' },
] as const;

export const TREATMENT_RESPONSE_OPTIONS = [
  { value: 'improved_well', label: 'Cải thiện rõ rệt' },
  { value: 'partially_improved', label: 'Cải thiện một phần' },
  { value: 'unchanged', label: 'Không thay đổi' },
  { value: 'worsened', label: 'Nặng hơn' },
] as const;

const idSchema = z.union([z.string(), z.number()]).transform(String);

const optionalNullableId = z
  .union([idSchema, z.null()])
  .optional()
  .transform(value => (value === undefined ? null : value));

const optionalNullableString = z
  .string()
  .nullable()
  .optional()
  .transform(value => (value === undefined ? null : value));

export const preVisitReportResponseSchema: z.ZodType<PreVisitReportResponse> =
  z.object({
    report_id: idSchema,
    exam_id: idSchema,
    record_id: optionalNullableId,
    follow_up_date: optionalNullableString,
    medication_adherence: z.string(),
    non_adherence_reasons: z
      .array(z.string())
      .nullable()
      .optional()
      .transform(value => value ?? []),
    non_adherence_other_reason: optionalNullableString,
    has_side_effects: z.boolean().default(false),
    side_effects_description: optionalNullableString,
    treatment_response: z.string(),
    question_for_doctor: optionalNullableString,
    locked: z.boolean().default(false),
    created_at: optionalNullableString,
    updated_at: optionalNullableString,
  });

export function isPreVisitReportNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.code === '1004';
}

export function isPreVisitReportLockedError(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.code !== '1005') {
    return false;
  }
  const normalized = error.message.toUpperCase();
  return normalized.includes('LOCKED') || error.status === 409;
}

export function getPreVisitReportErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return error instanceof Error
      ? error.message
      : 'Không thể xử lý báo cáo trước tái khám.';
  }

  if (error.code === '1004') {
    return 'Chưa có báo cáo trước tái khám cho lần khám này.';
  }

  if (error.code === '1005') {
    const normalized = error.message.toUpperCase();
    if (normalized.includes('FOLLOW_UP') || error.status === 400) {
      return 'Lần khám này chưa có lịch hẹn tái khám nên chưa thể gửi báo cáo trước tái khám (Mã 1005).';
    }
    return 'Báo cáo trước tái khám đã bị khóa vì bác sĩ đã mở phiên tái khám (Mã 1005).';
  }

  return error.message || 'Không thể xử lý báo cáo trước tái khám.';
}

function assertOnlineForPreVisitReportWrite(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể gửi báo cáo trước tái khám khi mất kết nối mạng.',
      { code: 'NETWORK_ERROR' },
    );
  }
}

export const preVisitReportRepository = {
  /**
   * `GET /api/v1/exams/{exam_id}/pre-visit-report`
   * Throws ApiError `1004` when no report has been created yet, or `1005` when ineligible.
   */
  async getPreVisitReport(examId: string): Promise<PreVisitReportResponse> {
    if (isMockEnabled('medicalRecord')) {
      return preVisitReportResponseSchema.parse(getPreVisitReportMock(examId));
    }

    const response = await apiClient.get<
      SlideApiEnvelope<PreVisitReportResponse>
    >(`/api/v1/exams/${encodeURIComponent(examId)}/pre-visit-report`);
    return preVisitReportResponseSchema.parse(response.data.data);
  },

  /**
   * `PUT /api/v1/exams/{exam_id}/pre-visit-report`
   * Creates or updates the patient's pre-visit report (B.9).
   */
  async upsertPreVisitReport(
    examId: string,
    payload: UpsertPreVisitReportRequest,
  ): Promise<PreVisitReportResponse> {
    assertOnlineForPreVisitReportWrite();

    if (isMockEnabled('medicalRecord')) {
      return preVisitReportResponseSchema.parse(
        upsertPreVisitReportMock(examId, payload),
      );
    }

    const response = await apiClient.put<
      SlideApiEnvelope<PreVisitReportResponse>
    >(`/api/v1/exams/${encodeURIComponent(examId)}/pre-visit-report`, payload);
    return preVisitReportResponseSchema.parse(response.data.data);
  },
};
