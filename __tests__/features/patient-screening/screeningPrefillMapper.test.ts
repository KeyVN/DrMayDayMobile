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

      // Bug 3.2: initial app allergy screening must NOT prefill B.7 personal history
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy],
      ).toBeUndefined();
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail],
      ).toBeUndefined();
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory],
      ).toBeUndefined();
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail],
      ).toBeUndefined();
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AtopicDiseases],
      ).toBeUndefined();
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail],
      ).toBeUndefined();
    });

    it('maps explicit no when food and medication both deny prior reaction without leaking into B.7', () => {
      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.food.previousSimilarReaction = 'no';
      allergyTriggers.medication.previousSimilarReaction = 'no';
      allergyTriggers.hasAnaphylaxisHistory = 'unknown';

      const result = buildScreeningPrefillAnswers(
        createBaseSession({ allergyTriggers }),
        CHRONIC_B_TEMPLATE_FALLBACK,
      );

      expect(result.prefilledQuestionIds).toEqual([]);
      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy],
      ).toBeUndefined();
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

    it('keeps B.7 atopic diseases unprefilled even for legacy checkbox server templates (Bug 3.2)', () => {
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

      expect(
        result.answers[CHRONIC_B_QUESTION_IDS.b7AtopicDiseases],
      ).toBeUndefined();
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
      expect(res.prefilledQuestionIds).not.toContain(
        CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
      );
      expect(
        res.answers[CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory],
      ).toBeUndefined();
    });

    it('Bug 5: prefills live MAN_TU_KHAI Section S (MAN_S2_*/MAN_S3_*) without leaking into B.7', () => {
      const liveSectionSTemplate: Template = {
        id: 'MAN_TU_KHAI',
        name: 'Bệnh án mày đay mạn tính',
        sections: [
          {
            id: '23',
            title: 'B.7 Tiền sử bản thân',
            filled_by: 'patient',
            order: 7,
            is_required: false,
            questions: [
              {
                id: 'MAN_B7_DI_UNG',
                question_text: 'Dị ứng?',
                question_type: 'radio',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '211',
                    option_label: 'Có',
                    option_value: 'co',
                    trigger_image_upload: false,
                  },
                ],
              },
              {
                id: 'MAN_B7_PHAN_VE',
                question_text: 'Phản vệ?',
                question_type: 'radio',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '215',
                    option_label: 'Có',
                    option_value: 'co',
                    trigger_image_upload: false,
                  },
                ],
              },
            ],
          },
          {
            id: '27',
            title: 'S. Sàng lọc ban đầu (từ app)',
            filled_by: 'patient',
            order: 11,
            is_required: false,
            questions: [
              {
                id: 'MAN_S2_LOAI_TON_THUONG',
                question_text: 'Loại tổn thương',
                question_type: 'radio',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '248',
                    option_label: 'Cả hai',
                    option_value: 'ca_hai',
                    trigger_image_upload: false,
                  },
                ],
              },
              {
                id: 'MAN_S2_THOI_GIAN_TON_TAI',
                question_text: 'Thời gian nốt sẩn',
                question_type: 'radio',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '250',
                    option_label: '1 – 24 giờ',
                    option_value: '1_24h',
                    trigger_image_upload: false,
                  },
                ],
              },
              {
                id: 'MAN_S3_SO_SANH_ANH',
                question_text: 'So sánh ảnh',
                question_type: 'radio',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '254',
                    option_label: 'Lan rộng',
                    option_value: 'lan_rong',
                    trigger_image_upload: false,
                  },
                ],
              },
              {
                id: 'MAN_S3_THUC_AN',
                question_text: 'Thức ăn',
                question_type: 'text',
                allow_image: false,
                is_required: false,
              },
              {
                id: 'MAN_S3_THUC_AN_PU',
                question_text: 'Phản ứng thức ăn',
                question_type: 'radio',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '255',
                    option_label: 'Có',
                    option_value: 'co',
                    trigger_image_upload: false,
                  },
                ],
              },
              {
                id: 'MAN_S3_PHAN_VE',
                question_text: 'Phản vệ',
                question_type: 'radio',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '267',
                    option_label: 'Có',
                    option_value: 'co',
                    trigger_image_upload: false,
                  },
                ],
              },
              {
                id: 'MAN_S3_BENH_NEN',
                question_text: 'Bệnh nền',
                question_type: 'checkbox',
                allow_image: false,
                is_required: false,
                options: [
                  {
                    id: '269',
                    option_label: 'Hen',
                    option_value: 'hen',
                    trigger_image_upload: false,
                  },
                  {
                    id: '271',
                    option_label: 'Viêm mũi',
                    option_value: 'viemmui',
                    trigger_image_upload: false,
                  },
                ],
              },
            ],
          },
        ],
      };

      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.food.suspectedAgent = 'Tôm biển';
      allergyTriggers.food.previousSimilarReaction = 'yes';
      allergyTriggers.hasAnaphylaxisHistory = 'yes';
      allergyTriggers.comorbidities = ['asthma', 'allergic_rhinitis'];

      const res = buildScreeningPrefillAnswers(
        createBaseSession({
          lesionType: 'both',
          whealDuration: '1_24h',
          photoComparison: {
            outcome: 'worsening_rapidly',
            comparedAt: '2027-01-01T00:00:00.000Z',
          },
          allergyTriggers,
        }),
        liveSectionSTemplate,
      );

      expect(res.answers.MAN_S2_LOAI_TON_THUONG?.question_option_id).toBe(
        '248',
      );
      expect(res.answers.MAN_S2_THOI_GIAN_TON_TAI?.question_option_id).toBe(
        '250',
      );
      expect(res.answers.MAN_S3_SO_SANH_ANH?.question_option_id).toBe('254');
      expect(res.answers.MAN_S3_THUC_AN?.answer_text).toBe('Tôm biển');
      expect(res.answers.MAN_S3_THUC_AN_PU?.question_option_id).toBe('255');
      expect(res.answers.MAN_S3_PHAN_VE?.question_option_id).toBe('267');
      expect(res.answers.MAN_S3_BENH_NEN?.answer_value).toBe(
        JSON.stringify(['hen', 'viemmui']),
      );
      expect(res.answers.MAN_B7_DI_UNG).toBeUndefined();
      expect(res.answers.MAN_B7_PHAN_VE).toBeUndefined();
    });
  });
});
