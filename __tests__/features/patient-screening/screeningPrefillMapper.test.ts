import {
  createEmptyAllergyTriggersDraft,
  type PatientScreeningSession,
} from '../../../src/contracts/patientScreening.contract';
import type {
  DynamicFormAnswerValue,
  Template,
} from '../../../src/contracts/template.contract';
import {
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';
import {
  buildScreeningPrefillAnswers,
  mergePrefillWithDraft,
  resolveBranchTypeFromTemplate,
} from '../../../src/features/patient-screening/mappers/screeningPrefillMapper';

const NOW_ISO = '2026-12-20T09:00:00.000Z';

function createBaseSession(
  overrides: Partial<PatientScreeningSession> = {},
): PatientScreeningSession {
  return {
    userId: 'pat-prefill-1',
    branchType: 'chronic',
    templateId: CHRONIC_B_TEMPLATE_FALLBACK.id,
    updatedAt: NOW_ISO,
    ...overrides,
  };
}

describe('screeningPrefillMapper', () => {
  describe('resolveBranchTypeFromTemplate', () => {
    it('returns acute when template_id or template_name indicates acute', () => {
      expect(
        resolveBranchTypeFromTemplate({ template_id: 'tmpl-acute-v1' }),
      ).toBe('acute');
      expect(
        resolveBranchTypeFromTemplate({
          template_id: 'tmpl-1',
          template_name: 'Phiếu khám mày đay cấp tính',
        }),
      ).toBe('acute');
      expect(
        resolveBranchTypeFromTemplate({
          template_id: 'tmpl-2',
          template_name: 'Mề đay cấp',
        }),
      ).toBe('acute');
    });

    it('defaults to chronic for chronic or generic templates and avoids substring false positives', () => {
      expect(
        resolveBranchTypeFromTemplate({
          template_id: 'tmpl-urticaria-v1',
          template_name: 'Phiếu khám Mề đay mãn tính',
        }),
      ).toBe('chronic');
      expect(
        resolveBranchTypeFromTemplate({
          template_id: 'tmpl-capture-v1',
          template_name: 'Capability Screening',
        }),
      ).toBe('chronic');
      expect(resolveBranchTypeFromTemplate({})).toBe('chronic');
    });
  });

  describe('buildScreeningPrefillAnswers', () => {
    it('returns empty prefill safely when session is null', () => {
      const result = buildScreeningPrefillAnswers(
        null,
        CHRONIC_B_TEMPLATE_FALLBACK,
      );
      expect(result).toEqual({
        answers: {},
        prefilledQuestionIds: [],
        summaryLabels: [],
      });
    });

    it('ignores questions not present in template.sections', () => {
      const genericTemplate: Template = {
        id: 'tmpl-generic-v1',
        name: 'Generic Server Template',
        sections: [
          {
            id: 'sec-1',
            title: 'Section 1',
            filled_by: 'patient',
            order: 1,
            is_required: true,
            questions: [
              {
                id: 'server-q-1',
                question_text: 'Triệu chứng hiện tại',
                question_type: 'text',
                allow_image: false,
                is_required: false,
                order: 1,
              },
            ],
          },
        ],
      };

      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.food.suspectedAgent = 'Tôm';
      allergyTriggers.hasAnaphylaxisHistory = 'yes';
      allergyTriggers.comorbidities = ['asthma', 'allergic_rhinitis'];

      const session = createBaseSession({
        photoComparison: {
          newPhotoUri: 'file:///new-lesion.jpg',
          newAttachmentId: 'att-99',
          outcome: 'unchanged',
          comparedAt: NOW_ISO,
        },
        allergyTriggers,
      });

      const result = buildScreeningPrefillAnswers(session, genericTemplate);
      expect(result).toEqual({
        answers: {},
        prefilledQuestionIds: [],
        summaryLabels: [],
      });
    });

    it('maps Step 3 photos, 4 allergy groups, anaphylaxis history, and atopic diseases to B.3/B.4/B.7', () => {
      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.food = {
        suspectedAgent: 'Tôm hùm',
        exposureDuration: '30 phút',
        previousSimilarReaction: 'yes',
      };
      allergyTriggers.medication = {
        suspectedAgent: 'Amoxicillin',
        exposureDuration: '1 giờ',
        previousSimilarReaction: 'unknown',
      };
      allergyTriggers.insect = {
        suspectedAgent: 'Kiến lửa',
        exposureDuration: '15 phút',
        previousSimilarReaction: 'no',
      };
      allergyTriggers.other = {
        suspectedAgent: 'Gió lạnh',
        exposureDuration: '',
        previousSimilarReaction: 'unknown',
      };
      allergyTriggers.hasAnaphylaxisHistory = 'yes';
      allergyTriggers.anaphylaxisTriggerDetail = 'Sốc phản vệ thuốc kháng sinh';
      allergyTriggers.comorbidities = [
        'asthma',
        'copd',
        'allergic_rhinitis',
        'cardiovascular',
        'atopic_dermatitis',
      ];

      const session = createBaseSession({
        photoComparison: {
          newPhotoUri: 'file:///step3-lesion.jpg',
          newAttachmentId: 'att-step3-1',
          outcome: 'worsening_rapidly',
          note: 'Nốt sưng lan rộng',
          comparedAt: NOW_ISO,
        },
        allergyTriggers,
      });

      const result = buildScreeningPrefillAnswers(
        session,
        CHRONIC_B_TEMPLATE_FALLBACK,
      );

      expect(result.prefilledQuestionIds).toEqual([
        CHRONIC_B_QUESTION_IDS.b3WhealPhoto,
        CHRONIC_B_QUESTION_IDS.b4AngioedemaPhoto,
        CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail,
        CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
        CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail,
        CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
        CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail,
      ]);

      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b3WhealPhoto]?.attachments,
      ).toEqual([
        expect.objectContaining({
          id: 'att-step3-1',
          attachment_id: 'att-step3-1',
          file_url: 'file:///step3-lesion.jpg',
          file_description: 'Nốt sưng lan rộng',
        }),
      ]);
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b4AngioedemaPhoto]?.attachments,
      ).toEqual([
        expect.objectContaining({
          id: 'att-step3-1',
          file_url: 'file:///step3-lesion.jpg',
        }),
      ]);
      // Ensure photo attachment instances are cloned independently.
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b3WhealPhoto]?.attachments?.[0],
      ).not.toBe(
        result.answers[CHRONIC_B_QUESTION_IDS.b4AngioedemaPhoto]
          ?.attachments?.[0],
      );

      expect(result.answers[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]).toEqual({
        question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        question_option_id: 'cb-opt-b7-all-yes',
        answer_value: 'yes',
        answer_text: 'yes',
      });

      const detail =
        result.answers[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail]
          ?.answer_text ?? '';
      expect(detail).toContain(
        'Thức ăn: Tôm hùm, sau 30 phút, từng phản ứng tương tự',
      );
      expect(detail).toContain('Thuốc: Amoxicillin, sau 1 giờ');
      expect(detail).toContain('Côn trùng: Kiến lửa, sau 15 phút');
      expect(detail).toContain('Yếu tố khác: Gió lạnh');

      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory],
      ).toEqual({
        question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
        question_option_id: 'cb-opt-b7-ana-yes',
        answer_value: 'yes',
        answer_text: 'yes',
      });

      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail],
      ).toEqual({
        question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail,
        answer_value: 'Sốc phản vệ thuốc kháng sinh',
        answer_text: 'Sốc phản vệ thuốc kháng sinh',
      });

      expect(result.answers[CHRONIC_B_QUESTION_IDS.b7AtopicDiseases]).toEqual({
        question_id: CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
        question_option_id: 'cb-opt-b7-ato-yes',
        answer_value: 'yes',
        answer_text: 'yes',
      });

      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail],
      ).toEqual({
        question_id: CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail,
        answer_value: 'Hen phế quản, Viêm mũi dị ứng, Viêm da cơ địa',
        answer_text: 'Hen phế quản, Viêm mũi dị ứng, Viêm da cơ địa',
      });
    });

    it('maps explicit no when food and medication both deny prior reaction and skips unknown defaults', () => {
      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.food.previousSimilarReaction = 'no';
      allergyTriggers.medication.previousSimilarReaction = 'no';
      allergyTriggers.hasAnaphylaxisHistory = 'unknown';

      const result = buildScreeningPrefillAnswers(
        createBaseSession({ allergyTriggers }),
        CHRONIC_B_TEMPLATE_FALLBACK,
      );

      expect(result.prefilledQuestionIds).toEqual([
        CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
      ]);
      expect(result.answers[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]).toEqual({
        question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        question_option_id: 'cb-opt-b7-all-no',
        answer_value: 'no',
        answer_text: 'no',
      });
    });

    it('does not falsely set drug/food allergy or atopic disease to yes for unrelated inputs', () => {
      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.insect.suspectedAgent = 'Ong vò vẽ';
      allergyTriggers.comorbidities = ['copd', 'cardiovascular'];

      const result = buildScreeningPrefillAnswers(
        createBaseSession({ allergyTriggers }),
        CHRONIC_B_TEMPLATE_FALLBACK,
      );

      expect(result.prefilledQuestionIds).toEqual([]);
      expect(result.answers).toEqual({});
    });

    it('keeps legacy checkbox atopic disease prefill format for server templates', () => {
      const legacyTemplate: Template = {
        id: 'tmpl-legacy-checkbox',
        name: 'Legacy Chronic',
        sections: [
          {
            id: 'sec-b7',
            title: 'B.7',
            filled_by: 'patient',
            order: 1,
            is_required: false,
            questions: [
              {
                id: CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
                question_text: 'Bệnh lý cơ địa',
                question_type: 'checkbox',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: 'opt-asthma',
                    option_value: 'asthma',
                    option_label: 'Hen phế quản',
                    trigger_image_upload: false,
                  },
                ],
              },
            ],
          },
        ],
      };

      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.comorbidities = ['asthma', 'copd'];

      const result = buildScreeningPrefillAnswers(
        createBaseSession({ allergyTriggers }),
        legacyTemplate,
      );

      expect(result.answers[CHRONIC_B_QUESTION_IDS.b7AtopicDiseases]).toEqual({
        question_id: CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
        answer_value: JSON.stringify(['asthma']),
        answer_text: JSON.stringify(['asthma']),
      });
    });
  });

  describe('mergePrefillWithDraft', () => {
    it('always preserves patient-edited MMKV draftAnswers over prefillAnswers', () => {
      const prefillAnswers: Record<string, DynamicFormAnswerValue> = {
        [CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
          question_option_id: 'cb-opt-b7-ana-yes',
          answer_value: 'yes',
          answer_text: 'yes',
        },
        [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail,
          answer_value: 'Thức ăn: Tôm',
          answer_text: 'Thức ăn: Tôm',
        },
        [CHRONIC_B_QUESTION_IDS.b3WhealPhoto]: {
          question_id: CHRONIC_B_QUESTION_IDS.b3WhealPhoto,
          attachments: [{ id: 'att-prefill', file_url: 'file:///prefill.jpg' }],
        },
        [CHRONIC_B_QUESTION_IDS.b7AtopicDiseases]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
          question_option_id: 'cb-opt-b7-ato-yes',
          answer_value: 'yes',
          answer_text: 'yes',
        },
      };

      const draftAnswers: Record<string, DynamicFormAnswerValue> = {
        [CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
          question_option_id: 'cb-opt-b7-ana-no',
          answer_value: 'no',
          answer_text: 'no',
        },
        [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail,
          answer_value: '',
          answer_text: '',
        },
        [CHRONIC_B_QUESTION_IDS.b3WhealPhoto]: {
          question_id: CHRONIC_B_QUESTION_IDS.b3WhealPhoto,
          attachments: [],
        },
        [CHRONIC_B_QUESTION_IDS.b2TotalWeeks]: {
          question_id: CHRONIC_B_QUESTION_IDS.b2TotalWeeks,
          answer_value: '12',
          answer_text: '12',
        },
      };

      const merged = mergePrefillWithDraft(prefillAnswers, draftAnswers);

      // Patient edits win (changed option, deliberately cleared text, removed photo)
      expect(merged[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]).toEqual(
        draftAnswers[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory],
      );
      expect(merged[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail]).toEqual(
        draftAnswers[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail],
      );
      expect(merged[CHRONIC_B_QUESTION_IDS.b3WhealPhoto]).toEqual(
        draftAnswers[CHRONIC_B_QUESTION_IDS.b3WhealPhoto],
      );
      // Unedited prefill keys remain intact
      expect(merged[CHRONIC_B_QUESTION_IDS.b7AtopicDiseases]).toEqual(
        prefillAnswers[CHRONIC_B_QUESTION_IDS.b7AtopicDiseases],
      );
      // Extra draft keys remain intact
      expect(merged[CHRONIC_B_QUESTION_IDS.b2TotalWeeks]).toEqual(
        draftAnswers[CHRONIC_B_QUESTION_IDS.b2TotalWeeks],
      );
    });

    it('returns a shallow clone of prefill when draft is null or undefined', () => {
      const prefillAnswers: Record<string, DynamicFormAnswerValue> = {
        [CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
          answer_value: 'yes',
          answer_text: 'yes',
        },
      };

      const merged = mergePrefillWithDraft(prefillAnswers, null);
      expect(merged).toEqual(prefillAnswers);
      expect(merged).not.toBe(prefillAnswers);
    });

    it('P2-7: matches Vietnamese/uppercase option aliases when prefilling B.7 anaphylaxis', () => {
      const template: Template = {
        id: 'tmpl-chronic',
        name: 'Mày đay mạn tính',
        version: '1.0',
        sections: [
          {
            id: 'cb-sec-b7',
            title: 'B.7',
            order: 7,
            filled_by: 'patient',
            is_required: false,
            questions: [
              {
                id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
                section_id: 'cb-sec-b7',
                question_text: 'Đã từng bị phản vệ?',
                question_type: 'radio',
                is_required: true,
                allow_image: false,
                order: 1,
                options: [
                  {
                    id: 'opt-co',
                    option_label: 'Có',
                    option_value: 'co',
                    order: 1,
                    trigger_image_upload: false,
                  },
                  {
                    id: 'opt-khong',
                    option_label: 'Không',
                    option_value: 'khong',
                    order: 2,
                    trigger_image_upload: false,
                  },
                ],
              },
            ],
          },
        ],
      };
      const session: PatientScreeningSession = {
        userId: 'pat-94',
        allergyTriggers: {
          ...createEmptyAllergyTriggersDraft(),
          hasAnaphylaxisHistory: 'yes',
        },
        updatedAt: '2026-12-28T00:00:00.000Z',
      };
      const res = buildScreeningPrefillAnswers(session, template);
      expect(res.prefilledQuestionIds).toContain(
        CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
      );
      expect(
        res.answers[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]
          ?.question_option_id,
      ).toBe('opt-co');
    });
  });
});
