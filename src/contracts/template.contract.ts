/**
 * 4-tier Dynamic Form Template contracts:
 * Template -> Section -> Question -> Option (SLIDE 11 & ADR-0005).
 */

import type { ReactNode } from 'react';
import type { MediaAttachment } from './media.contract';

export type SectionFilledBy = 'patient' | 'doctor' | 'patdoc';

export type SectionLayoutVariant = 'standard' | 'organ_3tier';

export type OrganSystemKey =
  | 'skin'
  | 'respiratory'
  | 'cardiovascular'
  | 'gastrointestinal';

export type OrganTierKey =
  | 'current_symptoms'
  | 'related_history'
  | 'compared_to_baseline';

export type QuestionType =
  | 'label'
  | 'text'
  | 'number'
  | 'date'
  | 'radio'
  | 'checkbox'
  | 'image_upload'
  | 'medication_list'
  | 'repeatable_list'
  | 'matrix_cards';

export type MedicationAdherence = 'regular' | 'irregular' | 'unknown';
export type MedicationResponse = 'resolved' | 'partial' | 'none';

export interface MedicationListEntry {
  id: string;
  drugName: string;
  dosage: string;
  duration: string;
  adherence: MedicationAdherence;
  response: MedicationResponse;
}

export type MatrixConditionMode = 'without_medication' | 'with_medication';
export type MatrixSizeCategory = '<=5mm' | '>5mm';

export interface MatrixCardEntry {
  id: string;
  conditionMode: MatrixConditionMode;
  lesionShape: string;
  sizeCategory: MatrixSizeCategory;
  durationRange: string;
  timeOfDay: string[];
}

export interface ConditionRule {
  question_id?: string;
  operator?: 'eq' | 'neq' | 'in' | 'contains';
  value?: string | string[];
}

export interface TemplateOption {
  id: string;
  option_value: string;
  option_label: string;
  trigger_image_upload: boolean;
  order?: number;
}

export interface TemplateQuestion {
  id: string;
  section_id?: string;
  question_text: string;
  question_type: QuestionType;
  allow_image: boolean;
  is_required: boolean;
  order?: number;
  placeholder?: string | null;
  help_text?: string | null;
  parent_question_id?: string | null;
  show_if_answer?: string | string[] | null;
  condition_rules?: ConditionRule[] | Record<string, unknown> | null;
  max_images?: number | null;
  organ_tier?: OrganTierKey;
  red_alert_values?: string[];
  options?: TemplateOption[];
}

export interface TemplateSection {
  id: string;
  template_id?: string;
  title: string;
  description?: string | null;
  filled_by: SectionFilledBy;
  order: number;
  is_required: boolean;
  layout_variant?: SectionLayoutVariant;
  organ_system?: OrganSystemKey;
  condition_rules?: ConditionRule[] | Record<string, unknown> | null;
  questions: TemplateQuestion[];
}

export interface Template {
  id: string;
  name: string;
  description?: string | null;
  version?: string | number;
  is_active?: boolean;
  sections: TemplateSection[];
}

export interface DynamicFormAnswerValue {
  question_id: string;
  question_option_id?: string | null;
  answer_text?: string | null;
  answer_value?: string | null;
  attachments?: MediaAttachment[];
}

export interface DynamicFormWizardProps {
  template: Template;
  role: 'patient' | 'doctor';
  medicalRecordId?: string;
  initialAnswers?: DynamicFormAnswerValue[];
  readOnly?: boolean;
  allowEditPatientSections?: boolean;
  isSubmitting?: boolean;
  submitLabel?: string;
  headerContent?: ReactNode;
  disableInnerScroll?: boolean;
  onSubmit: (answers: DynamicFormAnswerValue[]) => void | Promise<void>;
  onDraftChange?: (answers: DynamicFormAnswerValue[]) => void;
  onRedAlertTrigger?: (reason: string) => void;
}

/**
 * Query parameters for `GET /api/v1/templates/all`.
 */
export interface TemplateListParams {
  is_active?: boolean;
  page?: number;
  limit?: number;
}

/**
 * Summary item returned inside `PageResponseTemplateResponse` (`GET /api/v1/templates/all`).
 */
export interface TemplateResponse {
  id: string;
  name: string;
  description?: string | null;
  version?: string | number;
  is_active?: boolean;
  sections?: TemplateSection[];
}

export type TemplateTreeResponse = Template;

export interface PageResponseTemplateResponse {
  items: TemplateResponse[];
  page: number;
  limit: number;
  total_records?: number;
  total_items?: number;
  total_pages?: number;
}

/**
 * Payload for `POST /api/v1/medical_records` (Form Builder, underscore path).
 */
export interface CreateFormRecordRequest {
  template_id: string;
  loai_benh_an: string;
  patient_id?: string | number;
  answers?: DynamicFormAnswerValue[];
}

/**
 * Response from `POST /api/v1/medical_records` (Form Builder, underscore path).
 */
export interface FormRecordResponse {
  medical_record_id: string;
  patient_id?: string | null;
  record_type: string;
  template_id: string;
  assigned_doctor_id?: string | null;
  created_by?: string | null;
  status: string;
  instructions?: string | null;
  created_at?: string | null;
}

/**
 * Payload for `PUT /api/v1/medical_records/{id}/answers` (Form Builder, underscore path).
 */
export interface UpsertAnswersRequest {
  answers: DynamicFormAnswerValue[];
}

/**
 * Item returned by `GET/PUT /api/v1/medical_records/{id}/answers`.
 */
export interface AnswerResponse {
  id: string;
  medical_record_id?: string | null;
  question_id: string;
  question_option_id?: string | null;
  answer_text?: string | null;
  answer_value?: string | null;
  answered_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  attachments?: MediaAttachment[];
}
