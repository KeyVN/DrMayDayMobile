import type { MediaAttachment } from '../../../contracts/media.contract';
import {
  SCREENING_COMORBIDITIES,
  type AllergyTriggerGroupDraft,
  type AllergyTriggerGroupKey,
  type PatientScreeningSession,
  type ScreeningBranchType,
} from '../../../contracts/patientScreening.contract';
import type {
  DynamicFormAnswerValue,
  Template,
  TemplateOption,
  TemplateQuestion,
} from '../../../contracts/template.contract';
import { CHRONIC_B_QUESTION_IDS } from '../../dynamic-form/templates/chronicBTemplateFallback';

export interface ScreeningPrefillResult {
  answers: Record<string, DynamicFormAnswerValue>;
  prefilledQuestionIds: string[];
  summaryLabels: string[];
}

export interface ClassifyTemplateBranchInput {
  template_id?: string | null;
  template_name?: string | null;
  reason?: string | null;
}

const ALLERGY_GROUP_ORDER: ReadonlyArray<AllergyTriggerGroupKey> = [
  'food',
  'medication',
  'insect',
  'other',
];

const ALLERGY_GROUP_LABELS: Record<AllergyTriggerGroupKey, string> = {
  food: 'Thức ăn',
  medication: 'Thuốc',
  insect: 'Côn trùng',
  other: 'Yếu tố khác',
};

const DEFAULT_ATOPIC_DISEASE_KEYS = new Set<string>([
  'asthma',
  'allergic_rhinitis',
  'atopic_dermatitis',
]);

const COMORBIDITY_LABELS = new Map<string, string>(
  SCREENING_COMORBIDITIES.map(item => [item.key, item.label]),
);

function normalizeForMatch(raw?: string | null): string {
  if (!raw) {
    return '';
  }
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

/**
 * Resolves the screening branch (`acute` | `chronic`) from template classification output.
 * Defaults to `'chronic'` when no acute marker is present.
 */
export function resolveBranchTypeFromTemplate(
  template: ClassifyTemplateBranchInput,
): ScreeningBranchType {
  const combined = normalizeForMatch(
    [template.template_id, template.template_name].filter(Boolean).join(' '),
  );
  if (/(?:^|[\s_\-/])(acute|cap)(?:$|[\s_\-/])/.test(combined)) {
    return 'acute';
  }
  return 'chronic';
}

function indexTemplateQuestions(
  template: Template,
): Map<string, TemplateQuestion> {
  const map = new Map<string, TemplateQuestion>();
  for (const section of template.sections ?? []) {
    for (const question of section.questions ?? []) {
      map.set(question.id, question);
    }
  }
  return map;
}

function findOptionByValue(
  question: TemplateQuestion,
  optionValue: string,
): TemplateOption | undefined {
  const normalizedTarget = optionValue.trim().toLowerCase();
  const aliases =
    normalizedTarget === 'yes'
      ? ['yes', 'co', 'có', 'true', '1']
      : normalizedTarget === 'no'
      ? ['no', 'khong', 'không', 'false', '0']
      : [normalizedTarget];
  return question.options?.find(option =>
    aliases.includes(option.option_value.trim().toLowerCase()),
  );
}

function buildScreeningPhotoAttachment(
  session: PatientScreeningSession,
): MediaAttachment | null {
  const photo = session.photoComparison;
  const fileUrl = photo?.newPhotoUri?.trim();
  if (!fileUrl) {
    return null;
  }

  const trimmedAttachmentId = photo?.newAttachmentId?.trim();
  const note = photo?.note?.trim();

  return {
    id: trimmedAttachmentId || 'screening-photo-new',
    ...(trimmedAttachmentId ? { attachment_id: trimmedAttachmentId } : {}),
    file_url: fileUrl,
    media_type: 'image',
    purpose_category: 'lesion',
    file_description: note || 'Ảnh tổn thương chụp từ bước sàng lọc',
    created_at: photo?.comparedAt,
  };
}

function formatTriggerGroupLine(
  groupKey: AllergyTriggerGroupKey,
  group: AllergyTriggerGroupDraft,
): string | null {
  const agent = group.suspectedAgent.trim();
  const duration = group.exposureDuration.trim();
  const hasPrevious = group.previousSimilarReaction === 'yes';

  if (!agent && !duration && !hasPrevious) {
    return null;
  }

  const details: string[] = [];
  if (agent) {
    details.push(agent);
  }
  if (duration) {
    details.push(`sau ${duration}`);
  }
  if (hasPrevious) {
    details.push('từng phản ứng tương tự');
  }

  return `${ALLERGY_GROUP_LABELS[groupKey]}: ${details.join(', ')}`;
}

/**
 * Maps Step 3 patient screening data (`photoComparison`, `allergyTriggers`) into
 * Dynamic Form answers matching `CHRONIC_B_QUESTION_IDS` that actually exist in `template.sections`.
 */
export function buildScreeningPrefillAnswers(
  session: PatientScreeningSession | null,
  template: Template,
): ScreeningPrefillResult {
  const answers: Record<string, DynamicFormAnswerValue> = {};
  const prefilledQuestionIds: string[] = [];
  const summaryLabels: string[] = [];

  if (!session) {
    return { answers, prefilledQuestionIds, summaryLabels };
  }

  const questionsById = indexTemplateQuestions(template);
  if (questionsById.size === 0) {
    return { answers, prefilledQuestionIds, summaryLabels };
  }

  const recordPrefill = (
    questionId: string,
    value: DynamicFormAnswerValue,
    summaryLabel: string,
  ) => {
    answers[questionId] = value;
    prefilledQuestionIds.push(questionId);
    summaryLabels.push(summaryLabel);
  };

  // B.3 & B.4 photos from Step 3.1 photo comparison
  const photoAttachment = buildScreeningPhotoAttachment(session);
  if (photoAttachment) {
    const b3PhotoId = CHRONIC_B_QUESTION_IDS.b3WhealPhoto;
    if (questionsById.has(b3PhotoId)) {
      recordPrefill(
        b3PhotoId,
        {
          question_id: b3PhotoId,
          attachments: [{ ...photoAttachment }],
        },
        'Ảnh sẩn phù (B.3)',
      );
    }

    const b4PhotoId = CHRONIC_B_QUESTION_IDS.b4AngioedemaPhoto;
    if (questionsById.has(b4PhotoId)) {
      recordPrefill(
        b4PhotoId,
        {
          question_id: b4PhotoId,
          attachments: [{ ...photoAttachment }],
        },
        'Ảnh phù mạch (B.4)',
      );
    }
  }

  const allergy = session.allergyTriggers;
  if (!allergy) {
    return { answers, prefilledQuestionIds, summaryLabels };
  }

  // B.7 drug / food allergy + detail (preserving all 4 Step 3 trigger groups when positive)
  const food = allergy.food;
  const medication = allergy.medication;
  const foodOrMedPositive = Boolean(
    food.suspectedAgent.trim() ||
      food.previousSimilarReaction === 'yes' ||
      medication.suspectedAgent.trim() ||
      medication.previousSimilarReaction === 'yes',
  );
  const foodAndMedExplicitNo =
    !foodOrMedPositive &&
    food.previousSimilarReaction === 'no' &&
    medication.previousSimilarReaction === 'no';

  const b7AllergyId = CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy;
  const b7AllergyQuestion = questionsById.get(b7AllergyId);
  if (b7AllergyQuestion && (foodOrMedPositive || foodAndMedExplicitNo)) {
    const allergyValue = foodOrMedPositive ? 'yes' : 'no';
    const matchedOption = findOptionByValue(b7AllergyQuestion, allergyValue);
    recordPrefill(
      b7AllergyId,
      {
        question_id: b7AllergyId,
        question_option_id: matchedOption?.id ?? null,
        answer_value: allergyValue,
        answer_text: allergyValue,
      },
      'Tiền sử dị ứng (B.7)',
    );
  }

  const b7DetailId = CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail;
  if (foodOrMedPositive && questionsById.has(b7DetailId)) {
    const detailLines = ALLERGY_GROUP_ORDER.map(key =>
      formatTriggerGroupLine(key, allergy[key]),
    ).filter((line): line is string => line !== null);

    if (detailLines.length > 0) {
      const joined = detailLines.join('; ');
      recordPrefill(
        b7DetailId,
        {
          question_id: b7DetailId,
          answer_text: joined,
          answer_value: joined,
        },
        'Chi tiết dị nguyên (B.7)',
      );
    }
  }

  // B.7 anaphylaxis history + detail
  const b7AnaphylaxisId = CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory;
  const b7AnaphylaxisQuestion = questionsById.get(b7AnaphylaxisId);
  if (
    b7AnaphylaxisQuestion &&
    (allergy.hasAnaphylaxisHistory === 'yes' ||
      allergy.hasAnaphylaxisHistory === 'no')
  ) {
    const matchedOption = findOptionByValue(
      b7AnaphylaxisQuestion,
      allergy.hasAnaphylaxisHistory,
    );
    recordPrefill(
      b7AnaphylaxisId,
      {
        question_id: b7AnaphylaxisId,
        question_option_id: matchedOption?.id ?? null,
        answer_value: allergy.hasAnaphylaxisHistory,
        answer_text: allergy.hasAnaphylaxisHistory,
      },
      'Tiền sử phản vệ (B.7)',
    );
  }

  const b7AnaphylaxisDetailId =
    CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail;
  const anaphylaxisDetail = allergy.anaphylaxisTriggerDetail.trim();
  if (
    allergy.hasAnaphylaxisHistory === 'yes' &&
    anaphylaxisDetail &&
    questionsById.has(b7AnaphylaxisDetailId)
  ) {
    recordPrefill(
      b7AnaphylaxisDetailId,
      {
        question_id: b7AnaphylaxisDetailId,
        answer_text: anaphylaxisDetail,
        answer_value: anaphylaxisDetail,
      },
      'Chi tiết phản vệ (B.7)',
    );
  }

  // B.7 atopic diseases (radio Có/Không/Không rõ + detail for Slide 10–14;
  // keeps checkbox JSON array compatibility for legacy/server checkbox templates)
  const b7AtopicId = CHRONIC_B_QUESTION_IDS.b7AtopicDiseases;
  const b7AtopicQuestion = questionsById.get(b7AtopicId);
  if (b7AtopicQuestion && allergy.comorbidities.length > 0) {
    if (b7AtopicQuestion.question_type === 'checkbox') {
      const allowedValues =
        b7AtopicQuestion.options && b7AtopicQuestion.options.length > 0
          ? new Set(b7AtopicQuestion.options.map(option => option.option_value))
          : DEFAULT_ATOPIC_DISEASE_KEYS;

      const matchedAtopic: string[] = [];
      for (const key of allergy.comorbidities) {
        if (allowedValues.has(key) && !matchedAtopic.includes(key)) {
          matchedAtopic.push(key);
        }
      }

      if (matchedAtopic.length > 0) {
        const serialized = JSON.stringify(matchedAtopic);
        recordPrefill(
          b7AtopicId,
          {
            question_id: b7AtopicId,
            answer_value: serialized,
            answer_text: serialized,
          },
          'Bệnh lý cơ địa (B.7)',
        );
      }
    } else {
      const matchedAtopic: string[] = [];
      for (const key of allergy.comorbidities) {
        if (
          DEFAULT_ATOPIC_DISEASE_KEYS.has(key) &&
          !matchedAtopic.includes(key)
        ) {
          matchedAtopic.push(key);
        }
      }

      if (matchedAtopic.length > 0) {
        const matchedOption = findOptionByValue(b7AtopicQuestion, 'yes');
        recordPrefill(
          b7AtopicId,
          {
            question_id: b7AtopicId,
            question_option_id: matchedOption?.id ?? null,
            answer_value: 'yes',
            answer_text: 'yes',
          },
          'Bệnh lý cơ địa (B.7)',
        );

        const b7AtopicDetailId = CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail;
        if (questionsById.has(b7AtopicDetailId)) {
          const detailText = matchedAtopic
            .map(key => COMORBIDITY_LABELS.get(key) ?? key)
            .join(', ');
          recordPrefill(
            b7AtopicDetailId,
            {
              question_id: b7AtopicDetailId,
              answer_text: detailText,
              answer_value: detailText,
            },
            'Chi tiết bệnh lý cơ địa (B.7)',
          );
        }
      }
    }
  }

  return {
    answers,
    prefilledQuestionIds,
    summaryLabels,
  };
}

/**
 * Merges Step 3 prefill answers with an existing MMKV form draft.
 * Invariant: every answer already edited by the patient in `draftAnswers` always wins over `prefillAnswers`.
 */
export function mergePrefillWithDraft(
  prefillAnswers: Record<string, DynamicFormAnswerValue>,
  draftAnswers?: Record<string, DynamicFormAnswerValue> | null,
): Record<string, DynamicFormAnswerValue> {
  const merged: Record<string, DynamicFormAnswerValue> = { ...prefillAnswers };
  if (!draftAnswers) {
    return merged;
  }

  for (const [questionId, draftValue] of Object.entries(draftAnswers)) {
    if (draftValue !== undefined) {
      merged[questionId] = draftValue;
    }
  }

  return merged;
}
