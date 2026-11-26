import type { Template } from '../../../src/contracts/template.contract';
import {
  answerReducer,
  createInitialDynamicFormState,
  parseCheckboxValues,
  stripHiddenAnswers,
} from '../../../src/features/dynamic-form/engine/answerReducer';

const branchingTemplate: Template = {
  id: 'tmpl-branch',
  name: 'Branching',
  sections: [
    {
      id: 'sec-1',
      title: 'Patient',
      filled_by: 'patient',
      order: 1,
      is_required: true,
      questions: [
        {
          id: 'q-a',
          question_text: 'A',
          question_type: 'radio',
          allow_image: false,
          is_required: true,
        },
        {
          id: 'q-b',
          question_text: 'B',
          question_type: 'radio',
          allow_image: false,
          is_required: true,
          parent_question_id: 'q-a',
          show_if_answer: 'yes',
        },
        {
          id: 'q-c',
          question_text: 'C',
          question_type: 'text',
          allow_image: false,
          is_required: false,
          parent_question_id: 'q-b',
          show_if_answer: 'severe',
        },
      ],
    },
    {
      id: 'sec-doc',
      title: 'Doctor',
      filled_by: 'doctor',
      order: 2,
      is_required: true,
      questions: [
        {
          id: 'q-doc',
          question_text: 'Doc note',
          question_type: 'text',
          allow_image: false,
          is_required: true,
        },
      ],
    },
  ],
};

describe('answerReducer', () => {
  it('preserves child answers when parent hides them, restores when re-selected, and strips hidden answers before submit (AC3)', () => {
    let state = createInitialDynamicFormState([
      { question_id: 'q-doc', answer_text: 'Doctor only' },
    ]);

    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: 'q-a',
      optionId: 'opt-yes',
      optionValue: 'yes',
    });
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: 'q-b',
      optionId: 'opt-sev',
      optionValue: 'severe',
    });
    state = answerReducer(state, {
      type: 'SET_TEXT_ANSWER',
      questionId: 'q-c',
      value: 'Chi tiết tổn thương nặng',
    });

    // Change A -> no (hides B and C)
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: 'q-a',
      optionId: 'opt-no',
      optionValue: 'no',
    });

    // Values are temporarily preserved in state
    expect(state.answers['q-b']?.answer_value).toBe('severe');
    expect(state.answers['q-c']?.answer_text).toBe('Chi tiết tổn thương nặng');

    // stripHiddenAnswers excludes B, C, and doctor-only q-doc for patient role
    const stripped = stripHiddenAnswers(
      branchingTemplate,
      'patient',
      state.answers,
    );
    expect(stripped.map(a => a.question_id)).toEqual(['q-a']);

    // Re-select A -> yes: B and C are restored automatically
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: 'q-a',
      optionId: 'opt-yes',
      optionValue: 'yes',
    });
    const restored = stripHiddenAnswers(
      branchingTemplate,
      'patient',
      state.answers,
    );
    expect(restored.map(a => a.question_id)).toEqual(['q-a', 'q-b', 'q-c']);
  });

  it('handles checkbox toggle, attachments, init, and reset', () => {
    let state = createInitialDynamicFormState();

    state = answerReducer(state, {
      type: 'TOGGLE_CHECKBOX_ANSWER',
      questionId: 'q-chk',
      optionValue: 'food',
    });
    state = answerReducer(state, {
      type: 'TOGGLE_CHECKBOX_ANSWER',
      questionId: 'q-chk',
      optionValue: 'drug',
    });
    expect(parseCheckboxValues(state.answers['q-chk']?.answer_value)).toEqual([
      'food',
      'drug',
    ]);

    state = answerReducer(state, {
      type: 'TOGGLE_CHECKBOX_ANSWER',
      questionId: 'q-chk',
      optionValue: 'food',
    });
    expect(parseCheckboxValues(state.answers['q-chk']?.answer_value)).toEqual([
      'drug',
    ]);

    state = answerReducer(state, {
      type: 'TOGGLE_CHECKBOX_ANSWER',
      questionId: 'q-chk',
      optionValue: 'drug',
    });
    expect(state.answers['q-chk']?.answer_value).toBe('');

    state = answerReducer(state, {
      type: 'SET_ATTACHMENTS',
      questionId: 'q-img',
      attachments: [
        { id: 'att-1', file_url: 'https://cdn/1.jpg' },
        { id: 'att-2', file_url: 'https://cdn/2.jpg' },
      ],
    });
    state = answerReducer(state, {
      type: 'REMOVE_ATTACHMENT',
      questionId: 'q-img',
      attachmentId: 'att-1',
    });
    expect(state.answers['q-img']?.attachments).toHaveLength(1);

    // Removing from non-existent question is a safe no-op
    expect(
      answerReducer(state, {
        type: 'REMOVE_ATTACHMENT',
        questionId: 'missing',
        attachmentId: 'att-1',
      }),
    ).toBe(state);

    state = answerReducer(state, {
      type: 'INIT_ANSWERS',
      answers: [{ question_id: 'q-1', answer_text: 'init' }],
    });
    expect(state.answers['q-1']?.answer_text).toBe('init');

    state = answerReducer(state, { type: 'RESET_ANSWERS' });
    expect(state.answers).toEqual({});

    expect(parseCheckboxValues(undefined)).toEqual([]);
    expect(parseCheckboxValues('plain')).toEqual(['plain']);
  });
});
