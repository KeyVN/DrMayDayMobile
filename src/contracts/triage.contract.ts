/**
 * Triage & Red Alert Screening contracts aligned with OpenAPI
 * /api/v1/triage/red-alert* endpoints.
 */

export const RED_ALERT_SYMPTOM_KEYS = [
  'has_breathing_difficulty',
  'has_dizziness_or_chest_tightness',
  'has_lip_tongue_or_throat_swelling',
  'has_abdominal_pain_or_persistent_vomiting',
] as const;

export type RedAlertSymptomKey = (typeof RED_ALERT_SYMPTOM_KEYS)[number];

export interface RedAlertQuestion {
  key: RedAlertSymptomKey;
  code?: string;
  question_text: string;
  description?: string;
  order?: number;
}

export interface RedAlertConfigResponse {
  questionnaire_version: string;
  default_emergency_phone: string;
  emergency_warning_message: string;
  questions: RedAlertQuestion[];
}

export interface SubmitRedAlertRequest {
  application_session_id: string;
  questionnaire_version: string;
  has_breathing_difficulty: boolean;
  has_dizziness_or_chest_tightness: boolean;
  has_lip_tongue_or_throat_swelling: boolean;
  has_abdominal_pain_or_persistent_vomiting: boolean;
  confirmed_emergency_call?: boolean;
  emergency_call_button_pressed?: boolean;
  emergency_phone_number?: string;
  emergency_call_pressed_at?: string;
  started_at?: string;
  completed_at?: string;
}

export interface RedAlertScreeningResponse {
  screening_id: number;
  application_session_id: string;
  patient_id: number | null;
  questionnaire_version: string;
  has_breathing_difficulty: boolean;
  has_dizziness_or_chest_tightness: boolean;
  has_lip_tongue_or_throat_swelling: boolean;
  has_abdominal_pain_or_persistent_vomiting: boolean;
  has_anaphylaxis_risk: boolean;
  routing_result: string;
  confirmed_emergency_call: boolean;
  emergency_call_button_pressed: boolean;
  emergency_phone_number: string | null;
  emergency_call_pressed_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  updated_at: string | null;
  recommended_emergency_phone: string;
}

export interface UpdateEmergencyCallRequest {
  confirmed_emergency_call: boolean;
  emergency_call_button_pressed: boolean;
  emergency_phone_number: string;
  emergency_call_pressed_at: string;
}

export interface ListRedAlertsParams {
  patient_id?: string | number;
  has_anaphylaxis_risk?: boolean;
}

export const DEFAULT_RED_ALERT_EMERGENCY_PHONE = '115';

export const DEFAULT_RED_ALERT_QUESTIONS: RedAlertQuestion[] = [
  {
    key: 'has_breathing_difficulty',
    code: 'RA-01',
    question_text: 'Khó thở, thở rít, khò khè hoặc cảm giác hụt hơi',
    description: 'Dấu hiệu nguy hiểm đường hô hấp cần xử trí ngay.',
    order: 1,
  },
  {
    key: 'has_dizziness_or_chest_tightness',
    code: 'RA-02',
    question_text: 'Chóng mặt, choáng váng, ngất hoặc tức ngực',
    description: 'Dấu hiệu tụt huyết áp hoặc rối loạn tuần hoàn.',
    order: 2,
  },
  {
    key: 'has_lip_tongue_or_throat_swelling',
    code: 'RA-03',
    question_text: 'Sưng phù môi, lưỡi, họng hoặc khó nuốt, khàn tiếng',
    description: 'Nguy cơ phù nề thanh quản gây tắc nghẽn đường thở.',
    order: 3,
  },
  {
    key: 'has_abdominal_pain_or_persistent_vomiting',
    code: 'RA-04',
    question_text: 'Đau bụng quặn dữ dội hoặc nôn ói liên tục',
    description: 'Dấu hiệu phản vệ đường tiêu hóa kèm tổn thương da.',
    order: 4,
  },
];

export const DEFAULT_RED_ALERT_CONFIG: RedAlertConfigResponse = {
  questionnaire_version: 'v1-fallback',
  default_emergency_phone: DEFAULT_RED_ALERT_EMERGENCY_PHONE,
  emergency_warning_message:
    'Nếu bạn có bất kỳ dấu hiệu nào dưới đây, hãy gọi cấp cứu 115 ngay lập tức và đến cơ sở y tế gần nhất.',
  questions: DEFAULT_RED_ALERT_QUESTIONS,
};
