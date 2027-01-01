import type { MediaAttachment } from '../../../contracts/media.contract';
import {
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

const LIVE_LESION_TYPE_VALUES: Record<string, string> = {
  wheal: 'san_phu',
  angioedema: 'phu_mach',
  both: 'ca_hai',
};

const LIVE_WHEAL_DURATION_VALUES: Record<string, string> = {
  lt_1h: 'duoi_1h',
  '1_24h': '1_24h',
  gt_24h: 'tren_24h',
};

const LIVE_PHOTO_COMPARISON_VALUES: Record<string, string> = {
  better: 'do_hon',
  unchanged: 'khong_doi',
  worsening_rapidly: 'lan_rong',
};

const LIVE_COMORBIDITY_VALUES: Record<string, string> = {
  asthma: 'hen',
  copd: 'copd',
  allergic_rhinitis: 'viemmui',
  cardiovascular: 'timmach',
  recurrent_syncope: 'ngat',
};

const LIVE_ALLERGY_GROUP_QUESTION_IDS: ReadonlyArray<{
  key: AllergyTriggerGroupKey;
  textId: string;
  reactionId: string;
  label: string;
}> = [
  {
    key: 'food',
    textId: 'MAN_S3_THUC_AN',
    reactionId: 'MAN_S3_THUC_AN_PU',
    label: 'Thức ăn nghi ngờ (S.3)',
  },
  {
    key: 'medication',
    textId: 'MAN_S3_THUOC',
    reactionId: 'MAN_S3_THUOC_PU',
    label: 'Thuốc nghi ngờ (S.3)',
  },
  {
    key: 'insect',
    textId: 'MAN_S3_CON_TRUNG',
    reactionId: 'MAN_S3_CON_TRUNG_PU',
    label: 'Côn trùng nghi ngờ (S.3)',
  },
  {
    key: 'other',
    textId: 'MAN_S3_KHAC',
    reactionId: 'MAN_S3_KHAC_PU',
    label: 'Yếu tố khác nghi ngờ (S.3)',
  },
];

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
      : normalizedTarget === 'unknown'
      ? ['unknown', 'khong_ro', 'không rõ']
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

  // Live MAN_TU_KHAI Section S (Step 2 & Step 3.1 screening fields)
  const recordRadioPrefill = (
    questionId: string,
    targetValue: string,
    summaryLabel: string,
  ) => {
    const question = questionsById.get(questionId);
    if (!question) {
      return;
    }
    const matchedOption = findOptionByValue(question, targetValue);
    const resolvedVal = matchedOption?.option_value ?? targetValue;
    recordPrefill(
      questionId,
      {
        question_id: questionId,
        question_option_id: matchedOption?.id ?? null,
        answer_value: resolvedVal,
        answer_text: resolvedVal,
      },
      summaryLabel,
    );
  };

  if (session.lesionType) {
    const liveLesionVal = LIVE_LESION_TYPE_VALUES[session.lesionType];
    if (liveLesionVal) {
      recordRadioPrefill(
        'MAN_S2_LOAI_TON_THUONG',
        liveLesionVal,
        'Loại tổn thương (S.2)',
      );
    }
  }
  if (session.whealDuration) {
    const liveDurationVal = LIVE_WHEAL_DURATION_VALUES[session.whealDuration];
    if (liveDurationVal) {
      recordRadioPrefill(
        'MAN_S2_THOI_GIAN_TON_TAI',
        liveDurationVal,
        'Thời gian nốt sẩn phù (S.2)',
      );
    }
  }
  if (session.photoComparison?.outcome) {
    const liveCompareVal =
      LIVE_PHOTO_COMPARISON_VALUES[session.photoComparison.outcome];
    if (liveCompareVal) {
      recordRadioPrefill(
        'MAN_S3_SO_SANH_ANH',
        liveCompareVal,
        'Đối chiếu ảnh tổn thương (S.3)',
      );
    }
  }

  const allergy = session.allergyTriggers;
  if (!allergy) {
    return { answers, prefilledQuestionIds, summaryLabels };
  }

  // Live MAN_TU_KHAI Section S (Step 3.2 allergy triggers, anaphylaxis, comorbidities)
  for (const groupMeta of LIVE_ALLERGY_GROUP_QUESTION_IDS) {
    const group = allergy[groupMeta.key];
    const trimmedAgent = group.suspectedAgent.trim();
    if (trimmedAgent && questionsById.has(groupMeta.textId)) {
      recordPrefill(
        groupMeta.textId,
        {
          question_id: groupMeta.textId,
          answer_text: trimmedAgent,
          answer_value: trimmedAgent,
        },
        groupMeta.label,
      );
    }
    if (
      group.previousSimilarReaction === 'yes' ||
      group.previousSimilarReaction === 'no' ||
      (group.previousSimilarReaction === 'unknown' && trimmedAgent.length > 0)
    ) {
      recordRadioPrefill(
        groupMeta.reactionId,
        group.previousSimilarReaction,
        groupMeta.label,
      );
    }
  }

  if (
    allergy.hasAnaphylaxisHistory === 'yes' ||
    allergy.hasAnaphylaxisHistory === 'no'
  ) {
    recordRadioPrefill(
      'MAN_S3_PHAN_VE',
      allergy.hasAnaphylaxisHistory,
      'Tiền sử phản vệ (S.3)',
    );
  }

  const liveComorbidityQ = questionsById.get('MAN_S3_BENH_NEN');
  if (liveComorbidityQ && allergy.comorbidities.length > 0) {
    const allowedOptions =
      liveComorbidityQ.options && liveComorbidityQ.options.length > 0
        ? new Set(liveComorbidityQ.options.map(opt => opt.option_value))
        : null;
    const mappedComorbidities: string[] = [];
    for (const key of allergy.comorbidities) {
      const mapped = LIVE_COMORBIDITY_VALUES[key];
      if (!mapped) {
        continue;
      }
      if (allowedOptions && !allowedOptions.has(mapped)) {
        continue;
      }
      if (!mappedComorbidities.includes(mapped)) {
        mappedComorbidities.push(mapped);
      }
    }
    if (mappedComorbidities.length > 0) {
      const serialized = JSON.stringify(mappedComorbidities);
      recordPrefill(
        'MAN_S3_BENH_NEN',
        {
          question_id: 'MAN_S3_BENH_NEN',
          answer_value: serialized,
          answer_text: serialized,
        },
        'Bệnh nền (S.3)',
      );
    }
  }

  // Do not prefill B.7 personal medical history from initial app allergy screening
  // (Bug 3.2: keeps personal history strictly separated from initial screening answers).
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
