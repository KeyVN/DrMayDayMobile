import type { Template } from '../../../src/contracts/template.contract';
import {
  answerReducer,
  createInitialDynamicFormState,
  parseCheckboxValues,
  parseMatrixCardEntries,
  parseMedicationListEntries,
  serializeMatrixCardEntries,
  serializeMedicationListEntries,
  stripHiddenAnswers,
} from '../../../src/features/dynamic-form/engine/answerReducer';
import {
  CHRONIC_B_MANIFESTATION_VALUES,
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';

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

  it('keeps local answer_text/answer_value compatibility on SET_TEXT_ANSWER and SET_RADIO_ANSWER for branching and wizard readers', () => {
    let state = createInitialDynamicFormState();

    state = answerReducer(state, {
      type: 'SET_TEXT_ANSWER',
      questionId: 'CAP_A1_THOI_GIAN',
      value: '3 ngày',
    });
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: 'CAP_A2_SO_VOI_THUONG_NGAY',
      optionId: '28',
      optionValue: 'moi_xuat_hien',
    });

    expect(state.answers.CAP_A1_THOI_GIAN).toEqual({
      question_id: 'CAP_A1_THOI_GIAN',
      answer_text: '3 ngày',
      answer_value: '3 ngày',
    });
    expect(state.answers.CAP_A2_SO_VOI_THUONG_NGAY).toEqual({
      question_id: 'CAP_A2_SO_VOI_THUONG_NGAY',
      question_option_id: '28',
      answer_text: 'moi_xuat_hien',
      answer_value: 'moi_xuat_hien',
    });
  });

  it('preserves B.3/B.4 answers in state when hidden by B.2, restores when re-selected, and strips on submit', () => {
    let state = createInitialDynamicFormState();

    // Select 'both' and answer both B.3 and B.4
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: CHRONIC_B_QUESTION_IDS.b2Manifestation,
      optionId: 'cb-opt-b2-both',
      optionValue: CHRONIC_B_MANIFESTATION_VALUES.both,
    });
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: CHRONIC_B_QUESTION_IDS.b3CurrentActive,
      optionId: 'cb-opt-b3-act-yes',
      optionValue: 'yes',
    });
    state = answerReducer(state, {
      type: 'TOGGLE_CHECKBOX_ANSWER',
      questionId: CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
      optionValue: 'lips',
    });

    // Switch B.2 -> wheal_only: B.4 stays in state but is stripped on submit
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: CHRONIC_B_QUESTION_IDS.b2Manifestation,
      optionId: 'cb-opt-b2-wheal',
      optionValue: CHRONIC_B_MANIFESTATION_VALUES.whealOnly,
    });
    expect(
      state.answers[CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations]?.answer_value,
    ).toBe(JSON.stringify(['lips']));

    const strippedWhealOnly = stripHiddenAnswers(
      CHRONIC_B_TEMPLATE_FALLBACK,
      'patient',
      state.answers,
    ).map(a => a.question_id);
    expect(strippedWhealOnly).toContain(CHRONIC_B_QUESTION_IDS.b3CurrentActive);
    expect(strippedWhealOnly).not.toContain(
      CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
    );

    // Switch B.2 -> angioedema_only: B.3 stays in state, stripped on submit, B.4 restored
    state = answerReducer(state, {
      type: 'SET_RADIO_ANSWER',
      questionId: CHRONIC_B_QUESTION_IDS.b2Manifestation,
      optionId: 'cb-opt-b2-angio',
      optionValue: CHRONIC_B_MANIFESTATION_VALUES.angioedemaOnly,
    });
    expect(
      state.answers[CHRONIC_B_QUESTION_IDS.b3CurrentActive]?.answer_value,
    ).toBe('yes');
    const strippedAngioOnly = stripHiddenAnswers(
      CHRONIC_B_TEMPLATE_FALLBACK,
      'patient',
      state.answers,
    ).map(a => a.question_id);
    expect(strippedAngioOnly).not.toContain(
      CHRONIC_B_QUESTION_IDS.b3CurrentActive,
    );
    expect(strippedAngioOnly).toContain(
      CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
    );
  });

  it('parses and serializes medication list entries safely', () => {
    const entries = [
      {
        id: 'med-1',
        drugName: 'Cetirizine 10mg',
        dosage: '1 viên/ngày',
        duration: '2 tuần',
        adherence: 'regular' as const,
        response: 'partial' as const,
      },
    ];
    const serialized = serializeMedicationListEntries(entries);
    expect(parseMedicationListEntries(serialized)).toEqual(entries);

    // Empty / invalid / non-array JSON safely returns []
    expect(parseMedicationListEntries(undefined)).toEqual([]);
    expect(parseMedicationListEntries(null)).toEqual([]);
    expect(parseMedicationListEntries('   ')).toEqual([]);
    expect(parseMedicationListEntries('{bad json')).toEqual([]);
    expect(parseMedicationListEntries('{"not":"array"}')).toEqual([]);

    // Non-object entries are ignored; missing/invalid fields fall back safely
    expect(
      parseMedicationListEntries(
        JSON.stringify([
          null,
          'str',
          {
            drugName: 123,
            adherence: 'invalid',
            response: 'invalid',
          },
        ]),
      ),
    ).toEqual([
      {
        id: 'med-3',
        drugName: '',
        dosage: '',
        duration: '',
        adherence: 'unknown',
        response: 'none',
      },
    ]);
  });

  it('parses and serializes matrix card entries safely', () => {
    const entries = [
      {
        id: 'matrix-1',
        conditionMode: 'with_medication' as const,
        lesionShape: 'Mảng tròn',
        sizeCategory: '>5mm' as const,
        durationRange: '2-6 giờ',
        timeOfDay: ['Sáng', 'Đêm'],
      },
    ];
    const serialized = serializeMatrixCardEntries(entries);
    expect(parseMatrixCardEntries(serialized)).toEqual(entries);

    // Empty / invalid / non-array JSON safely returns []
    expect(parseMatrixCardEntries(undefined)).toEqual([]);
    expect(parseMatrixCardEntries(null)).toEqual([]);
    expect(parseMatrixCardEntries('')).toEqual([]);
    expect(parseMatrixCardEntries('invalid')).toEqual([]);
    expect(parseMatrixCardEntries('123')).toEqual([]);

    // Non-object entries are ignored; missing/invalid fields fall back safely
    expect(
      parseMatrixCardEntries(
        JSON.stringify([
          null,
          {
            conditionMode: 'unknown_mode',
            lesionShape: 99,
            sizeCategory: 'huge',
            durationRange: false,
            timeOfDay: 'Sáng',
          },
        ]),
      ),
    ).toEqual([
      {
        id: 'matrix-2',
        conditionMode: 'without_medication',
        lesionShape: '',
        sizeCategory: '<=5mm',
        durationRange: '',
        timeOfDay: [],
      },
    ]);
  });
});
