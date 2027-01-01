import { z } from 'zod';
import {
  isApiSuccessCode,
  type SlideApiEnvelope,
} from '../../../contracts/api.contract';
import {
  DEFAULT_RED_ALERT_CONFIG,
  DEFAULT_RED_ALERT_EMERGENCY_PHONE,
  DEFAULT_RED_ALERT_QUESTIONS,
  RED_ALERT_SYMPTOM_KEYS,
  type ListRedAlertsParams,
  type RedAlertConfigResponse,
  type RedAlertQuestion,
  type RedAlertScreeningResponse,
  type RedAlertSymptomKey,
  type SubmitRedAlertRequest,
  type UpdateEmergencyCallRequest,
} from '../../../contracts/triage.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { zodStringBoolean } from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  attachRedAlertPatientMock,
  getRedAlertConfigMock,
  listRedAlertsMock,
  recordEmergencyCallMock,
  submitRedAlertMock,
} from './triageMock';

const symptomKeySet = new Set<string>(RED_ALERT_SYMPTOM_KEYS);
const SAFE_EMERGENCY_PHONE_PATTERN = /^\+?[0-9]{3,15}$/;

/**
 * Validates server-supplied emergency phone numbers against strict numeric/E.164
 * syntax to prevent `tel:` URI injection or USSD/DTMF redirection.
 */
export function sanitizeEmergencyPhone(raw?: string | null): string {
  if (typeof raw !== 'string') {
    return DEFAULT_RED_ALERT_EMERGENCY_PHONE;
  }
  const compact = raw.trim().replace(/[\s-]/g, '');
  if (!SAFE_EMERGENCY_PHONE_PATTERN.test(compact)) {
    return DEFAULT_RED_ALERT_EMERGENCY_PHONE;
  }
  return compact;
}

const rawQuestionSchema = z.object({
  field_key: z.string().optional(),
  key: z.string().optional(),
  field: z.string().optional(),
  code: z.string().optional(),
  id: z.union([z.string(), z.number()]).optional(),
  question_text: z.string().optional(),
  text: z.string().optional(),
  label: z.string().optional(),
  title: z.string().optional(),
  description: z.string().nullable().optional(),
  order: z.number().optional(),
});

const redAlertConfigSchema = z
  .object({
    questionnaire_version: z.string().min(1),
    default_emergency_phone: z.string().min(1).optional(),
    emergency_warning_message: z.string().optional(),
    questions: z.array(rawQuestionSchema).optional(),
  })
  .transform((raw): RedAlertConfigResponse => {
    const normalizedQuestions: RedAlertQuestion[] = [];
    const seenKeys = new Set<RedAlertSymptomKey>();

    (raw.questions ?? []).forEach((item, index) => {
      const candidateKey =
        item.field_key ??
        item.key ??
        item.field ??
        (typeof item.id === 'string' ? item.id : '');
      const fallbackQuestion = DEFAULT_RED_ALERT_QUESTIONS[index];
      const key: RedAlertSymptomKey | undefined = symptomKeySet.has(
        candidateKey,
      )
        ? (candidateKey as RedAlertSymptomKey)
        : fallbackQuestion?.key;

      if (!key || seenKeys.has(key)) {
        return;
      }
      seenKeys.add(key);

      const defaultForKey = DEFAULT_RED_ALERT_QUESTIONS.find(
        q => q.key === key,
      );
      normalizedQuestions.push({
        key,
        code: item.code ?? defaultForKey?.code,
        question_text:
          item.question_text ??
          item.text ??
          item.label ??
          item.title ??
          defaultForKey?.question_text ??
          key,
        description: item.description ?? defaultForKey?.description,
        order: item.order ?? defaultForKey?.order ?? index + 1,
      });
    });

    const finalQuestions =
      normalizedQuestions.length >= RED_ALERT_SYMPTOM_KEYS.length
        ? normalizedQuestions
        : DEFAULT_RED_ALERT_QUESTIONS.map(defaultQ => {
            const matched = normalizedQuestions.find(
              q => q.key === defaultQ.key,
            );
            return matched ?? { ...defaultQ };
          });

    return {
      questionnaire_version: raw.questionnaire_version,
      default_emergency_phone: sanitizeEmergencyPhone(
        raw.default_emergency_phone,
      ),
      emergency_warning_message:
        raw.emergency_warning_message ??
        DEFAULT_RED_ALERT_CONFIG.emergency_warning_message,
      questions: finalQuestions.sort(
        (a, b) => (a.order ?? 99) - (b.order ?? 99),
      ),
    };
  });

const numericIdSchema = z
  .union([z.number(), z.string()])
  .transform(val => Number(val))
  .refine(val => Number.isFinite(val), { message: 'ID không hợp lệ' });

const nullableNumericIdSchema = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform(val => {
    if (val === undefined || val === null || val === '') {
      return null;
    }
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  });

const nullableBooleanDefaultFalse = zodStringBoolean
  .nullable()
  .optional()
  .transform(v => v ?? false);

const redAlertScreeningSchema: z.ZodType<RedAlertScreeningResponse> = z.object({
  screening_id: numericIdSchema,
  application_session_id: z.string(),
  patient_id: nullableNumericIdSchema,
  questionnaire_version: z.string().default('v1.0'),
  has_breathing_difficulty: zodStringBoolean,
  has_dizziness_or_chest_tightness: zodStringBoolean,
  has_lip_tongue_or_throat_swelling: zodStringBoolean,
  has_abdominal_pain_or_persistent_vomiting: zodStringBoolean,
  has_anaphylaxis_risk: zodStringBoolean,
  routing_result: z.string().default(''),
  confirmed_emergency_call: nullableBooleanDefaultFalse,
  emergency_call_button_pressed: nullableBooleanDefaultFalse,
  emergency_phone_number: z
    .string()
    .nullable()
    .optional()
    .transform(v => v ?? null),
  emergency_call_pressed_at: z
    .string()
    .nullable()
    .optional()
    .transform(v => v ?? null),
  started_at: z
    .string()
    .nullable()
    .optional()
    .transform(v => v ?? null),
  completed_at: z
    .string()
    .nullable()
    .optional()
    .transform(v => v ?? null),
  updated_at: z
    .string()
    .nullable()
    .optional()
    .transform(v => v ?? null),
  recommended_emergency_phone: z
    .string()
    .nullable()
    .optional()
    .transform(v => sanitizeEmergencyPhone(v)),
});

const redAlertScreeningListSchema = z.array(redAlertScreeningSchema);

function unwrapEnvelope<T>(
  body: SlideApiEnvelope<T> | T,
  fallbackMessage: string,
): T {
  if (
    body !== null &&
    typeof body === 'object' &&
    'code' in body &&
    'data' in body
  ) {
    const envelope = body as SlideApiEnvelope<T>;
    if (!isApiSuccessCode(envelope.code)) {
      throw new ApiError(envelope.message || fallbackMessage, {
        code: String(envelope.code),
      });
    }
    return envelope.data;
  }
  return body as T;
}

export async function getRedAlertConfig(): Promise<RedAlertConfigResponse> {
  if (isMockEnabled('triage')) {
    return redAlertConfigSchema.parse(getRedAlertConfigMock());
  }

  if (isOfflineReadOnlyMode()) {
    return DEFAULT_RED_ALERT_CONFIG;
  }

  try {
    const response = await apiClient.get<SlideApiEnvelope<unknown> | unknown>(
      '/api/v1/triage/red-alert/config',
    );
    const data = unwrapEnvelope(
      response.data,
      'Không thể tải cấu hình sàng lọc báo động đỏ.',
    );
    return redAlertConfigSchema.parse(data);
  } catch {
    // Safety-first fallback: never block patient emergency screening when config fails.
    return DEFAULT_RED_ALERT_CONFIG;
  }
}

export async function submitRedAlert(
  payload: SubmitRedAlertRequest,
): Promise<RedAlertScreeningResponse> {
  const hasAnyRiskSymptom =
    payload.has_breathing_difficulty ||
    payload.has_dizziness_or_chest_tightness ||
    payload.has_lip_tongue_or_throat_swelling ||
    payload.has_abdominal_pain_or_persistent_vomiting;
  const normalizedPayload: SubmitRedAlertRequest =
    hasAnyRiskSymptom && payload.confirmed_emergency_call === undefined
      ? {
          ...payload,
          confirmed_emergency_call: false,
          emergency_call_button_pressed:
            payload.emergency_call_button_pressed ?? false,
        }
      : payload;

  if (isMockEnabled('triage')) {
    return redAlertScreeningSchema.parse(submitRedAlertMock(normalizedPayload));
  }

  const response = await apiClient.post<SlideApiEnvelope<unknown> | unknown>(
    '/api/v1/triage/red-alert',
    normalizedPayload,
  );
  const data = unwrapEnvelope(
    response.data,
    'Không thể gửi kết quả sàng lọc báo động đỏ.',
  );
  return redAlertScreeningSchema.parse(data);
}

export async function listRedAlerts(
  params?: ListRedAlertsParams,
): Promise<RedAlertScreeningResponse[]> {
  if (isMockEnabled('triage')) {
    return redAlertScreeningListSchema.parse(listRedAlertsMock(params));
  }

  const queryParams: Record<string, string | number | boolean> = {};
  if (params?.patient_id !== undefined && params.patient_id !== null) {
    queryParams.patient_id = params.patient_id;
  }
  if (params?.has_anaphylaxis_risk !== undefined) {
    queryParams.has_anaphylaxis_risk = params.has_anaphylaxis_risk;
  }

  const response = await apiClient.get<SlideApiEnvelope<unknown> | unknown>(
    '/api/v1/triage/red-alert',
    { params: queryParams },
  );
  const data = unwrapEnvelope(
    response.data,
    'Không thể tải lịch sử sàng lọc báo động đỏ.',
  );
  return redAlertScreeningListSchema.parse(data);
}

/**
 * Attaches a pre-login red-alert screening to the authenticated patient.
 * Path parameter MUST be `application_session_id` (UUID), not numeric `screening_id`.
 */
export async function attachRedAlertPatient(
  applicationSessionId: string,
): Promise<RedAlertScreeningResponse> {
  const sessionId = applicationSessionId.trim();
  const encodedId = encodeURIComponent(sessionId);
  if (isMockEnabled('triage')) {
    return redAlertScreeningSchema.parse(attachRedAlertPatientMock(sessionId));
  }

  const response = await apiClient.post<SlideApiEnvelope<unknown> | unknown>(
    `/api/v1/triage/red-alert/${encodedId}/attach-patient`,
  );
  const data = unwrapEnvelope(
    response.data,
    'Không thể gắn phiên sàng lọc vào hồ sơ bệnh nhân.',
  );
  return redAlertScreeningSchema.parse(data);
}

/**
 * Records emergency call interaction for a red-alert screening.
 * Path parameter MUST be `application_session_id` (UUID), not numeric `screening_id`.
 */
export async function recordEmergencyCall(
  applicationSessionId: string,
  payload: UpdateEmergencyCallRequest,
): Promise<RedAlertScreeningResponse> {
  const sessionId = applicationSessionId.trim();
  const encodedId = encodeURIComponent(sessionId);
  if (isMockEnabled('triage')) {
    return redAlertScreeningSchema.parse(
      recordEmergencyCallMock(sessionId, payload),
    );
  }

  const response = await apiClient.put<SlideApiEnvelope<unknown> | unknown>(
    `/api/v1/triage/red-alert/${encodedId}/emergency-call`,
    payload,
  );
  const data = unwrapEnvelope(
    response.data,
    'Không thể ghi nhận cuộc gọi cấp cứu.',
  );
  return redAlertScreeningSchema.parse(data);
}

export const triageRepository = {
  getRedAlertConfig,
  submitRedAlert,
  listRedAlerts,
  attachRedAlertPatient,
  recordEmergencyCall,
};
