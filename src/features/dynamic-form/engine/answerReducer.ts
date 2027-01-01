import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  MatrixCardEntry,
  MatrixConditionMode,
  MatrixSizeCategory,
  MedicationAdherence,
  MedicationListEntry,
  MedicationResponse,
  Template,
} from '../../../contracts/template.contract';
import {
  filterVisibleSections,
  getVisibleQuestionIds,
  type DynamicFormRole,
  type FilterVisibleSectionsOptions,
} from './visibilityEngine';

export interface DynamicFormState {
  answers: Record<string, DynamicFormAnswerValue>;
}

export type DynamicFormAction =
  | { type: 'INIT_ANSWERS'; answers?: readonly DynamicFormAnswerValue[] }
  | { type: 'SET_TEXT_ANSWER'; questionId: string; value: string }
  | {
      type: 'SET_RADIO_ANSWER';
      questionId: string;
      optionId: string | null;
      optionValue: string;
    }
  | { type: 'TOGGLE_CHECKBOX_ANSWER'; questionId: string; optionValue: string }
  | {
      type: 'SET_ATTACHMENTS';
      questionId: string;
      attachments: MediaAttachment[];
    }
  | {
      type: 'REMOVE_ATTACHMENT';
      questionId: string;
      attachmentId: string;
    }
  | { type: 'RESET_ANSWERS' };

export function parseCheckboxValues(raw?: string | null): string[] {
  if (!raw || raw.trim().length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map(item => String(item));
    }
  } catch {
    // Fallback if non-JSON string
  }
  return [raw];
}

export function serializeCheckboxValues(values: readonly string[]): string {
  return JSON.stringify(values);
}

const VALID_ADHERENCE: readonly MedicationAdherence[] = [
  'regular',
  'irregular',
  'unknown',
];
const VALID_RESPONSE: readonly MedicationResponse[] = [
  'resolved',
  'partial',
  'none',
];
const VALID_CONDITION_MODE: readonly MatrixConditionMode[] = [
  'without_medication',
  'with_medication',
];
const VALID_SIZE_CATEGORY: readonly MatrixSizeCategory[] = ['<=5mm', '>5mm'];

function parseJsonArray(raw?: string | null): unknown[] | null {
  if (!raw || raw.trim().length === 0) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function parseMedicationListEntries(
  raw?: string | null,
): MedicationListEntry[] {
  const parsed = parseJsonArray(raw);
  if (!parsed) {
    return [];
  }
  return parsed.flatMap((item, index): MedicationListEntry[] => {
    if (!item || typeof item !== 'object') {
      return [];
    }
    const obj = item as Record<string, unknown>;
    const adherence = VALID_ADHERENCE.includes(
      obj.adherence as MedicationAdherence,
    )
      ? (obj.adherence as MedicationAdherence)
      : 'unknown';
    const response = VALID_RESPONSE.includes(obj.response as MedicationResponse)
      ? (obj.response as MedicationResponse)
      : 'none';
    return [
      {
        id: typeof obj.id === 'string' && obj.id ? obj.id : `med-${index + 1}`,
        drugName: typeof obj.drugName === 'string' ? obj.drugName : '',
        dosage: typeof obj.dosage === 'string' ? obj.dosage : '',
        duration: typeof obj.duration === 'string' ? obj.duration : '',
        adherence,
        response,
      },
    ];
  });
}

export function serializeMedicationListEntries(
  entries: readonly MedicationListEntry[],
): string {
  return JSON.stringify(entries);
}

export function parseMatrixCardEntries(raw?: string | null): MatrixCardEntry[] {
  const parsed = parseJsonArray(raw);
  if (!parsed) {
    return [];
  }
  return parsed.flatMap((item, index): MatrixCardEntry[] => {
    if (!item || typeof item !== 'object') {
      return [];
    }
    const obj = item as Record<string, unknown>;
    const conditionMode = VALID_CONDITION_MODE.includes(
      obj.conditionMode as MatrixConditionMode,
    )
      ? (obj.conditionMode as MatrixConditionMode)
      : 'without_medication';
    const sizeCategory = VALID_SIZE_CATEGORY.includes(
      obj.sizeCategory as MatrixSizeCategory,
    )
      ? (obj.sizeCategory as MatrixSizeCategory)
      : '<=5mm';
    return [
      {
        id:
          typeof obj.id === 'string' && obj.id ? obj.id : `matrix-${index + 1}`,
        conditionMode,
        lesionShape: typeof obj.lesionShape === 'string' ? obj.lesionShape : '',
        sizeCategory,
        durationRange:
          typeof obj.durationRange === 'string' ? obj.durationRange : '',
        timeOfDay: Array.isArray(obj.timeOfDay)
          ? obj.timeOfDay.map(v => String(v))
          : [],
      },
    ];
  });
}

export function serializeMatrixCardEntries(
  entries: readonly MatrixCardEntry[],
): string {
  return JSON.stringify(entries);
}

export function answersArrayToRecord(
  answers: readonly DynamicFormAnswerValue[] = [],
): Record<string, DynamicFormAnswerValue> {
  const record: Record<string, DynamicFormAnswerValue> = {};
  for (const item of answers) {
    record[item.question_id] = { ...item };
  }
  return record;
}

export function answersRecordToArray(
  record: Record<string, DynamicFormAnswerValue>,
): DynamicFormAnswerValue[] {
  return Object.values(record);
}

export function createInitialDynamicFormState(
  initialAnswers?: readonly DynamicFormAnswerValue[],
): DynamicFormState {
  return {
    answers: answersArrayToRecord(initialAnswers),
  };
}

/**
 * Pure reducer that preserves child question answers when hidden by branching
 * so they can be restored if the parent answer is re-selected (ADR-0005).
 */
export function answerReducer(
  state: DynamicFormState,
  action: DynamicFormAction,
): DynamicFormState {
  switch (action.type) {
    case 'INIT_ANSWERS':
      return createInitialDynamicFormState(action.answers);

    case 'SET_TEXT_ANSWER': {
      // Keep answer_value in local UI/draft state for compatibility with existing
      // field/wizard/doctor readers; serializeFormBuilderAnswers strips it on the wire.
      const existing = state.answers[action.questionId];
      return {
        ...state,
        answers: {
          ...state.answers,
          [action.questionId]: {
            ...existing,
            question_id: action.questionId,
            answer_text: action.value,
            answer_value: action.value,
          },
        },
      };
    }

    case 'SET_RADIO_ANSWER': {
      // Keep answer_value in local UI/branching state; serializeFormBuilderAnswers
      // strips answer_value and sends integer question_option_id on the wire.
      const existing = state.answers[action.questionId];
      return {
        ...state,
        answers: {
          ...state.answers,
          [action.questionId]: {
            ...existing,
            question_id: action.questionId,
            question_option_id: action.optionId,
            answer_value: action.optionValue,
            answer_text: action.optionValue,
          },
        },
      };
    }

    case 'TOGGLE_CHECKBOX_ANSWER': {
      const existing = state.answers[action.questionId];
      const current = parseCheckboxValues(existing?.answer_value);
      const exists = current.includes(action.optionValue);
      const next = exists
        ? current.filter(val => val !== action.optionValue)
        : [...current, action.optionValue];
      const serialized = next.length > 0 ? serializeCheckboxValues(next) : '';

      return {
        ...state,
        answers: {
          ...state.answers,
          [action.questionId]: {
            ...existing,
            question_id: action.questionId,
            answer_value: serialized,
            answer_text: serialized,
          },
        },
      };
    }

    case 'SET_ATTACHMENTS': {
      const existing = state.answers[action.questionId];
      return {
        ...state,
        answers: {
          ...state.answers,
          [action.questionId]: {
            ...existing,
            question_id: action.questionId,
            attachments: [...action.attachments],
          },
        },
      };
    }

    case 'REMOVE_ATTACHMENT': {
      const existing = state.answers[action.questionId];
      if (!existing?.attachments) {
        return state;
      }
      return {
        ...state,
        answers: {
          ...state.answers,
          [action.questionId]: {
            ...existing,
            attachments: existing.attachments.filter(
              att => att.id !== action.attachmentId,
            ),
          },
        },
      };
    }

    case 'RESET_ANSWERS':
      return { answers: {} };
  }
}

/**
 * Strips answers belonging to hidden questions or sections outside the role's
 * visibility before validation & submission (ADR-0005).
 */
export function stripHiddenAnswers(
  template: Template,
  role: DynamicFormRole,
  answersMap: Record<string, DynamicFormAnswerValue>,
  options?: FilterVisibleSectionsOptions,
): DynamicFormAnswerValue[] {
  const visibleSections = filterVisibleSections(
    template.sections,
    role,
    answersMap,
    options,
  );
  const visibleIds = getVisibleQuestionIds(visibleSections, answersMap);

  return answersRecordToArray(answersMap).filter(answer =>
    visibleIds.has(answer.question_id),
  );
}
