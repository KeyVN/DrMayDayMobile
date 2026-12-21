/**
 * Canonical API contract DTOs for Patient Pre-Visit Report (B.9)
 * aligned with OpenAPI `GET/PUT /api/v1/exams/{exam_id}/pre-visit-report`.
 */

export const MEDICATION_ADHERENCE_REGULAR = 'dung_deu';
export const NON_ADHERENCE_REASON_OTHER = 'khac';

export type MedicationAdherenceCode =
  | 'dung_deu'
  | 'dung_khong_deu'
  | 'tu_dung_thuoc';

export type NonAdherenceReasonCode =
  | 'quen_uong'
  | 'tac_dung_phu'
  | 'khong_mua_duoc'
  | 'khac';

export type TreatmentResponseCode =
  | 'het_trieu_chung'
  | 'do_nhieu'
  | 'do_mot_phan'
  | 'khong_do'
  | 'nang_hon';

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
