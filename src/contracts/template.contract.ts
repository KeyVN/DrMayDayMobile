/**
 * 4-tier Dynamic Form Template contracts:
 * Template -> Section -> Question -> Option (SLIDE 11 & ADR-0005).
 */

import type { ReactNode } from 'react';
import type { MediaAttachment } from './media.contract';

export type SectionFilledBy = 'patient' | 'doctor' | 'patdoc';

export type QuestionType =
  | 'text'
  | 'number'
  | 'date'
  | 'radio'
  | 'checkbox'
  | 'image_upload';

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
}
