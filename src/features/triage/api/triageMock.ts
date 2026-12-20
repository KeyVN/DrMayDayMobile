import {
  DEFAULT_RED_ALERT_CONFIG,
  DEFAULT_RED_ALERT_EMERGENCY_PHONE,
  type ListRedAlertsParams,
  type RedAlertConfigResponse,
  type RedAlertScreeningResponse,
  type SubmitRedAlertRequest,
  type UpdateEmergencyCallRequest,
} from '../../../contracts/triage.contract';
import { ApiError } from '../../../core/api/apiClient';
import { getSessionState } from '../../../core/session/sessionStore';

let nextScreeningId = 100;
const screeningStore = new Map<string, RedAlertScreeningResponse>();

function parseNumericPatientId(rawId: string | undefined | null): number | null {
  if (!rawId) {
    return null;
  }
  const direct = Number(rawId);
  if (Number.isInteger(direct) && direct > 0) {
    return direct;
  }
  const digits = rawId.replace(/\D/g, '');
  if (!digits) {
    return null;
  }
  const parsed = Number(digits);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function resetTriageMockStore(): void {
  nextScreeningId = 100;
  screeningStore.clear();
}

export function seedTriageMockScreening(
  screening: RedAlertScreeningResponse,
): void {
  screeningStore.set(screening.application_session_id, screening);
}

export function getRedAlertConfigMock(): RedAlertConfigResponse {
  return {
    ...DEFAULT_RED_ALERT_CONFIG,
    questionnaire_version: 'v1.0',
    questions: DEFAULT_RED_ALERT_CONFIG.questions.map(q => ({ ...q })),
  };
}

export function submitRedAlertMock(
  payload: SubmitRedAlertRequest,
): RedAlertScreeningResponse {
  if (!payload.application_session_id.trim()) {
    throw new ApiError('Mã phiên sàng lọc không hợp lệ.', {
      code: '1001',
      status: 400,
    });
  }

  const hasAnaphylaxisRisk =
    payload.has_breathing_difficulty ||
    payload.has_dizziness_or_chest_tightness ||
    payload.has_lip_tongue_or_throat_swelling ||
    payload.has_abdominal_pain_or_persistent_vomiting;

  const now = new Date().toISOString();
  const screening: RedAlertScreeningResponse = {
    screening_id: ++nextScreeningId,
    application_session_id: payload.application_session_id,
    patient_id: null,
    questionnaire_version: payload.questionnaire_version || 'v1.0',
    has_breathing_difficulty: payload.has_breathing_difficulty,
    has_dizziness_or_chest_tightness: payload.has_dizziness_or_chest_tightness,
    has_lip_tongue_or_throat_swelling: payload.has_lip_tongue_or_throat_swelling,
    has_abdominal_pain_or_persistent_vomiting:
      payload.has_abdominal_pain_or_persistent_vomiting,
    has_anaphylaxis_risk: hasAnaphylaxisRisk,
    routing_result: hasAnaphylaxisRisk
      ? 'EMERGENCY_CALL_115'
      : 'CONTINUE_CLASSIFY',
    confirmed_emergency_call: Boolean(payload.confirmed_emergency_call),
    emergency_call_button_pressed: Boolean(
      payload.emergency_call_button_pressed,
    ),
    emergency_phone_number: payload.emergency_phone_number ?? null,
    emergency_call_pressed_at: payload.emergency_call_pressed_at ?? null,
    started_at: payload.started_at ?? now,
    completed_at: payload.completed_at ?? now,
    updated_at: now,
    recommended_emergency_phone: DEFAULT_RED_ALERT_EMERGENCY_PHONE,
  };

  screeningStore.set(screening.application_session_id, screening);
  return { ...screening };
}

export function listRedAlertsMock(
  params?: ListRedAlertsParams,
): RedAlertScreeningResponse[] {
  const items = Array.from(screeningStore.values());
  return items
    .filter(item => {
      if (params?.patient_id !== undefined && params.patient_id !== null) {
        const expected = parseNumericPatientId(String(params.patient_id));
        if (expected !== null && item.patient_id !== expected) {
          return false;
        }
      }
      if (params?.has_anaphylaxis_risk !== undefined) {
        if (item.has_anaphylaxis_risk !== params.has_anaphylaxis_risk) {
          return false;
        }
      }
      return true;
    })
    .map(item => ({ ...item }));
}

export function attachRedAlertPatientMock(
  sessionId: string,
): RedAlertScreeningResponse {
  const existing = screeningStore.get(sessionId);
  if (!existing) {
    throw new ApiError('Không tìm thấy phiên sàng lọc báo động đỏ.', {
      code: '1004',
      status: 404,
    });
  }

  if (existing.patient_id !== null) {
    throw new ApiError('Phiên sàng lọc đã được gắn với tài khoản bệnh nhân.', {
      code: '1005',
      status: 409,
    });
  }

  const currentUser = getSessionState().user;
  const patientId = parseNumericPatientId(currentUser?.id) ?? 1;
  const updated: RedAlertScreeningResponse = {
    ...existing,
    patient_id: patientId,
    updated_at: new Date().toISOString(),
  };
  screeningStore.set(sessionId, updated);
  return { ...updated };
}

export function recordEmergencyCallMock(
  sessionId: string,
  payload: UpdateEmergencyCallRequest,
): RedAlertScreeningResponse {
  const existing = screeningStore.get(sessionId);
  if (!existing) {
    throw new ApiError('Không tìm thấy phiên sàng lọc báo động đỏ.', {
      code: '1004',
      status: 404,
    });
  }

  if (!existing.has_anaphylaxis_risk) {
    throw new ApiError(
      'Phiên sàng lọc không có nguy cơ phản vệ để ghi nhận cuộc gọi.',
      {
        code: '1005',
        status: 409,
      },
    );
  }

  const updated: RedAlertScreeningResponse = {
    ...existing,
    confirmed_emergency_call: payload.confirmed_emergency_call,
    emergency_call_button_pressed: payload.emergency_call_button_pressed,
    emergency_phone_number: payload.emergency_phone_number,
    emergency_call_pressed_at: payload.emergency_call_pressed_at,
    updated_at: new Date().toISOString(),
  };
  screeningStore.set(sessionId, updated);
  return { ...updated };
}
