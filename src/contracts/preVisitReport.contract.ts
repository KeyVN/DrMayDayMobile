/**
 * Canonical API contract DTOs for Patient Pre-Visit Report (B.9)
 * aligned with OpenAPI `GET/PUT /api/v1/exams/{exam_id}/pre-visit-report`.
 */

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
