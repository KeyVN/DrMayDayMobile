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
