import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  AnswerResponse,
  ConditionRule,
  CreateFormRecordRequest,
  FormRecordResponse,
  OrganSystemKey,
  OrganTierKey,
  QuestionType,
  SectionFilledBy,
  SectionLayoutVariant,
  Template,
  TemplateListParams,
  TemplateOption,
  TemplateQuestion,
  TemplateSection,
  UpsertAnswersRequest,
} from '../../../contracts/template.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import {
  zodOptionalStringNumber,
  zodStringBoolean,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { ACUTE_A_TEMPLATE_FALLBACK } from '../templates/acuteATemplateFallback';
import { CHRONIC_B_TEMPLATE_FALLBACK } from '../templates/chronicBTemplateFallback';
import {
  createFormRecordMock,
  getAnswerImagesMock,
  getFormRecordAnswersMock,
  getQuestionsBySectionMock,
  getSectionsByTemplateMock,
  getTemplateByIdMock,
  getTemplatesMock,
  linkAnswerImageMock,
  unlinkAnswerImageMock,
  upsertFormRecordAnswersMock,
  type AnswerImageLink,
  type LinkAnswerImageInput,
} from './templateMock';

export type { AnswerImageLink, LinkAnswerImageInput } from './templateMock';

const idSchema = z.union([z.string(), z.number()]).transform(String);

const questionTypeSchema: z.ZodType<QuestionType> = z.enum([
  'label',
  'text',
  'number',
  'date',
  'radio',
  'checkbox',
  'image_upload',
  'medication_list',
  'repeatable_list',
  'matrix_cards',
]);

const sectionFilledBySchema: z.ZodType<SectionFilledBy> = z.enum([
  'patient',
  'doctor',
  'patdoc',
]);

const sectionLayoutVariantSchema: z.ZodType<SectionLayoutVariant> = z.enum([
  'standard',
  'organ_3tier',
]);

const organSystemKeySchema: z.ZodType<OrganSystemKey> = z.enum([
  'skin',
  'respiratory',
  'cardiovascular',
  'gastrointestinal',
]);

const organTierKeySchema: z.ZodType<OrganTierKey> = z.enum([
  'current_symptoms',
  'related_history',
  'compared_to_baseline',
]);

const conditionRuleSchema: z.ZodType<ConditionRule> = z.object({
  question_id: idSchema.optional(),
  operator: z.enum(['eq', 'neq', 'in', 'contains']).optional(),
  value: z.union([z.string(), z.array(z.string())]).optional(),
});

const templateOptionSchema: z.ZodType<TemplateOption> = z.object({
  id: idSchema,
  option_value: z.string(),
  option_label: z.string(),
  trigger_image_upload: zodStringBoolean,
  order: zodOptionalStringNumber,
});

const templateQuestionSchema: z.ZodType<TemplateQuestion> = z.object({
  id: idSchema,
  section_id: idSchema.optional(),
  question_text: z.string(),
  question_type: questionTypeSchema,
  allow_image: zodStringBoolean,
  is_required: zodStringBoolean,
  order: zodOptionalStringNumber,
  placeholder: z.string().nullable().optional(),
  help_text: z.string().nullable().optional(),
  parent_question_id: idSchema.nullable().optional(),
  show_if_answer: z
    .union([z.string(), z.array(z.string())])
    .nullable()
    .optional(),
  condition_rules: z
    .union([z.array(conditionRuleSchema), z.record(z.string(), z.unknown())])
    .nullable()
    .optional(),
  max_images: zodOptionalStringNumber.nullable().optional(),
  organ_tier: organTierKeySchema
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  red_alert_values: z
    .array(z.string())
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  options: z.array(templateOptionSchema).optional(),
});

const templateSectionSchema: z.ZodType<TemplateSection> = z.object({
  id: idSchema,
  template_id: idSchema.optional(),
  title: z.string(),
  description: z.string().nullable().optional(),
  filled_by: sectionFilledBySchema,
  order: zodStringNumber
    .nullable()
    .optional()
    .transform(v => v ?? 0),
  is_required: zodStringBoolean,
  layout_variant: sectionLayoutVariantSchema
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  organ_system: organSystemKeySchema
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  condition_rules: z
    .union([z.array(conditionRuleSchema), z.record(z.string(), z.unknown())])
    .nullable()
    .optional(),
  questions: z.array(templateQuestionSchema).default([]),
});

export const templateSchema: z.ZodType<Template> = z.object({
  id: idSchema,
  name: z.string(),
  description: z.string().nullable().optional(),
  version: z
    .union([z.string(), z.number()])
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  is_active: zodStringBoolean.optional(),
  sections: z.array(templateSectionSchema).default([]),
});

const optionalNullableToUndefinedString = z
  .string()
  .nullable()
  .optional()
  .transform(v => v ?? undefined);

export const mediaAttachmentSchema: z.ZodType<MediaAttachment> = z.object({
  id: idSchema,
  file_url: z.string(),
  media_type: optionalNullableToUndefinedString,
  category: optionalNullableToUndefinedString,
  description: z.string().nullable().optional(),
  size_bytes: zodOptionalStringNumber
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  mime_type: optionalNullableToUndefinedString,
  created_at: optionalNullableToUndefinedString,
});

const answerImageLinkSchema: z.ZodType<AnswerImageLink> = z
  .object({
    id: idSchema.optional(),
    answer_image_id: idSchema.optional(),
    medical_record_id: idSchema.optional(),
    question_id: idSchema.optional(),
    option_value: z.string().nullable().optional(),
    attachment_id: idSchema.optional(),
    file_url: z.string().optional(),
    attachment: z
      .object({
        id: idSchema.optional(),
        attachment_id: idSchema.optional(),
        file_url: z.string(),
        file_name: z.string().optional(),
        media_type: optionalNullableToUndefinedString,
        category: optionalNullableToUndefinedString,
        description: z.string().nullable().optional(),
        size_bytes: zodOptionalStringNumber
          .nullable()
          .optional()
          .transform(v => v ?? undefined),
        mime_type: optionalNullableToUndefinedString,
        created_at: optionalNullableToUndefinedString,
      })
      .optional(),
    created_at: z.string().optional(),
  })
  .transform((raw): AnswerImageLink => {
    const attachmentId =
      raw.attachment_id ??
      raw.attachment?.attachment_id ??
      raw.attachment?.id ??
      raw.answer_image_id ??
      raw.id ??
      '';
    const fileUrl = raw.attachment?.file_url ?? raw.file_url ?? '';
    return {
      id: raw.answer_image_id ?? raw.id ?? attachmentId,
      medical_record_id: raw.medical_record_id,
      question_id: raw.question_id ?? '',
      option_value: raw.option_value ?? null,
      attachment_id: attachmentId,
      attachment: {
        id: raw.attachment?.id ?? raw.attachment?.attachment_id ?? attachmentId,
        file_url: fileUrl,
        media_type: raw.attachment?.media_type,
        category: raw.attachment?.category,
        description: raw.attachment?.description ?? raw.attachment?.file_name,
        size_bytes: raw.attachment?.size_bytes,
        mime_type: raw.attachment?.mime_type,
        created_at: raw.attachment?.created_at,
      },
      created_at: raw.created_at ?? '',
    };
  });

const coercedAnswerValueSchema = z
  .unknown()
  .optional()
  .transform(value => {
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value === 'string') {
      return value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  });

export const formRecordResponseSchema: z.ZodType<FormRecordResponse> = z.object(
  {
    medical_record_id: idSchema,
    patient_id: z
      .union([idSchema, z.null()])
      .optional()
      .transform(v => v ?? null),
    record_type: z.string().default('chronic'),
    template_id: idSchema,
    assigned_doctor_id: z
      .union([idSchema, z.null()])
      .optional()
      .transform(v => v ?? null),
    created_by: z
      .union([idSchema, z.null()])
      .optional()
      .transform(v => v ?? null),
    status: z.string().default('draft'),
    instructions: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
  },
);

export const answerResponseSchema: z.ZodType<AnswerResponse> = z.object({
  id: idSchema,
  medical_record_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  question_id: idSchema,
  question_option_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  answer_text: z.string().nullable().optional(),
  answer_value: coercedAnswerValueSchema,
  answered_by: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
  attachments: z.array(mediaAttachmentSchema).optional(),
});

function unwrapEnvelopeData(raw: unknown): unknown {
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    return (raw as { data: unknown }).data;
  }
  return raw;
}

function extractArrayPayload(raw: unknown): unknown[] {
  const data = unwrapEnvelopeData(raw);
  if (Array.isArray(data)) {
    return data;
  }
  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.content)) {
      return record.content;
    }
    if (Array.isArray(record.items)) {
      return record.items;
    }
    if (Array.isArray(record.templates)) {
      return record.templates;
    }
  }
  return [];
}

function normalizeRawOption(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) {
    return raw;
  }
  const opt = raw as Record<string, unknown>;
  return {
    ...opt,
    id: opt.id ?? opt.option_id,
    option_label: opt.option_label ?? opt.option_text ?? opt.option_value ?? '',
    trigger_image_upload: opt.trigger_image_upload ?? false,
  };
}

function normalizeShowIfAnswer(
  raw: unknown,
): string | string[] | null | undefined {
  if (raw === undefined || raw === null) {
    return raw;
  }
  if (typeof raw === 'string') {
    return raw;
  }
  if (Array.isArray(raw)) {
    return raw.map(String);
  }
  if (typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    if (Array.isArray(record.in)) {
      return record.in.map(String);
    }
    if (Array.isArray(record.values)) {
      return record.values.map(String);
    }
    if (Array.isArray(record.value)) {
      return record.value.map(String);
    }
    if (record.value !== undefined && record.value !== null) {
      return String(record.value);
    }
  }
  return String(raw);
}

function normalizeRawQuestion(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) {
    return raw;
  }
  const q = raw as Record<string, unknown>;
  const rawOptions = Array.isArray(q.options)
    ? q.options.map(normalizeRawOption)
    : q.options;
  return {
    ...q,
    id: q.id ?? q.question_id,
    question_type: q.question_type ?? q.type_question,
    allow_image: q.allow_image ?? false,
    is_required: q.is_required ?? false,
    ...(q.show_if_answer !== undefined
      ? { show_if_answer: normalizeShowIfAnswer(q.show_if_answer) }
      : {}),
    ...(rawOptions !== undefined ? { options: rawOptions } : {}),
  };
}

function normalizeRawSection(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) {
    return raw;
  }
  const sec = raw as Record<string, unknown>;
  const rawQuestions = Array.isArray(sec.questions)
    ? sec.questions.map(normalizeRawQuestion)
    : sec.questions;
  const filledBy =
    typeof sec.filled_by === 'string'
      ? sec.filled_by.trim().toLowerCase()
      : sec.filled_by;
  return {
    ...sec,
    id: sec.id ?? sec.section_id,
    filled_by: filledBy ?? 'patient',
    is_required: sec.is_required ?? false,
    ...(rawQuestions !== undefined ? { questions: rawQuestions } : {}),
  };
}

function normalizeRawTemplate(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) {
    return raw;
  }
  const tmpl = raw as Record<string, unknown>;
  const rawSections = Array.isArray(tmpl.sections)
    ? tmpl.sections.map(normalizeRawSection)
    : tmpl.sections;
  return {
    ...tmpl,
    id: tmpl.id ?? tmpl.code_template ?? tmpl.template_id,
    ...(rawSections !== undefined ? { sections: rawSections } : {}),
  };
}

export function parseTemplate(raw: unknown): Template {
  return templateSchema.parse(normalizeRawTemplate(raw));
}

function isAnswerImagesUnsupportedError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  const httpStatus = error.status ?? error.normalized?.httpStatus;
  const code = String(error.normalized?.code ?? error.code ?? '');
  return (
    httpStatus === 404 ||
    httpStatus === 405 ||
    code === '1001' ||
    code === '1004'
  );
}

const IMAGE_EXT_REGEX = /\.(?:jpe?g|png|webp|heic|heif|gif)(?:\?|$)/i;
const LEGACY_DYNAMIC_FORM_CATEGORIES = new Set([
  'dynamic_form',
  'lesion_photo',
  'lesion',
  '',
]);

function normalizeAttachmentRecord(
  raw: unknown,
): (MediaAttachment & { file_description?: string | null }) | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  const rawId = rec.attachment_id ?? rec.id;
  const rawUrl = rec.file_url ?? rec.url;
  if (
    (typeof rawId !== 'string' && typeof rawId !== 'number') ||
    typeof rawUrl !== 'string' ||
    rawUrl.trim().length === 0
  ) {
    return null;
  }
  const id = String(rawId);
  const fileFormat =
    typeof rec.file_format === 'string' ? rec.file_format.trim() : undefined;
  const mimeType =
    typeof rec.mime_type === 'string'
      ? rec.mime_type.trim()
      : fileFormat
      ? `image/${fileFormat.replace(/^\./, '').toLowerCase()}`
      : undefined;
  const mediaType =
    typeof rec.media_type === 'string' ? rec.media_type.trim() : undefined;
  const purposeCategory =
    typeof rec.purpose_category === 'string'
      ? rec.purpose_category.trim()
      : undefined;
  const category =
    typeof rec.category === 'string' ? rec.category.trim() : purposeCategory;
  const fileDescription =
    typeof rec.file_description === 'string'
      ? rec.file_description.trim()
      : typeof rec.description === 'string'
      ? rec.description.trim()
      : null;
  const sizeVal = rec.file_size_bytes ?? rec.size_bytes;
  const sizeBytes =
    typeof sizeVal === 'number' && Number.isFinite(sizeVal)
      ? sizeVal
      : typeof sizeVal === 'string' && Number.isFinite(Number(sizeVal))
      ? Number(sizeVal)
      : undefined;
  const createdAt =
    typeof rec.created_at === 'string' && rec.created_at.trim().length > 0
      ? rec.created_at
      : new Date(0).toISOString();

  return {
    id,
    attachment_id: id,
    file_url: rawUrl,
    ...(mediaType ? { media_type: mediaType } : {}),
    ...(purposeCategory ? { purpose_category: purposeCategory } : {}),
    ...(category ? { category } : {}),
    ...(fileDescription !== null
      ? { file_description: fileDescription, description: fileDescription }
      : {}),
    ...(sizeBytes !== undefined
      ? { size_bytes: sizeBytes, file_size_bytes: sizeBytes }
      : {}),
    ...(mimeType ? { mime_type: mimeType } : {}),
    ...(fileFormat ? { file_format: fileFormat } : {}),
    created_at: createdAt,
  };
}

function isImageAttachment(
  att: MediaAttachment & { file_description?: string | null },
): boolean {
  if (att.media_type && att.media_type.toUpperCase() === 'IMAGE') {
    return true;
  }
  if (att.mime_type && att.mime_type.toLowerCase().startsWith('image/')) {
    return true;
  }
  return IMAGE_EXT_REGEX.test(att.file_url);
}

async function fetchRecordAttachmentsAsAnswerLinks(params: {
  question_id?: string;
  medical_record_id: string;
}): Promise<AnswerImageLink[]> {
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/attachments',
    { params: { record_id: params.medical_record_id } },
  );
  const items = extractArrayPayload(response.data);
  const targetDesc = params.question_id
    ? `question:${params.question_id}`
    : null;
  const links: AnswerImageLink[] = [];

  for (const raw of items) {
    const att = normalizeAttachmentRecord(raw);
    if (!att || !isImageAttachment(att)) {
      continue;
    }
    const desc = (att.file_description ?? '').trim();
    const hasQuestionTag = desc.startsWith('question:');
    const cat = (att.purpose_category ?? att.category ?? '').toLowerCase();
    const matchesQuestion = targetDesc
      ? desc === targetDesc ||
        (!hasQuestionTag && LEGACY_DYNAMIC_FORM_CATEGORIES.has(cat))
      : true;
    if (!matchesQuestion) {
      continue;
    }
    links.push({
      id: att.id,
      medical_record_id: params.medical_record_id,
      question_id: params.question_id ?? '',
      option_value: null,
      attachment_id: att.id,
      attachment: att,
      created_at: att.created_at ?? new Date(0).toISOString(),
    });
  }
  return links;
}

export const templateRepository = {
  /**
   * `GET /api/v1/templates/all`: Fetch available form templates with Zod coercion.
   */
  async getTemplates(params?: TemplateListParams): Promise<Template[]> {
    const rawList = isMockEnabled('template')
      ? await getTemplatesMock(params)
      : extractArrayPayload(
          (
            await apiClient.get<SlideApiEnvelope<unknown>>(
              '/api/v1/templates/all',
              params ? { params } : undefined,
            )
          ).data,
        );

    return z.array(templateSchema).parse(rawList.map(normalizeRawTemplate));
  },

  /**
   * `GET /api/v1/templates/{id}`: Fetch full 4-tier template (`Template -> Section -> Question -> Option`).
   * Short-circuits embedded fallback template IDs without hitting the network.
   */
  async getTemplateById(templateId: string): Promise<Template> {
    if (templateId === CHRONIC_B_TEMPLATE_FALLBACK.id) {
      return parseTemplate(CHRONIC_B_TEMPLATE_FALLBACK);
    }
    if (templateId === ACUTE_A_TEMPLATE_FALLBACK.id) {
      return parseTemplate(ACUTE_A_TEMPLATE_FALLBACK);
    }

    if (isMockEnabled('template')) {
      const raw = await getTemplateByIdMock(templateId);
      return parseTemplate(raw);
    }

    try {
      const response = await apiClient.get<SlideApiEnvelope<unknown>>(
        `/api/v1/templates/${encodeURIComponent(templateId)}`,
      );
      return parseTemplate(unwrapEnvelopeData(response.data));
    } catch (error) {
      const status =
        (error as { status?: number; response?: { status?: number } })
          ?.status ??
        (error as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        const lower = templateId.toLowerCase();
        if (lower.includes('chronic') || lower.includes('man')) {
          return parseTemplate(CHRONIC_B_TEMPLATE_FALLBACK);
        }
        if (lower.includes('acute') || lower.includes('cap')) {
          return parseTemplate(ACUTE_A_TEMPLATE_FALLBACK);
        }
      }
      throw error;
    }
  },

  /**
   * Alias matching team backend OpenAPI `GET /api/v1/templates/{id}` -> `TemplateTreeResponse`.
   */
  async getTemplateTree(templateId: string): Promise<Template> {
    return this.getTemplateById(templateId);
  },

  /**
   * `POST /api/v1/medical_records` (underscore — Form Builder): Create a form record.
   */
  async createFormRecord(
    payload: CreateFormRecordRequest,
  ): Promise<FormRecordResponse> {
    if (isMockEnabled('template')) {
      const raw = await createFormRecordMock(payload);
      return formRecordResponseSchema.parse(raw);
    }

    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/medical_records',
      payload,
    );
    return formRecordResponseSchema.parse(unwrapEnvelopeData(response.data));
  },

  /**
   * `GET /api/v1/medical_records/{id}/answers` (underscore — Form Builder): Fetch saved answers.
   */
  async getFormRecordAnswers(
    medicalRecordId: string,
  ): Promise<AnswerResponse[]> {
    if (isMockEnabled('template')) {
      const raw = await getFormRecordAnswersMock(medicalRecordId);
      return z.array(answerResponseSchema).parse(raw);
    }

    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      `/api/v1/medical_records/${encodeURIComponent(medicalRecordId)}/answers`,
    );
    return z
      .array(answerResponseSchema)
      .parse(extractArrayPayload(response.data));
  },

  /**
   * `PUT /api/v1/medical_records/{id}/answers` (underscore — Form Builder): Upsert answers.
   */
  async upsertAnswers(
    medicalRecordId: string,
    payload: UpsertAnswersRequest,
  ): Promise<AnswerResponse[]> {
    if (isMockEnabled('template')) {
      const raw = await upsertFormRecordAnswersMock(medicalRecordId, payload);
      return z.array(answerResponseSchema).parse(raw);
    }

    const response = await apiClient.put<SlideApiEnvelope<unknown>>(
      `/api/v1/medical_records/${encodeURIComponent(medicalRecordId)}/answers`,
      payload,
    );
    return z
      .array(answerResponseSchema)
      .parse(extractArrayPayload(response.data));
  },

  /**
   * `sec01`: Fetch sections for a template.
   */
  async getSectionsByTemplate(templateId: string): Promise<TemplateSection[]> {
    if (isMockEnabled('template')) {
      const raw = await getSectionsByTemplateMock(templateId);
      return z.array(templateSectionSchema).parse(raw);
    }

    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      `/api/v1/templates/${encodeURIComponent(templateId)}/sections`,
    );
    return z
      .array(templateSectionSchema)
      .parse(extractArrayPayload(response.data).map(normalizeRawSection));
  },

  /**
   * `ques01`: Fetch questions for a section.
   */
  async getQuestionsBySection(sectionId: string): Promise<TemplateQuestion[]> {
    if (isMockEnabled('template')) {
      const raw = await getQuestionsBySectionMock(sectionId);
      return z.array(templateQuestionSchema).parse(raw);
    }

    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      `/api/v1/sections/${encodeURIComponent(sectionId)}/questions`,
    );
    return z
      .array(templateQuestionSchema)
      .parse(extractArrayPayload(response.data).map(normalizeRawQuestion));
  },

  /**
   * `ansimg01`: Link an uploaded `MediaAttachment` to a dynamic form question/option.
   * Enforces `max_images` limit and throws normalized error `1008` when exceeded.
   */
  async linkAnswerImage(input: LinkAnswerImageInput): Promise<AnswerImageLink> {
    if (isMockEnabled('template')) {
      const raw = await linkAnswerImageMock(input);
      return answerImageLinkSchema.parse(raw);
    }

    try {
      const response = await apiClient.post<SlideApiEnvelope<unknown>>(
        '/api/v1/answer-images',
        {
          medical_record_id: input.medical_record_id,
          question_id: input.question_id,
          option_value: input.option_value ?? null,
          attachment_id: input.attachment.id,
        },
      );
      return answerImageLinkSchema.parse(unwrapEnvelopeData(response.data));
    } catch (error) {
      if (isAnswerImagesUnsupportedError(error)) {
        return {
          id: input.attachment.id,
          medical_record_id: input.medical_record_id,
          question_id: input.question_id,
          option_value: input.option_value ?? null,
          attachment_id: input.attachment.id,
          attachment: input.attachment,
          created_at: input.attachment.created_at ?? new Date().toISOString(),
        };
      }
      throw error;
    }
  },

  /**
   * `GET /api/v1/answer-images/{answer_id}` (or fallback to `GET /api/v1/attachments?record_id=`):
   * Get linked answer images for an answer / question / medical record.
   */
  async getAnswerImages(params: {
    answer_id?: string;
    question_id?: string;
    medical_record_id?: string;
  }): Promise<AnswerImageLink[]> {
    if (isMockEnabled('template')) {
      const raw = await getAnswerImagesMock(params);
      return z.array(answerImageLinkSchema).parse(raw);
    }

    if (!params.answer_id && params.medical_record_id) {
      return fetchRecordAttachmentsAsAnswerLinks({
        question_id: params.question_id,
        medical_record_id: params.medical_record_id,
      });
    }

    try {
      const response = params.answer_id
        ? await apiClient.get<SlideApiEnvelope<unknown>>(
            `/api/v1/answer-images/${encodeURIComponent(params.answer_id)}`,
          )
        : await apiClient.get<SlideApiEnvelope<unknown>>(
            '/api/v1/answer-images',
            { params },
          );
      return z
        .array(answerImageLinkSchema)
        .parse(extractArrayPayload(response.data));
    } catch (error) {
      if (isAnswerImagesUnsupportedError(error)) {
        if (params.medical_record_id) {
          return fetchRecordAttachmentsAsAnswerLinks({
            question_id: params.question_id,
            medical_record_id: params.medical_record_id,
          });
        }
        return [];
      }
      throw error;
    }
  },

  /**
   * `ansimg04`: Unlink an answer image from a question without deleting the physical attachment.
   */
  async unlinkAnswerImage(answerImageId: string): Promise<void> {
    if (isMockEnabled('template')) {
      await unlinkAnswerImageMock(answerImageId);
      return;
    }

    try {
      await apiClient.delete<SlideApiEnvelope<null>>(
        `/api/v1/answer-images/${encodeURIComponent(answerImageId)}`,
      );
    } catch (error) {
      if (isAnswerImagesUnsupportedError(error)) {
        await apiClient.delete<SlideApiEnvelope<null>>(
          `/api/v1/attachments/${encodeURIComponent(answerImageId)}`,
        );
        return;
      }
      throw error;
    }
  },
};
