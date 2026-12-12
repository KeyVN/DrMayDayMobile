import type {
  DynamicFormAnswerValue,
  TemplateSection,
} from '../../../src/contracts/template.contract';
import {
  buildQuestionsMap,
  evaluateConditionRule,
  extractAnswerValues,
  filterSectionsByRole,
  getVisibleQuestionIds,
  getVisibleQuestionsForSection,
  isQuestionVisible,
  isSectionReadOnlyForRole,
} from '../../../src/features/dynamic-form/engine/visibilityEngine';

const sampleSections: TemplateSection[] = [
  {
    id: 'sec-doc',
    title: 'Bác sĩ',
    filled_by: 'doctor',
    order: 3,
    is_required: true,
    questions: [],
  },
  {
    id: 'sec-pat',
    title: 'Bệnh nhân',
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
        order: 1,
      },
      {
        id: 'q-b',
        question_text: 'B',
        question_type: 'radio',
        allow_image: false,
        is_required: true,
        order: 2,
        parent_question_id: 'q-a',
        show_if_answer: 'yes',
      },
      {
        id: 'q-c',
        question_text: 'C',
        question_type: 'text',
        allow_image: false,
        is_required: false,
        order: 3,
        parent_question_id: 'q-b',
        show_if_answer: ['severe', 'moderate'],
      },
    ],
  },
  {
    id: 'sec-both',
    title: 'Chung',
    filled_by: 'patdoc',
    order: 2,
    is_required: false,
    questions: [],
  },
];

describe('visibilityEngine', () => {
  it('filters sections by filled_by for patient and doctor and sorts by order (AC1)', () => {
    const patientSections = filterSectionsByRole(sampleSections, 'patient');
    expect(patientSections.map(s => s.id)).toEqual(['sec-pat', 'sec-both']);

    const doctorSections = filterSectionsByRole(sampleSections, 'doctor');
    expect(doctorSections.map(s => s.id)).toEqual([
      'sec-pat',
      'sec-both',
      'sec-doc',
    ]);

    expect(isSectionReadOnlyForRole(sampleSections[1], 'doctor')).toBe(true);
    expect(
      isSectionReadOnlyForRole(sampleSections[1], 'doctor', false, true),
    ).toBe(false);
    expect(
      isSectionReadOnlyForRole(sampleSections[1], 'doctor', true, true),
    ).toBe(true);
    expect(isSectionReadOnlyForRole(sampleSections[2], 'doctor')).toBe(false);
    expect(isSectionReadOnlyForRole(sampleSections[0], 'doctor')).toBe(false);
    expect(isSectionReadOnlyForRole(sampleSections[1], 'patient', true)).toBe(
      true,
    );
  });

  it('evaluates multi-level branching A -> B -> C (AC3)', () => {
    const map = buildQuestionsMap(sampleSections);

    // Initially only A is visible
    expect(Array.from(getVisibleQuestionIds(sampleSections, {}))).toEqual([
      'q-a',
    ]);

    // A = yes -> B visible, C hidden
    const answersAB: Record<string, DynamicFormAnswerValue> = {
      'q-a': { question_id: 'q-a', answer_value: 'yes' },
    };
    expect(
      Array.from(getVisibleQuestionIds(sampleSections, answersAB)),
    ).toEqual(['q-a', 'q-b']);

    // A = yes, B = severe -> A, B, C visible
    const answersABC: Record<string, DynamicFormAnswerValue> = {
      'q-a': { question_id: 'q-a', answer_value: 'yes' },
      'q-b': { question_id: 'q-b', answer_value: 'severe' },
    };
    expect(
      getVisibleQuestionsForSection(sampleSections[1], map, answersABC).map(
        q => q.id,
      ),
    ).toEqual(['q-a', 'q-b', 'q-c']);

    // A changes back to no -> both B and C are hidden even though B still has 'severe'
    const answersHidden: Record<string, DynamicFormAnswerValue> = {
      'q-a': { question_id: 'q-a', answer_value: 'no' },
      'q-b': { question_id: 'q-b', answer_value: 'severe' },
    };
    expect(
      Array.from(getVisibleQuestionIds(sampleSections, answersHidden)),
    ).toEqual(['q-a']);
  });

  it('evaluates condition_rules operators and handles cycles / missing parents', () => {
    const answers: Record<string, DynamicFormAnswerValue> = {
      'q-1': {
        question_id: 'q-1',
        answer_value: JSON.stringify(['food', 'drug']),
      },
      'q-2': { question_id: 'q-2', answer_text: 'severe rash' },
    };

    expect(extractAnswerValues(undefined)).toEqual([]);
    expect(
      extractAnswerValues({ question_id: 'x', answer_text: '  ' }),
    ).toEqual([]);
    expect(
      extractAnswerValues({ question_id: 'x', answer_text: '[broken' }),
    ).toEqual(['[broken']);

    expect(evaluateConditionRule({}, answers)).toBe(true);
    expect(evaluateConditionRule({ question_id: 'q-1' }, answers)).toBe(true);
    expect(
      evaluateConditionRule(
        { question_id: 'q-1', operator: 'eq', value: 'food' },
        answers,
      ),
    ).toBe(true);
    expect(
      evaluateConditionRule(
        { question_id: 'q-1', operator: 'neq', value: 'weather' },
        answers,
      ),
    ).toBe(true);
    expect(
      evaluateConditionRule(
        { question_id: 'q-1', operator: 'in', value: ['drug', 'other'] },
        answers,
      ),
    ).toBe(true);
    expect(
      evaluateConditionRule(
        { question_id: 'q-2', operator: 'contains', value: 'rash' },
        answers,
      ),
    ).toBe(true);

    // Cycle & missing parent protection
    const cyclicSection: TemplateSection = {
      id: 'sec-cyc',
      title: 'Cyclic',
      filled_by: 'patient',
      order: 1,
      is_required: false,
      questions: [
        {
          id: 'c1',
          question_text: 'C1',
          question_type: 'text',
          allow_image: false,
          is_required: false,
          parent_question_id: 'c2',
        },
        {
          id: 'c2',
          question_text: 'C2',
          question_type: 'text',
          allow_image: false,
          is_required: false,
          parent_question_id: 'c1',
        },
        {
          id: 'c3',
          question_text: 'C3',
          question_type: 'text',
          allow_image: false,
          is_required: false,
          parent_question_id: 'non-existent',
        },
        {
          id: 'c4',
          question_text: 'C4',
          question_type: 'text',
          allow_image: false,
          is_required: false,
          condition_rules: {
            question_id: 'q-2',
            operator: 'contains',
            value: 'rash',
          },
        },
        {
          id: 'c5',
          question_text: 'C5',
          question_type: 'text',
          allow_image: false,
          is_required: false,
          condition_rules: [{ question_id: 'c3', operator: 'eq', value: 'x' }],
        },
      ],
    };

    const cycMap = buildQuestionsMap([cyclicSection]);
    expect(isQuestionVisible(cycMap.get('c1')!, cycMap, answers)).toBe(false);
    expect(isQuestionVisible(cycMap.get('c3')!, cycMap, answers)).toBe(false);
    expect(isQuestionVisible(cycMap.get('c4')!, cycMap, answers)).toBe(true);
    expect(isQuestionVisible(cycMap.get('c5')!, cycMap, answers)).toBe(false);
  });
});
