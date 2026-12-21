import type { DynamicFormAnswerValue } from '../../../src/contracts/template.contract';
import {
  buildQuestionsMap,
  filterVisibleSections,
  getVisibleQuestionIds,
  isQuestionVisible,
} from '../../../src/features/dynamic-form/engine/visibilityEngine';
import { validateForm } from '../../../src/features/dynamic-form/engine/formValidator';
import {
  CHRONIC_B_MANIFESTATION_VALUES,
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';

function getSection(sectionId: string) {
  const section = CHRONIC_B_TEMPLATE_FALLBACK.sections.find(
    s => s.id === sectionId,
  );
  if (!section) {
    throw new Error(`Missing section ${sectionId}`);
  }
  return section;
}

function getQuestion(sectionId: string, questionId: string) {
  const question = getSection(sectionId).questions.find(
    q => q.id === questionId,
  );
  if (!question) {
    throw new Error(`Missing question ${questionId} in ${sectionId}`);
  }
  return question;
}

describe('CHRONIC_B_TEMPLATE_FALLBACK (Slide 10–14 parity)', () => {
  it('defines 10 ordered sections (B.1–B.10) totaling 56 questions with unique IDs', () => {
    const { sections } = CHRONIC_B_TEMPLATE_FALLBACK;
    expect(sections).toHaveLength(10);
    expect(sections.map(s => s.id)).toEqual([
      'cb-sec-b1',
      'cb-sec-b2',
      'cb-sec-b3',
      'cb-sec-b4',
      'cb-sec-b5',
      'cb-sec-b6',
      'cb-sec-b7',
      'cb-sec-b8',
      'cb-sec-b9',
      'cb-sec-b10',
    ]);
    expect(sections.map(s => s.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    const allQuestions = sections.flatMap(s => s.questions);
    expect(allQuestions).toHaveLength(56);
    expect(new Set(allQuestions.map(q => q.id)).size).toBe(56);
    expect(new Set(Object.values(CHRONIC_B_QUESTION_IDS)).size).toBe(56);
  });

  it('keeps both B.1 prior-diagnosis text questions optional so patients can advance immediately', () => {
    const b1 = getSection('cb-sec-b1');
    expect(b1.title).toContain('Chẩn đoán trước khi đến khám');
    expect(b1.is_required).toBe(false);
    expect(b1.questions).toHaveLength(2);
    for (const question of b1.questions) {
      expect(question.question_type).toBe('text');
      expect(question.is_required).toBe(false);
    }

    const validation = validateForm(CHRONIC_B_TEMPLATE_FALLBACK, {}, 'patient');
    expect(
      validation.errors[CHRONIC_B_QUESTION_IDS.b1PreviousDiagnosis],
    ).toBeUndefined();
    expect(
      validation.errors[CHRONIC_B_QUESTION_IDS.b1InitialDiagnosisToday],
    ).toBeUndefined();
    // First invalid section must be B.2 (index 1), not B.1 (index 0)
    expect(validation.firstInvalidSectionIndex).toBe(1);
  });

  it('controls B.3/B.4 sections and B.2 order-comparison question based on B.2 manifestation', () => {
    const b2 = getSection('cb-sec-b2');
    expect(b2.questions.map(q => q.id)).toEqual([
      CHRONIC_B_QUESTION_IDS.b2TotalWeeks,
      CHRONIC_B_QUESTION_IDS.b2Manifestation,
      CHRONIC_B_QUESTION_IDS.b2ManifestationOrder,
    ]);
    expect(getQuestion('cb-sec-b2', CHRONIC_B_QUESTION_IDS.b2TotalWeeks).question_type).toBe('number');

    const qMap = buildQuestionsMap(CHRONIC_B_TEMPLATE_FALLBACK.sections);
    const orderQ = qMap.get(CHRONIC_B_QUESTION_IDS.b2ManifestationOrder)!;

    const whealAnswers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b2Manifestation]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
        answer_value: CHRONIC_B_MANIFESTATION_VALUES.whealOnly,
      },
    };
    const angioAnswers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b2Manifestation]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
        answer_value: CHRONIC_B_MANIFESTATION_VALUES.angioedemaOnly,
      },
    };
    const bothAnswers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b2Manifestation]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
        answer_value: CHRONIC_B_MANIFESTATION_VALUES.both,
      },
    };

    expect(isQuestionVisible(orderQ, qMap, {})).toBe(false);
    expect(isQuestionVisible(orderQ, qMap, whealAnswers)).toBe(false);
    expect(isQuestionVisible(orderQ, qMap, angioAnswers)).toBe(false);
    expect(isQuestionVisible(orderQ, qMap, bothAnswers)).toBe(true);

    expect(
      filterVisibleSections(CHRONIC_B_TEMPLATE_FALLBACK.sections, 'patient', whealAnswers).map(s => s.id),
    ).toContain('cb-sec-b3');
    expect(
      filterVisibleSections(CHRONIC_B_TEMPLATE_FALLBACK.sections, 'patient', whealAnswers).map(s => s.id),
    ).not.toContain('cb-sec-b4');
    expect(
      filterVisibleSections(CHRONIC_B_TEMPLATE_FALLBACK.sections, 'patient', angioAnswers).map(s => s.id),
    ).toContain('cb-sec-b4');
    expect(
      filterVisibleSections(CHRONIC_B_TEMPLATE_FALLBACK.sections, 'patient', angioAnswers).map(s => s.id),
    ).not.toContain('cb-sec-b3');
  });

  it('defines B.3 with unique sequential labels (no duplicate B.3a.) and matrix_cards on B.3f', () => {
    const b3 = getSection('cb-sec-b3');
    const b3Prefixes = b3.questions.map(q => q.question_text.split(' ')[0]);
    expect(b3Prefixes).toEqual([
      'B.3a.',
      'B.3b.',
      'B.3c.',
      'B.3d.',
      'B.3e.',
      'B.3f.',
      'B.3g.',
    ]);
    expect(new Set(b3Prefixes).size).toBe(b3.questions.length);

    const circumstances = getQuestion(
      'cb-sec-b3',
      CHRONIC_B_QUESTION_IDS.b3WhealCircumstances,
    );
    expect(circumstances.question_type).toBe('checkbox');
    expect(circumstances.options).toHaveLength(12);
    expect(
      circumstances.options?.some(opt => opt.option_value === 'spontaneous'),
    ).toBe(true);

    const mostFrequent = getQuestion(
      'cb-sec-b3',
      CHRONIC_B_QUESTION_IDS.b3MostFrequentCircumstance,
    );
    expect(mostFrequent.question_type).toBe('radio');

    const matrix = getQuestion('cb-sec-b3', CHRONIC_B_QUESTION_IDS.b3LesionMatrix);
    expect(matrix.question_type).toBe('matrix_cards');
    expect(matrix.question_text).toContain('B.3f.');

    const aggravating = getQuestion(
      'cb-sec-b3',
      CHRONIC_B_QUESTION_IDS.b3AggravatingFactors,
    );
    expect(aggravating.question_type).toBe('checkbox');
  });

  it('defines B.4 with drug trigger groups, throat/larynx red alert, separate count fields, durations, and AAS7 bridge', () => {
    const circumstances = getQuestion(
      'cb-sec-b4',
      CHRONIC_B_QUESTION_IDS.b4Circumstances,
    );
    const circValues = circumstances.options?.map(o => o.option_value) ?? [];
    expect(circValues).toEqual(
      expect.arrayContaining(['nsaids', 'ace_inhibitors', 'opioids', 'other_drugs']),
    );

    const locations = getQuestion(
      'cb-sec-b4',
      CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
    );
    const throat = locations.options?.find(
      o => o.option_value === 'throat_larynx',
    );
    expect(throat?.option_label).toContain('Cảnh báo đỏ');
    expect(locations.red_alert_values).toContain('throat_larynx');
    expect(locations.help_text).toContain('115');

    expect(
      getQuestion('cb-sec-b4', CHRONIC_B_QUESTION_IDS.b4Laterality).question_type,
    ).toBe('radio');
    expect(
      getQuestion('cb-sec-b4', CHRONIC_B_QUESTION_IDS.b4TotalEpisodesCount).question_type,
    ).toBe('number');
    expect(
      getQuestion('cb-sec-b4', CHRONIC_B_QUESTION_IDS.b4HospitalVisitCount).question_type,
    ).toBe('number');
    expect(
      getQuestion('cb-sec-b4', CHRONIC_B_QUESTION_IDS.b4DurationWithoutMed).question_text,
    ).toContain('KHÔNG dùng thuốc');
    expect(
      getQuestion('cb-sec-b4', CHRONIC_B_QUESTION_IDS.b4DurationWithMed).question_text,
    ).toContain('CÓ dùng thuốc');

    const aas7Bridge = getQuestion(
      'cb-sec-b4',
      CHRONIC_B_QUESTION_IDS.b4Recent7DaysAas7Bridge,
    );
    expect(aas7Bridge.question_text).toBe(
      'Trong 1 tuần gần đây có bị phù mạch không?',
    );
    expect(aas7Bridge.help_text).toContain('AAS7');
  });

  it('defines B.5 prior episodes branching and B.6 medication_list with photo upload', () => {
    const b5 = getSection('cb-sec-b5');
    expect(b5.title).toContain('Các đợt bệnh trước đây');

    const visibleNoPrior = getVisibleQuestionIds(
      CHRONIC_B_TEMPLATE_FALLBACK.sections,
      {
        [CHRONIC_B_QUESTION_IDS.b5HadSimilarEpisode]: {
          question_id: CHRONIC_B_QUESTION_IDS.b5HadSimilarEpisode,
          answer_value: 'no',
        },
      },
    );
    expect(visibleNoPrior.has(CHRONIC_B_QUESTION_IDS.b5AgeAtFirstOnset)).toBe(false);
    expect(visibleNoPrior.has(CHRONIC_B_QUESTION_IDS.b5EmergencyHospitalCount)).toBe(false);

    const visiblePriorWithER = getVisibleQuestionIds(
      CHRONIC_B_TEMPLATE_FALLBACK.sections,
      {
        [CHRONIC_B_QUESTION_IDS.b5HadSimilarEpisode]: {
          question_id: CHRONIC_B_QUESTION_IDS.b5HadSimilarEpisode,
          answer_value: 'yes',
        },
        [CHRONIC_B_QUESTION_IDS.b5EverEmergencyOrHospital]: {
          question_id: CHRONIC_B_QUESTION_IDS.b5EverEmergencyOrHospital,
          answer_value: 'yes',
        },
      },
    );
    expect(visiblePriorWithER.has(CHRONIC_B_QUESTION_IDS.b5AgeAtFirstOnset)).toBe(true);
    expect(visiblePriorWithER.has(CHRONIC_B_QUESTION_IDS.b5EmergencyHospitalCount)).toBe(true);

    const b6MedList = getQuestion('cb-sec-b6', CHRONIC_B_QUESTION_IDS.b6MedicationList);
    expect(b6MedList.question_type).toBe('medication_list');
    expect(b6MedList.allow_image).toBe(true);
    expect(b6MedList.parent_question_id).toBe(CHRONIC_B_QUESTION_IDS.b6HasPriorTreatment);
    expect(b6MedList.show_if_answer).toBe('yes');
  });

  it('defines all 7 B.7 personal-history items (Có/Không/Không rõ) including Viêm nhiễm mạn tính and detail fields', () => {
    const b7 = getSection('cb-sec-b7');
    expect(b7.title).toContain('Tiền sử bản thân');

    const mainIds = [
      CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
      CHRONIC_B_QUESTION_IDS.b7ThyroidDisease,
      CHRONIC_B_QUESTION_IDS.b7AutoimmuneDisease,
      CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
      CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
      CHRONIC_B_QUESTION_IDS.b7ChronicInfection,
      CHRONIC_B_QUESTION_IDS.b7OtherDiseases,
    ];
    const detailIds = [
      CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail,
      CHRONIC_B_QUESTION_IDS.b7ThyroidDiseaseDetail,
      CHRONIC_B_QUESTION_IDS.b7AutoimmuneDiseaseDetail,
      CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail,
      CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail,
      CHRONIC_B_QUESTION_IDS.b7ChronicInfectionDetail,
      CHRONIC_B_QUESTION_IDS.b7OtherDiseasesDetail,
    ];

    expect(b7.questions).toHaveLength(14);
    mainIds.forEach((id, idx) => {
      const mainQ = getQuestion('cb-sec-b7', id);
      expect(mainQ.question_type).toBe('radio');
      expect(mainQ.options?.map(o => o.option_value)).toEqual([
        'no',
        'yes',
        'unknown',
      ]);

      const detailQ = getQuestion('cb-sec-b7', detailIds[idx]);
      expect(detailQ.question_type).toBe('text');
      expect(detailQ.parent_question_id).toBe(id);
      expect(detailQ.show_if_answer).toBe('yes');
    });

    const chronicInfection = getQuestion(
      'cb-sec-b7',
      CHRONIC_B_QUESTION_IDS.b7ChronicInfection,
    );
    expect(chronicInfection.question_text).toContain('Viêm nhiễm mạn tính');
  });

  it('defines B.8 family history (single question + detail), B.9 adherence, and B.10 follow-up photos', () => {
    const b8 = getSection('cb-sec-b8');
    expect(b8.title).toContain('Tiền sử gia đình');
    expect(b8.questions).toHaveLength(2);

    const famQ = getQuestion('cb-sec-b8', CHRONIC_B_QUESTION_IDS.b8FamilyHistory);
    expect(famQ.question_type).toBe('radio');
    expect(famQ.options?.map(o => o.option_value)).toEqual([
      'no',
      'yes',
      'unknown',
    ]);

    const famDetail = getQuestion(
      'cb-sec-b8',
      CHRONIC_B_QUESTION_IDS.b8FamilyHistoryDetail,
    );
    expect(famDetail.parent_question_id).toBe(CHRONIC_B_QUESTION_IDS.b8FamilyHistory);
    expect(famDetail.show_if_answer).toBe('yes');

    expect(getSection('cb-sec-b9').title).toContain(
      'Tuân thủ & đáp ứng điều trị',
    );
    expect(getSection('cb-sec-b10').title).toContain('Ảnh theo dõi tái khám');
  });
});
