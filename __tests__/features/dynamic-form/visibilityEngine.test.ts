import type {
  DynamicFormAnswerValue,
  TemplateSection,
} from '../../../src/contracts/template.contract';
import {
  buildQuestionsMap,
  buildQuestionToSectionMap,
  evaluateConditionRule,
  extractAnswerValues,
  filterSectionsByRole,
  filterVisibleSections,
  getVisibleQuestionIds,
  getVisibleQuestionsForSection,
  isQuestionVisible,
  isSectionReadOnlyForRole,
  isSectionVisible,
} from '../../../src/features/dynamic-form/engine/visibilityEngine';
import {
  CHRONIC_B_MANIFESTATION_VALUES,
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';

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

  it('evaluates B.2 -> B.3/B.4 section visibility on CHRONIC_B_TEMPLATE_FALLBACK (56 questions, 10 sections)', () => {
    expect(CHRONIC_B_TEMPLATE_FALLBACK.sections).toHaveLength(10);
    const totalQuestions = CHRONIC_B_TEMPLATE_FALLBACK.sections.reduce(
      (sum, section) => sum + section.questions.length,
      0,
    );
    expect(totalQuestions).toBe(56);

    // No B.2 answer yet -> both B.3 and B.4 hidden (8 sections)
    const initialIds = filterVisibleSections(
      CHRONIC_B_TEMPLATE_FALLBACK.sections,
      'patient',
      {},
    ).map(s => s.id);
    expect(initialIds).not.toContain('cb-sec-b3');
    expect(initialIds).not.toContain('cb-sec-b4');
    expect(initialIds).toHaveLength(8);

    // B.2 = wheal_only -> B.3 visible, B.4 hidden (9 sections)
    const whealOnlyAnswers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b2Manifestation]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
        answer_value: CHRONIC_B_MANIFESTATION_VALUES.whealOnly,
      },
    };
    const whealIds = filterVisibleSections(
      CHRONIC_B_TEMPLATE_FALLBACK.sections,
      'patient',
      whealOnlyAnswers,
    ).map(s => s.id);
    expect(whealIds).toContain('cb-sec-b3');
    expect(whealIds).not.toContain('cb-sec-b4');
    expect(whealIds).toHaveLength(9);

    const whealVisibleQIds = getVisibleQuestionIds(
      CHRONIC_B_TEMPLATE_FALLBACK.sections,
      whealOnlyAnswers,
    );
    expect(whealVisibleQIds.has(CHRONIC_B_QUESTION_IDS.b3WhealPhoto)).toBe(
      true,
    );
    expect(
      whealVisibleQIds.has(CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations),
    ).toBe(false);

    // B.2 = angioedema_only -> B.4 visible, B.3 hidden (9 sections)
    const angioOnlyAnswers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b2Manifestation]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
        answer_value: CHRONIC_B_MANIFESTATION_VALUES.angioedemaOnly,
      },
    };
    const angioIds = filterVisibleSections(
      CHRONIC_B_TEMPLATE_FALLBACK.sections,
      'patient',
      angioOnlyAnswers,
    ).map(s => s.id);
    expect(angioIds).not.toContain('cb-sec-b3');
    expect(angioIds).toContain('cb-sec-b4');
    expect(angioIds).toHaveLength(9);

    // B.2 = both -> both B.3 and B.4 visible (10 sections)
    const bothAnswers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b2Manifestation]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
        answer_value: CHRONIC_B_MANIFESTATION_VALUES.both,
      },
    };
    const bothIds = filterVisibleSections(
      CHRONIC_B_TEMPLATE_FALLBACK.sections,
      'patient',
      bothAnswers,
    ).map(s => s.id);
    expect(bothIds).toContain('cb-sec-b3');
    expect(bothIds).toContain('cb-sec-b4');
    expect(bothIds).toHaveLength(10);

    // Red-alert metadata on B.4 throat/larynx location & airway symptoms
    const b4Section = CHRONIC_B_TEMPLATE_FALLBACK.sections.find(
      s => s.id === 'cb-sec-b4',
    )!;
    const b4Loc = b4Section.questions.find(
      q => q.id === CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
    )!;
    const b4Airway = b4Section.questions.find(
      q => q.id === CHRONIC_B_QUESTION_IDS.b4AirwaySymptoms,
    )!;
    expect(
      b4Loc.options?.some(opt => opt.option_value === 'throat_larynx'),
    ).toBe(true);
    expect(b4Loc.help_text).toContain('Cảnh báo đỏ');
    expect(b4Airway.help_text).toContain('115');
  });

  it('handles backward-compatible empty rules, hidden parent sections, and cyclic section rules', () => {
    const sections: TemplateSection[] = [
      {
        id: 's-root',
        title: 'Root',
        filled_by: 'patient',
        order: 1,
        is_required: false,
        condition_rules: null,
        questions: [
          {
            id: 'q-root',
            question_text: 'Root Q',
            question_type: 'radio',
            allow_image: false,
            is_required: false,
          },
        ],
      },
      {
        id: 's-empty-obj',
        title: 'Empty Rule',
        filled_by: 'patient',
        order: 2,
        is_required: false,
        condition_rules: {},
        questions: [],
      },
      {
        id: 's-mid',
        title: 'Mid',
        filled_by: 'patient',
        order: 3,
        is_required: false,
        condition_rules: { question_id: 'q-root', operator: 'eq', value: 'go' },
        questions: [
          {
            id: 'q-mid',
            question_text: 'Mid Q',
            question_type: 'radio',
            allow_image: false,
            is_required: false,
          },
        ],
      },
      {
        id: 's-leaf',
        title: 'Leaf',
        filled_by: 'patient',
        order: 4,
        is_required: false,
        condition_rules: [
          { question_id: 'q-mid', operator: 'eq', value: 'ok' },
        ],
        questions: [
          {
            id: 'q-leaf',
            question_text: 'Leaf Q',
            question_type: 'text',
            allow_image: false,
            is_required: false,
          },
        ],
      },
      {
        id: 's-cyc-a',
        title: 'Cyc A',
        filled_by: 'patient',
        order: 5,
        is_required: false,
        condition_rules: [
          { question_id: 'q-cyc-b', operator: 'eq', value: '1' },
        ],
        questions: [
          {
            id: 'q-cyc-a',
            question_text: 'Cyc A Q',
            question_type: 'text',
            allow_image: false,
            is_required: false,
          },
        ],
      },
      {
        id: 's-cyc-b',
        title: 'Cyc B',
        filled_by: 'patient',
        order: 6,
        is_required: false,
        condition_rules: [
          { question_id: 'q-cyc-a', operator: 'eq', value: '1' },
        ],
        questions: [
          {
            id: 'q-cyc-b',
            question_text: 'Cyc B Q',
            question_type: 'text',
            allow_image: false,
            is_required: false,
          },
        ],
      },
      {
        id: 's-hidden-q',
        title: 'Hidden Q Ref',
        filled_by: 'patient',
        order: 7,
        is_required: false,
        condition_rules: [
          { question_id: 'q-sub-hidden', operator: 'eq', value: 'yes' },
        ],
        questions: [],
      },
      {
        id: 's-sub-host',
        title: 'Sub Host',
        filled_by: 'patient',
        order: 8,
        is_required: false,
        questions: [
          {
            id: 'q-sub-hidden',
            question_text: 'Sub Hidden',
            question_type: 'radio',
            allow_image: false,
            is_required: false,
            parent_question_id: 'q-root',
            show_if_answer: 'show_sub',
          },
        ],
      },
    ];

    const qMap = buildQuestionsMap(sections);
    const sByQ = buildQuestionToSectionMap(sections);

    // Source section s-mid hidden -> s-leaf must be hidden even if q-mid === 'ok'
    const answersHiddenMid: Record<string, DynamicFormAnswerValue> = {
      'q-root': { question_id: 'q-root', answer_value: 'stop' },
      'q-mid': { question_id: 'q-mid', answer_value: 'ok' },
      'q-cyc-a': { question_id: 'q-cyc-a', answer_value: '1' },
      'q-cyc-b': { question_id: 'q-cyc-b', answer_value: '1' },
      'q-sub-hidden': { question_id: 'q-sub-hidden', answer_value: 'yes' },
    };
    expect(isSectionVisible(sections[0], qMap, answersHiddenMid, sByQ)).toBe(
      true,
    );
    expect(isSectionVisible(sections[1], qMap, answersHiddenMid, sByQ)).toBe(
      true,
    );
    expect(isSectionVisible(sections[2], qMap, answersHiddenMid, sByQ)).toBe(
      false,
    );
    expect(isSectionVisible(sections[3], qMap, answersHiddenMid, sByQ)).toBe(
      false,
    );
    // Cyclic sections resolve safely to false without infinite recursion
    expect(isSectionVisible(sections[4], qMap, answersHiddenMid, sByQ)).toBe(
      false,
    );
    // Hidden source question inside visible section -> dependent section hidden
    expect(isSectionVisible(sections[6], qMap, answersHiddenMid, sByQ)).toBe(
      false,
    );
  });

  it('hides sections whose questions are all hidden by parent rules while keeping empty stub sections visible', () => {
    const sections: TemplateSection[] = [
      {
        id: 'sec-b2',
        title: 'B.2',
        filled_by: 'patient',
        order: 1,
        is_required: false,
        questions: [
          {
            id: 'MAN_B2_BIEU_HIEN',
            question_text: 'Biểu hiện',
            question_type: 'radio',
            allow_image: false,
            is_required: true,
          },
        ],
      },
      {
        id: 'sec-b3',
        title: 'B.3',
        filled_by: 'patient',
        order: 2,
        is_required: false,
        questions: [
          {
            id: 'MAN_B3_HIEN_TAI',
            question_text: 'Sẩn phù hiện tại',
            question_type: 'radio',
            allow_image: false,
            is_required: false,
            parent_question_id: 'MAN_B2_BIEU_HIEN',
            show_if_answer: ['san_phu', 'ca_hai'],
          },
        ],
      },
      {
        id: 'sec-empty-stub',
        title: 'Empty stub',
        filled_by: 'patient',
        order: 3,
        is_required: false,
        questions: [],
      },
    ];

    expect(
      filterVisibleSections(sections, 'patient', {}).map(s => s.id),
    ).toEqual(['sec-b2', 'sec-empty-stub']);
    expect(
      filterVisibleSections(sections, 'patient', {
        MAN_B2_BIEU_HIEN: {
          question_id: 'MAN_B2_BIEU_HIEN',
          answer_value: 'phu_mach',
        },
      }).map(s => s.id),
    ).toEqual(['sec-b2', 'sec-empty-stub']);
    expect(
      filterVisibleSections(sections, 'patient', {
        MAN_B2_BIEU_HIEN: {
          question_id: 'MAN_B2_BIEU_HIEN',
          answer_value: 'san_phu',
        },
      }).map(s => s.id),
    ).toEqual(['sec-b2', 'sec-b3', 'sec-empty-stub']);
  });
});
