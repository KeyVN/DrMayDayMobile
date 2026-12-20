import { z } from 'zod';
import type { DynamicFormAnswerValue } from '../../../contracts/template.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';

export const FORM_DRAFT_KEY_PREFIX = 'patient-form-draft:';
export const FORM_DRAFT_SCHEMA_VERSION = 1;

export type AnswerDraftValue = DynamicFormAnswerValue;

export interface FormDraftRecord {
  templateId: string;
  userId: string;
  answers: Record<string, AnswerDraftValue>;
  currentStep: number;
  updatedAt: string;
}

export interface SaveFormDraftInput {
  userId: string;
  templateId: string;
  answers: Record<string, AnswerDraftValue>;
  currentStep?: number;
  updatedAt?: string;
}

const mediaAttachmentSchema = z
  .object({
    id: z.string(),
    uri: z.string(),
    file_name: z.string().optional(),
    mime_type: z.string().optional(),
    size_bytes: z.number().optional(),
  })
  .passthrough();

const answerDraftSchema = z
  .object({
    question_id: z.string().min(1),
    question_option_id: z.string().nullable().optional(),
    answer_text: z.string().nullable().optional(),
    answer_value: z.string().nullable().optional(),
    attachments: z.array(mediaAttachmentSchema).optional(),
  })
  .passthrough();

const formDraftStorageSchema = z.object({
  version: z.literal(FORM_DRAFT_SCHEMA_VERSION),
  templateId: z.string().min(1),
  userId: z.string().min(1),
  answers: z.record(z.string(), answerDraftSchema),
  currentStep: z.number().int().min(0).default(0),
  updatedAt: z.string().min(1),
});

export function getFormDraftKey(userId: string, templateId: string): string {
  return `${FORM_DRAFT_KEY_PREFIX}${userId}:${templateId}`;
}

export function saveFormDraft(input: SaveFormDraftInput): FormDraftRecord {
  const userId = input.userId.trim();
  const templateId = input.templateId.trim();
  if (!userId || !templateId) {
    throw new Error('userId and templateId are required to save a form draft.');
  }

  const record: FormDraftRecord = {
    templateId,
    userId,
    answers: input.answers,
    currentStep:
      typeof input.currentStep === 'number' && input.currentStep >= 0
        ? Math.floor(input.currentStep)
        : 0,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  };

  getMedicalMmkv().set(
    getFormDraftKey(userId, templateId),
    JSON.stringify({
      version: FORM_DRAFT_SCHEMA_VERSION,
      ...record,
    }),
  );

  return record;
}

export function loadFormDraft(
  userId: string,
  templateId: string,
): FormDraftRecord | null {
  const normalizedUserId = userId.trim();
  const normalizedTemplateId = templateId.trim();
  if (!normalizedUserId || !normalizedTemplateId) {
    return null;
  }

  const mmkv = getMedicalMmkv();
  const key = getFormDraftKey(normalizedUserId, normalizedTemplateId);
  const raw = mmkv.getString(key);
  if (!raw) {
    return null;
  }

  try {
    const parsed = formDraftStorageSchema.parse(JSON.parse(raw));
    if (
      parsed.userId !== normalizedUserId ||
      parsed.templateId !== normalizedTemplateId
    ) {
      mmkv.remove(key);
      return null;
    }
    return {
      templateId: parsed.templateId,
      userId: parsed.userId,
      answers: parsed.answers as Record<string, AnswerDraftValue>,
      currentStep: parsed.currentStep,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    mmkv.remove(key);
    return null;
  }
}

export function clearFormDraft(userId: string, templateId: string): void {
  const normalizedUserId = userId.trim();
  const normalizedTemplateId = templateId.trim();
  if (!normalizedUserId || !normalizedTemplateId) {
    return;
  }
  getMedicalMmkv().remove(
    getFormDraftKey(normalizedUserId, normalizedTemplateId),
  );
}

export function clearAllFormDrafts(userId?: string): void {
  const mmkv = getMedicalMmkv();
  const normalizedUserId = userId?.trim();
  const prefix = normalizedUserId
    ? `${FORM_DRAFT_KEY_PREFIX}${normalizedUserId}:`
    : FORM_DRAFT_KEY_PREFIX;

  for (const key of mmkv.getAllKeys()) {
    if (key.startsWith(prefix)) {
      mmkv.remove(key);
    }
  }
}
