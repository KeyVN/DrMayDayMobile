/**
 * Clinical contracts for Lab Request and Prescription flows
 * aligned with SLIDE 7, GLOSSARY.md, and ADR-0002.
 */

export interface LabRequestItemInput {
  test_name: string;
  description?: string | null;
}

/**
 * Payload for creating a Lab Request (lab01).
 */
export interface LabRequestCreatePayload {
  medical_record_id: string;
  note?: string | null;
  items: LabRequestItemInput[];
}

export interface LabRequestItemResult {
  id: string;
  test_name: string;
  description?: string | null;
  result_id?: string | null;
  result_value?: string | null;
  result_note?: string | null;
  updated_at?: string;
}

/**
 * Lab Request record with nested items and optional results (lab02).
 */
export interface LabRequestRecord {
  id: string;
  medical_record_id: string;
  note?: string | null;
  created_at: string;
  items: LabRequestItemResult[];
}

/**
 * Internal mock/contract for Doctor entering lab results (not in SLIDE 7).
 */
export interface LabResultUpdatePayload {
  lab_request_item_id: string;
  result_value: string;
  result_note?: string | null;
}

export interface PrescriptionItemInput {
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instruction?: string | null;
}

/**
 * Payload for creating a Prescription (rx01).
 */
export interface PrescriptionCreatePayload {
  medical_record_id: string;
  note?: string | null;
  items: PrescriptionItemInput[];
}

export interface PrescriptionItem extends PrescriptionItemInput {
  id: string;
}

/**
 * Prescription record (includes internal mock/contract for GET per ADR-0002).
 */
export interface PrescriptionRecord {
  id: string;
  medical_record_id: string;
  note?: string | null;
  created_at: string;
  items: PrescriptionItem[];
}

export interface MedicineCatalogItem {
  medicine_id: string;
  medicine_name: string;
  active_ingredient?: string | null;
  treatment_group?: string | null;
}

/**
 * OpenAPI 160.191.46.107:8090 DTOs for Lab Results, Prescriptions & Stop Instructions.
 */
export interface LabResultResponse {
  lab_result_id: string;
  record_id?: string | null;
  exam_id: string;
  loai?: string | null;
  wbc?: number | null;
  crp?: number | null;
  total_ige?: number | null;
  other_tests?: string | null;
  other_lab_notes?: string | null;
  performed_at?: string | null;
  updated_at?: string | null;
  lymphocytes?: number | null;
  neutrophils?: number | null;
  platelets?: number | null;
  acute_tryptase?: number | null;
  baseline_tryptase?: number | null;
  nlr?: number | null;
  plr?: number | null;
  autologous_serum_skin_test_result?: string | null;
  anti_tpo_ige_result?: string | null;
  basophil_activation_test_result?: string | null;
  anti_il24_ige_result?: string | null;
  ana_hep2_result?: string | null;
  asst_wheal_diameter_mm?: number | null;
  eosinophils?: number | null;
  basophils?: number | null;
  anti_tpo?: number | null;
  tsh?: number | null;
  ft4?: number | null;
  ft3?: number | null;
  esr_2h?: number | null;
  esr_1h?: number | null;
  thyroid_ultrasound?: string | null;
}

export interface UpsertLabResultsRequest {
  record_id: string | number;
  exam_id: string | number;
  wbc?: number | null;
  crp?: number | null;
  total_ige?: number | null;
  other_tests?: string | null;
  other_lab_notes?: string | null;
  performed_at?: string | null;
  lymphocytes?: number | null;
  neutrophils?: number | null;
  platelets?: number | null;
  acute_tryptase?: number | null;
  baseline_tryptase?: number | null;
  autologous_serum_skin_test_result?: string | null;
  anti_tpo_ige_result?: string | null;
  basophil_activation_test_result?: string | null;
  anti_il24_ige_result?: string | null;
  ana_hep2_result?: string | null;
  asst_wheal_diameter_mm?: number | null;
  eosinophils?: number | null;
  basophils?: number | null;
  anti_tpo?: number | null;
  tsh?: number | null;
  ft4?: number | null;
  ft3?: number | null;
  esr_2h?: number | null;
  esr_1h?: number | null;
  thyroid_ultrasound?: string | null;
}

export interface PrescriptionQueryParams {
  record_id?: string | number;
  prescription_status?: string;
  prescribed_from?: string;
  prescribed_to?: string;
  page?: number;
  page_size?: number;
}

export interface PrescriptionResponseItem {
  id?: string;
  item_id?: string;
  medicine_id?: string | null;
  medicine_name?: string | null;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instruction?: string | null;
}

export interface PrescriptionResponse {
  prescription_id: string;
  record_id: string;
  prescribed_date?: string | null;
  prescription_status?: string | null;
  treatment_notes?: string | null;
  stop_medication_next_time?: boolean;
  medications_to_stop_before_follow_up?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  items: PrescriptionResponseItem[];
}

export interface CreatePrescriptionRequest {
  record_id: string | number;
  prescribed_date?: string | null;
  prescription_status?: string | null;
  treatment_notes?: string | null;
  stop_medication_next_time?: boolean;
  medications_to_stop_before_follow_up?: string | null;
  items: Array<PrescriptionResponseItem | PrescriptionItemInput>;
}

export type UpdatePrescriptionRequest = Partial<
  Omit<CreatePrescriptionRequest, 'record_id'>
>;

export interface StopMedicationResponse {
  prescription_id: string;
  stop_medication_next_time: boolean;
  instructions: Array<Record<string, unknown>>;
}

export interface UpsertStopMedicationRequest {
  prescription_id: string | number;
  instructions: Array<Record<string, unknown>>;
}

export const MEDICINE_TREATMENT_GROUP_LABELS: Record<string, string> = {
  'Khang histamine H1 TH2': 'Kháng histamine H1 TH2',
  'Sinh hoc/dich': 'Sinh học/đích',
  'Uc che mien dich': 'Ức chế miễn dịch',
  'Corticosteroid toan than': 'Corticosteroid toàn thân',
  Khac: 'Khác',
};

/**
 * Map backend unaccented treatment group values to accented Vietnamese labels.
 */
export function formatMedicineTreatmentGroup(
  group?: string | null,
): string | null {
  const trimmed = group?.trim();
  if (!trimmed) {
    return null;
  }
  return MEDICINE_TREATMENT_GROUP_LABELS[trimmed] ?? trimmed;
}
