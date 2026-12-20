import type {
  DynamicFormAnswerValue,
  Template,
  TemplateQuestion,
} from '../../../src/contracts/template.contract';
import {
  isValidFiniteNumber,
  isValidIsoDate,
  validateForm,
  validateQuestion,
} from '../../../src/features/dynamic-form/engine/formValidator';
import {
  CHRONIC_B_MANIFESTATION_VALUES,
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';

describe('formValidator', () => {
  it('validates ISO dates and finite numbers accurately (AC4)', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('28-02-2026')).toBe(false);

    expect(isValidFiniteNumber('42')).toBe(true);
    expect(isValidFiniteNumber('3.5')).toBe(true);
    expect(isValidFiniteNumber('')).toBe(false);
    expect(isValidFiniteNumber('abc')).toBe(false);

    const dateQuestion: TemplateQuestion = {
      id: 'q-date',
      question_text: 'Ngày',
      question_type: 'date',
      allow_image: false,
      is_required: true,
    };
    expect(validateQuestion(dateQuestion, undefined).valid).toBe(false);
    expect(
      validateQuestion(dateQuestion, {
        question_id: 'q-date',
        answer_text: '2026-02-30',
      }).code,
    ).toBe('1004');
    expect(
      validateQuestion(dateQuestion, {
        question_id: 'q-date',
        answer_text: '2026-05-10',
      }).valid,
    ).toBe(true);

    const numQuestion: TemplateQuestion = {
      id: 'q-num',
      question_text: 'Số ngày',
      question_type: 'number',
      allow_image: false,
      is_required: false,
    };
    expect(validateQuestion(numQuestion, undefined).valid).toBe(true);
    expect(
      validateQuestion(numQuestion, {
        question_id: 'q-num',
        answer_text: 'not-a-number',
      }).code,
    ).toBe('1004');
  });

  it('enforces trigger_image_upload and max_images 1008 limit (AC2)', () => {
    const radioTrigger: TemplateQuestion = {
      id: 'q-radio',
      question_text: 'Nổi mẩn?',
      question_type: 'radio',
      allow_image: true,
      is_required: true,
      max_images: 1,
      options: [
        {
          id: 'opt-yes',
          option_value: 'yes',
          option_label: 'Có',
          trigger_image_upload: true,
        },
        {
          id: 'opt-no',
          option_value: 'no',
          option_label: 'Không',
          trigger_image_upload: false,
        },
      ],
    };

    // Missing selection
    expect(validateQuestion(radioTrigger, undefined).code).toBe('1002');

    // Selected 'yes' (trigger_image_upload = true) without attachment
    expect(
      validateQuestion(radioTrigger, {
        question_id: 'q-radio',
        answer_value: 'yes',
        attachments: [],
      }).code,
    ).toBe('1002');

    // Selected 'yes' with 1 attachment -> valid
    expect(
      validateQuestion(radioTrigger, {
        question_id: 'q-radio',
        answer_value: 'yes',
        attachments: [{ id: 'a1', file_url: 'https://cdn/1.jpg' }],
      }).valid,
    ).toBe(true);

    // Exceeds max_images -> code 1008
    expect(
      validateQuestion(radioTrigger, {
        question_id: 'q-radio',
        answer_value: 'yes',
        attachments: [
          { id: 'a1', file_url: 'https://cdn/1.jpg' },
          { id: 'a2', file_url: 'https://cdn/2.jpg' },
        ],
      }).code,
    ).toBe('1008');

    // Selected 'no' without attachment -> valid
    expect(
      validateQuestion(radioTrigger, {
        question_id: 'q-radio',
        answer_value: 'no',
      }).valid,
    ).toBe(true);
  });

  it('validates checkbox, image_upload, and skips hidden questions / read-only sections', () => {
    const template: Template = {
      id: 't1',
      name: 'T1',
      sections: [
        {
          id: 's-pat',
          title: 'Patient',
          filled_by: 'patient',
          order: 1,
          is_required: true,
          questions: [
            {
              id: 'q-chk',
              question_text: 'Triggers',
              question_type: 'checkbox',
              allow_image: false,
              is_required: true,
              options: [
                {
                  id: 'o1',
                  option_value: 'food',
                  option_label: 'Food',
                  trigger_image_upload: false,
                },
              ],
            },
            {
              id: 'q-hidden',
              question_text: 'Hidden required',
              question_type: 'text',
              allow_image: false,
              is_required: true,
              parent_question_id: 'q-chk',
              show_if_answer: 'drug',
            },
          ],
        },
        {
          id: 's-doc',
          title: 'Doctor',
          filled_by: 'doctor',
          order: 2,
          is_required: true,
          questions: [
            {
              id: 'q-img',
              question_text: 'Photo',
              question_type: 'image_upload',
              allow_image: true,
              is_required: true,
            },
          ],
        },
      ],
    };

    const answers: Record<string, DynamicFormAnswerValue> = {
      'q-chk': {
        question_id: 'q-chk',
        answer_value: JSON.stringify(['food']),
      },
    };

    // Patient: q-chk is valid, q-hidden is hidden (skipped), s-doc is filtered out
    const patResult = validateForm(template, answers, 'patient');
    expect(patResult.isValid).toBe(true);

    // Doctor: s-pat is read-only (skipped), s-doc has missing required q-img
    const docResult = validateForm(template, {}, 'doctor');
    expect(docResult.isValid).toBe(false);
    expect(docResult.firstInvalidSectionIndex).toBe(1);
    expect(docResult.errors['q-img']).toBeTruthy();

    // Doctor with allowEditPatientSections=true validates s-pat as well
    const docEditPatientResult = validateForm(
      template,
      {},
      'doctor',
      false,
      true,
    );
    expect(docEditPatientResult.isValid).toBe(false);
    expect(docEditPatientResult.firstInvalidSectionIndex).toBe(0);
    expect(docEditPatientResult.errors['q-chk']).toBeTruthy();
    expect(docEditPatientResult.errors['q-img']).toBeTruthy();

    const docEditPatientValid = validateForm(
      template,
      {
        ...answers,
        'q-img': {
          question_id: 'q-img',
          attachments: [{ id: 'a1', file_url: 'https://cdn/1.jpg' }],
        },
      },
      'doctor',
      false,
      true,
    );
    expect(docEditPatientValid.isValid).toBe(true);
  });

  it('skips required validation inside hidden sections and indexes firstInvalidSectionIndex against visible sections', () => {
    const baseAnswers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b1OnsetDate]: {
        question_id: CHRONIC_B_QUESTION_IDS.b1OnsetDate,
        answer_value: '2026-10-01',
      },
      [CHRONIC_B_QUESTION_IDS.b1TotalWeeks]: {
        question_id: CHRONIC_B_QUESTION_IDS.b1TotalWeeks,
        answer_value: '10',
      },
      [CHRONIC_B_QUESTION_IDS.b1EpisodePattern]: {
        question_id: CHRONIC_B_QUESTION_IDS.b1EpisodePattern,
        answer_value: 'daily',
      },
      [CHRONIC_B_QUESTION_IDS.b2Manifestation]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
        answer_value: CHRONIC_B_MANIFESTATION_VALUES.angioedemaOnly,
      },
      [CHRONIC_B_QUESTION_IDS.b2OnsetTriggerType]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2OnsetTriggerType,
        answer_value: 'spontaneous',
      },
      [CHRONIC_B_QUESTION_IDS.b2SymptomFrequency]: {
        question_id: CHRONIC_B_QUESTION_IDS.b2SymptomFrequency,
        answer_value: '4_6_days',
      },
      [CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations]: {
        question_id: CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
        answer_value: JSON.stringify(['lips']),
      },
      [CHRONIC_B_QUESTION_IDS.b4AirwaySymptoms]: {
        question_id: CHRONIC_B_QUESTION_IDS.b4AirwaySymptoms,
        answer_value: JSON.stringify(['none']),
      },
      [CHRONIC_B_QUESTION_IDS.b4EpisodeDuration]: {
        question_id: CHRONIC_B_QUESTION_IDS.b4EpisodeDuration,
        answer_value: 'under_24h',
      },
      [CHRONIC_B_QUESTION_IDS.b4PainBurning]: {
        question_id: CHRONIC_B_QUESTION_IDS.b4PainBurning,
        answer_value: 'tight_painful',
      },
      [CHRONIC_B_QUESTION_IDS.b4EpisodeFrequency]: {
        question_id: CHRONIC_B_QUESTION_IDS.b4EpisodeFrequency,
        answer_value: 'once',
      },
    };

    // B.3 is hidden (angioedema_only), B.7 required fields missing
    // Visible order: B.1(0), B.2(1), B.4(2), B.5(3), B.6(4), B.7(5)
    const missingB7 = validateForm(
      CHRONIC_B_TEMPLATE_FALLBACK,
      baseAnswers,
      'patient',
    );
    expect(missingB7.isValid).toBe(false);
    expect(missingB7.errors[CHRONIC_B_QUESTION_IDS.b3WhealDuration]).toBeUndefined();
    expect(missingB7.errors[CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]).toBeTruthy();
    expect(missingB7.firstInvalidSectionIndex).toBe(5);

    // Fill B.7 required -> valid even though B.3 required questions are empty
    const completeAngioOnly = validateForm(
      CHRONIC_B_TEMPLATE_FALLBACK,
      {
        ...baseAnswers,
        [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
          answer_value: 'no',
        },
        [CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]: {
          question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
          answer_value: 'no',
        },
      },
      'patient',
    );
    expect(completeAngioOnly.isValid).toBe(true);
  });

  it('validates medication_list and repeatable_list allowing photo-only submission', () => {
    const medQuestion: TemplateQuestion = {
      id: 'q-meds',
      question_text: 'Thuốc đã dùng',
      question_type: 'medication_list',
      allow_image: true,
      is_required: true,
    };
    const repeatableQuestion: TemplateQuestion = {
      ...medQuestion,
      id: 'q-repeat',
      question_type: 'repeatable_list',
    };
    const optionalMedQuestion: TemplateQuestion = {
      ...medQuestion,
      id: 'q-meds-opt',
      is_required: false,
    };

    expect(validateQuestion(optionalMedQuestion, undefined)).toEqual({
      valid: true,
    });

    // Required with neither drugName nor photo -> invalid (1002)
    expect(validateQuestion(medQuestion, undefined).code).toBe('1002');
    expect(
      validateQuestion(repeatableQuestion, {
        question_id: 'q-repeat',
        answer_value: JSON.stringify([
          {
            id: 'med-1',
            drugName: '   ',
            dosage: '1 viên',
            duration: '3 ngày',
            adherence: 'regular',
            response: 'partial',
          },
        ]),
        attachments: [],
      }).code,
    ).toBe('1002');

    // Required with drugName -> valid
    expect(
      validateQuestion(medQuestion, {
        question_id: 'q-meds',
        answer_value: JSON.stringify([
          {
            id: 'med-1',
            drugName: 'Fexofenadine 180mg',
            dosage: '1 viên/ngày',
            duration: '1 tháng',
            adherence: 'regular',
            response: 'partial',
          },
        ]),
      }).valid,
    ).toBe(true);

    // Required with photo of drug box only (no typed drug name) -> valid
    expect(
      validateQuestion(medQuestion, {
        question_id: 'q-meds',
        answer_text: '[]',
        attachments: [{ id: 'att-box-1', file_url: 'https://cdn/box.jpg' }],
      }).valid,
    ).toBe(true);

    expect(
      validateQuestion(repeatableQuestion, {
        question_id: 'q-repeat',
        attachments: [{ id: 'att-box-2', file_url: 'https://cdn/box2.jpg' }],
      }).valid,
    ).toBe(true);
  });

  it('validates matrix_cards required and optional states', () => {
    const matrixQuestion: TemplateQuestion = {
      id: 'q-matrix',
      question_text: 'Đặc điểm nốt sẩn',
      question_type: 'matrix_cards',
      allow_image: false,
      is_required: true,
    };
    const optionalMatrixQuestion: TemplateQuestion = {
      ...matrixQuestion,
      id: 'q-matrix-opt',
      is_required: false,
    };

    expect(validateQuestion(optionalMatrixQuestion, undefined)).toEqual({
      valid: true,
    });

    // Required with empty / corrupt / blank cards -> invalid (1002)
    expect(validateQuestion(matrixQuestion, undefined).code).toBe('1002');
    expect(
      validateQuestion(matrixQuestion, {
        question_id: 'q-matrix',
        answer_value: JSON.stringify([
          {
            id: 'matrix-1',
            conditionMode: 'without_medication',
            lesionShape: '  ',
            sizeCategory: '<=5mm',
            durationRange: '',
            timeOfDay: [],
          },
        ]),
      }).code,
    ).toBe('1002');

    // Valid when lesionShape, durationRange, or timeOfDay is filled
    expect(
      validateQuestion(matrixQuestion, {
        question_id: 'q-matrix',
        answer_value: JSON.stringify([
          {
            id: 'matrix-1',
            conditionMode: 'without_medication',
            lesionShape: 'Sẩn phù nhỏ',
            sizeCategory: '<=5mm',
            durationRange: '',
            timeOfDay: [],
          },
        ]),
      }).valid,
    ).toBe(true);

    expect(
      validateQuestion(matrixQuestion, {
        question_id: 'q-matrix',
        answer_text: JSON.stringify([
          {
            id: 'matrix-1',
            conditionMode: 'with_medication',
            lesionShape: '',
            sizeCategory: '>5mm',
            durationRange: '4-8 giờ',
            timeOfDay: [],
          },
        ]),
      }).valid,
    ).toBe(true);

    expect(
      validateQuestion(matrixQuestion, {
        question_id: 'q-matrix',
        answer_value: JSON.stringify([
          {
            id: 'matrix-1',
            conditionMode: 'without_medication',
            lesionShape: '',
            sizeCategory: '<=5mm',
            durationRange: '',
            timeOfDay: ['Đêm'],
          },
        ]),
      }).valid,
    ).toBe(true);
  });
});
