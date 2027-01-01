import type {
  DynamicFormAnswerValue,
  Template,
  TemplateOption,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';
import {
  parseCheckboxValues,
  parseMatrixCardEntries,
  parseMedicationListEntries,
} from './answerReducer';
import {
  buildQuestionsMap,
  extractAnswerValues,
  filterVisibleSections,
  getVisibleQuestionsForSection,
  isSectionReadOnlyForRole,
  type DynamicFormRole,
  type FilterVisibleSectionsOptions,
} from './visibilityEngine';

export interface QuestionValidationResult {
  valid: boolean;
  message?: string;
  code?: string;
}

export interface FormValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  errorCodes: Record<string, string>;
  firstInvalidSectionIndex: number | null;
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(raw: string): boolean {
  const trimmed = raw.trim();
  if (!ISO_DATE_REGEX.test(trimmed)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidFiniteNumber(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return false;
  }
  return Number.isFinite(Number(trimmed));
}

/**
 * Returns the selected option(s) that have `trigger_image_upload === true`.
 */
export function getTriggeredImageOptions(
  question: TemplateQuestion,
  answer?: DynamicFormAnswerValue,
): TemplateOption[] {
  if (!question.options || question.options.length === 0) {
    return [];
  }
  const selectedValues = extractAnswerValues(answer);
  if (selectedValues.length === 0) {
    return [];
  }
  return question.options.filter(
    opt =>
      opt.trigger_image_upload && selectedValues.includes(opt.option_value),
  );
}

export function validateQuestion(
  question: TemplateQuestion,
  answer?: DynamicFormAnswerValue,
): QuestionValidationResult {
  const attachments = answer?.attachments ?? [];

  if (
    question.max_images !== undefined &&
    question.max_images !== null &&
    attachments.length > question.max_images
  ) {
    return {
      valid: false,
      code: '1008',
      message: `Vượt quá số lượng ảnh tối đa (${question.max_images}) cho câu hỏi này.`,
    };
  }

  const triggeredOptions = getTriggeredImageOptions(question, answer);
  if (triggeredOptions.length > 0 && attachments.length === 0) {
    return {
      valid: false,
      code: '1002',
      message: 'Vui lòng tải lên ít nhất 1 ảnh minh chứng cho lựa chọn này.',
    };
  }

  const rawText = (answer?.answer_text ?? answer?.answer_value ?? '').trim();

  if (question.question_type === 'image_upload') {
    if (question.is_required && attachments.length === 0) {
      return {
        valid: false,
        code: '1002',
        message: 'Vui lòng tải lên ít nhất 1 hình ảnh.',
      };
    }
    return { valid: true };
  }

  if (question.question_type === 'checkbox') {
    const selected = parseCheckboxValues(answer?.answer_value);
    if (question.is_required && selected.length === 0) {
      return {
        valid: false,
        code: '1002',
        message: 'Vui lòng chọn ít nhất một đáp án.',
      };
    }
    return { valid: true };
  }

  if (question.question_type === 'radio') {
    if (question.is_required && rawText.length === 0) {
      return {
        valid: false,
        code: '1002',
        message: 'Vui lòng chọn một đáp án.',
      };
    }
    return { valid: true };
  }

  if (
    question.question_type === 'medication_list' ||
    question.question_type === 'repeatable_list'
  ) {
    if (!question.is_required) {
      return { valid: true };
    }
    const entries = parseMedicationListEntries(
      answer?.answer_value ?? answer?.answer_text,
    );
    const hasDrugName = entries.some(entry => entry.drugName.trim().length > 0);
    if (hasDrugName || attachments.length > 0) {
      return { valid: true };
    }
    return {
      valid: false,
      code: '1002',
      message: 'Vui lòng nhập ít nhất 1 thuốc hoặc chụp ảnh vỏ thuốc.',
    };
  }

  if (question.question_type === 'matrix_cards') {
    if (!question.is_required) {
      return { valid: true };
    }
    const entries = parseMatrixCardEntries(
      answer?.answer_value ?? answer?.answer_text,
    );
    const hasCardData = entries.some(
      entry =>
        entry.lesionShape.trim().length > 0 ||
        entry.durationRange.trim().length > 0 ||
        entry.timeOfDay.length > 0,
    );
    if (hasCardData) {
      return { valid: true };
    }
    return {
      valid: false,
      code: '1002',
      message: 'Vui lòng khai báo ít nhất 1 dạng tổn thương.',
    };
  }

  if (rawText.length === 0) {
    if (question.is_required) {
      return {
        valid: false,
        code: '1002',
        message: 'Thông tin này là bắt buộc.',
      };
    }
    return { valid: true };
  }

  if (question.question_type === 'number' && !isValidFiniteNumber(rawText)) {
    return {
      valid: false,
      code: '1004',
      message: 'Vui lòng nhập giá trị số hợp lệ.',
    };
  }

  if (question.question_type === 'date' && !isValidIsoDate(rawText)) {
    return {
      valid: false,
      code: '1004',
      message: 'Vui lòng nhập ngày hợp lệ theo định dạng YYYY-MM-DD.',
    };
  }

  return { valid: true };
}

export function validateSection(
  section: TemplateSection,
  questionsById: ReadonlyMap<string, TemplateQuestion>,
  answersMap: Record<string, DynamicFormAnswerValue>,
  role: DynamicFormRole,
  formReadOnly = false,
  allowEditPatientSections = false,
): {
  isValid: boolean;
  errors: Record<string, string>;
  errorCodes: Record<string, string>;
} {
  if (
    isSectionReadOnlyForRole(
      section,
      role,
      formReadOnly,
      allowEditPatientSections,
    )
  ) {
    return { isValid: true, errors: {}, errorCodes: {} };
  }

  const errors: Record<string, string> = {};
  const errorCodes: Record<string, string> = {};
  const visibleQuestions = getVisibleQuestionsForSection(
    section,
    questionsById,
    answersMap,
  );

  for (const question of visibleQuestions) {
    const result = validateQuestion(question, answersMap[question.id]);
    if (!result.valid && result.message) {
      errors[question.id] = result.message;
      if (result.code) {
        errorCodes[question.id] = result.code;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    errorCodes,
  };
}

export function validateForm(
  template: Template,
  answersMap: Record<string, DynamicFormAnswerValue>,
  role: DynamicFormRole,
  formReadOnly = false,
  allowEditPatientSections = false,
  options?: FilterVisibleSectionsOptions,
): FormValidationResult {
  const sections = filterVisibleSections(
    template.sections,
    role,
    answersMap,
    options,
  );
  const questionsById = buildQuestionsMap(sections);
  const errors: Record<string, string> = {};
  const errorCodes: Record<string, string> = {};
  let firstInvalidSectionIndex: number | null = null;

  sections.forEach((section, index) => {
    const sectionResult = validateSection(
      section,
      questionsById,
      answersMap,
      role,
      formReadOnly,
      allowEditPatientSections,
    );
    if (!sectionResult.isValid) {
      if (firstInvalidSectionIndex === null) {
        firstInvalidSectionIndex = index;
      }
      Object.assign(errors, sectionResult.errors);
      Object.assign(errorCodes, sectionResult.errorCodes);
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    errorCodes,
    firstInvalidSectionIndex,
  };
}
