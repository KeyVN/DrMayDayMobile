/**
 * Medical Record, Classify Question & Doctor-Patient contracts
 * aligned with SLIDE 5 (`medrec01`-`medrec13`, `docpat01`-`docpat02`) and GLOSSARY.md.
 */

import type { MediaAttachment } from './media.contract';
import type { SlideGender } from './profile.contract';
import type { Template } from './template.contract';

export const MEDICAL_RECORD_STATUSES = [
  'draft',
  'pending',
  'in_progress',
  'completed',
  'cancelled',
] as const;

export type MedicalRecordStatus = (typeof MEDICAL_RECORD_STATUSES)[number];

export interface RecordAnswerInput {
  question_id: string;
  question_option_id?: string | null;
  answer_text?: string | null;
  answer_value?: string | null;
}

export interface MedicalRecordAnswer extends RecordAnswerInput {
  id?: string;
  attachments?: MediaAttachment[];
  updated_at?: string;
}

/**
 * Payload for `medrec03` (Create Medical Record).
 */
export interface MedicalRecordCreatePayload {
  template_id: string;
  status?: MedicalRecordStatus;
  answers: RecordAnswerInput[];
  patient_id?: string;
}

/**
 * Summary card model for `medrec06` / `medrec04` / `medrec13`.
 */
export interface MedicalRecordSummary {
  id: string;
  patient_id: string;
  patient_name?: string | null;
  template_id: string;
  template_name?: string | null;
  assigned_doctor_id?: string | null;
  assigned_doctor_name?: string | null;
  status: MedicalRecordStatus;
  instructions?: string | null;
  created_at: string;
  updated_at?: string | null;
  completed_at?: string | null;
}

/**
 * Full Medical Record detail for `medrec05` / `medrec08`.
 */
export interface MedicalRecordDetail extends MedicalRecordSummary {
  template?: Template;
  answers: MedicalRecordAnswer[];
}

/**
 * Query parameters for `medrec04` / `medrec13`.
 */
export interface MedicalRecordListParams {
  status?: MedicalRecordStatus;
  patient_id?: string;
  assigned_doctor_id?: string;
  page?: number;
  limit?: number;
}

/**
 * Payload for `medrec10` (Upsert answers on an active Medical Record).
 */
export interface MedicalRecordUpsertAnswersPayload {
  answers: RecordAnswerInput[];
}

/**
 * Payload for `medrec11` (Close or cancel Medical Record by assigned Doctor).
 */
export interface MedicalRecordClosePayload {
  status: 'completed' | 'cancelled';
  instructions?: string | null;
}

export interface ClassifyQuestionOption {
  id: string;
  option_value: string;
  option_label: string;
  template_id?: string | null;
}

/**
 * Classification question used before creating a Medical Record (`medrec01`/`medrec02`).
 */
export interface ClassifyQuestion {
  id: string;
  question_text: string;
  order?: number;
  template_id?: string | null;
  options?: ClassifyQuestionOption[];
}

/**
 * Patient summary returned by Doctor Patient search (`docpat01`).
 */
export interface DoctorPatientSummary {
  id: string;
  full_name: string;
  phone?: string | null;
  email?: string | null;
  gender?: SlideGender | null;
  year_of_birth?: number | null;
  health_insurance_number?: string | null;
  address?: string | null;
  created_at?: string;
}

/**
 * Search & filter parameters for `docpat01`.
 * Note: When `min_year` and `max_year` are equal (or one is 0/omitted),
 * search matches that exact birth year.
 */
export interface DoctorPatientSearchParams {
  keyword?: string;
  page?: number;
  limit?: number;
  gender?: SlideGender;
  min_year?: number;
  max_year?: number;
}

/**
 * Payload for Doctor creating a new Patient (`docpat02`).
 */
export interface DoctorPatientCreatePayload {
  full_name: string;
  phone: string;
  email?: string | null;
  gender: SlideGender;
  year_of_birth: number;
  career?: string | null;
  ethnic?: string | null;
  hamlet_address?: string | null;
  commune_address?: string | null;
  city_address?: string | null;
  work_place?: string | null;
  health_insurance_number?: string | null;
  health_insurance_validate?: string | null;
  next_of_kin_name?: string | null;
  next_of_kin_phone?: string | null;
}
