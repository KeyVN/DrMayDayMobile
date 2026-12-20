import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  Template,
} from '../../../contracts/template.contract';
import {
  filterVisibleSections,
  getVisibleQuestionIds,
  type DynamicFormRole,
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
): DynamicFormAnswerValue[] {
  const visibleSections = filterVisibleSections(
    template.sections,
    role,
    answersMap,
  );
  const visibleIds = getVisibleQuestionIds(visibleSections, answersMap);

  return answersRecordToArray(answersMap).filter(answer =>
    visibleIds.has(answer.question_id),
  );
}
