import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import {
  CLINICAL_RECORD_TYPES,
  type ActivityAssessmentResponse,
  type AcuteDiagnosis,
  type AcuteExamFindings,
  type AddLesionDetailsBulkPayload,
  type AddVitalSignsPayload,
  type AllergyContextRecord,
  type ChronicDiagnosis,
  type ChronicExamFindings,
  type ClinicalRecordType,
  type CreateExamPayload,
  type ExamRecord,
  type InfectionStatusRecord,
  type LesionDetailRecord,
  type MedicalRecordAdministrativeRecord,
  type MedicalRecordAdministrativeUpdatePayload,
  type PatientExamHistoryItem,
  type PreviousEpisodesRecord,
  type PromsResponse,
  type PromsResultRecord,
  type SelfHistoryRecord,
  type UpdateExamPayload,
  type UpdateLesionDetailPayload,
  type UpsertAcuteDiagnosisPayload,
  type UpsertAcuteExamFindingsPayload,
  type UpsertActivityAssessmentRequest,
  type UpsertAllergyContextPayload,
  type UpsertChronicDiagnosisPayload,
  type UpsertChronicExamFindingsPayload,
  type UpsertInfectionStatusPayload,
  type UpsertPreviousEpisodesPayload,
  type UpsertPromsPayload,
  type UpsertPromsRequest,
  type UpsertSelfHistoryPayload,
  type VitalSignsEntry,
} from '../../../contracts/doctorClinicalV3.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { zodOptionalStringNumber } from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  addLesionDetailsBulkMock,
  addVitalSignsMock,
  createExamMock,
  deleteLesionDetailMock,
  getActivityAssessmentMock,
  getExamDetailMock,
  getExamPromsMock,
  getExamsByRecordMock,
  getLesionDetailsMock,
  getPatientExamHistoryMock,
  getVitalSignsMock,
  updateExamMock,
  updateLesionDetailMock,
  updateMedicalRecordAdministrativeMock,
  upsertAcuteDiagnosisMock,
  upsertAcuteExamFindingsMock,
  upsertActivityAssessmentMock,
  upsertAllergyContextMock,
  upsertChronicDiagnosisMock,
  upsertChronicExamFindingsMock,
  upsertExamPromsMock,
  upsertInfectionStatusMock,
  upsertPreviousEpisodesMock,
  upsertSelfHistoryMock,
} from './doctorClinicalMock';

export const DOCTOR_CLINICAL_QUERY_KEYS = {
  all: ['doctor-clinical'] as const,
  examsByRecord: (recordId: string) =>
    ['doctor-clinical', 'exams', recordId] as const,
  examDetail: (examId: string) =>
    ['doctor-clinical', 'exam-detail', examId] as const,
  examProms: (examId: string) =>
    ['doctor-clinical', 'exam-proms', examId] as const,
  activityAssessment: (examId: string) =>
    ['doctor-clinical', 'activity-assessment', examId] as const,
  patientExamHistory: (patientId: string) =>
    ['doctor-clinical', 'patient-history', patientId] as const,
  vitalSigns: (examId: string) =>
    ['doctor-clinical', 'vital-signs', examId] as const,
  lesionDetails: (examId: string) =>
    ['doctor-clinical', 'lesion-details', examId] as const,
  whealCharacteristics: () =>
    ['doctor-clinical', 'wheal-characteristics'] as const,
  testTypes: () => ['doctor-clinical', 'test-types'] as const,
  stimulationSession: (recordId: string, examId: string) =>
    ['doctor-clinical', 'stimulation-session', recordId, examId] as const,
  labResults: (examId: string) =>
    ['doctor-clinical', 'lab-results', examId] as const,
  legacyPrescriptions: (params: { examId?: string; recordId?: string }) =>
    ['doctor-clinical', 'legacy-prescriptions', params] as const,
  stopInstructions: (prescriptionId: string) =>
    ['doctor-clinical', 'stop-instructions', prescriptionId] as const,
  recordAttachments: (recordId: string) =>
    ['doctor-clinical', 'attachments', recordId] as const,
};

export const idSchema = z.union([z.string(), z.number()]).transform(String);

export const optionalIdSchema = z
  .union([z.string(), z.number()])
  .nullable()
  .optional()
  .transform(value => (value == null ? null : String(value)));

export const optionalNullableString = z
  .string()
  .nullable()
  .optional()
  .transform(value => (value === undefined ? null : value));

export const optionalNullableBoolean = z
  .boolean()
  .nullable()
  .optional()
  .transform(value => (value === undefined ? null : value));

export const optionalNullableNumber = zodOptionalStringNumber.optional();

const recordTypeSchema = z.enum(CLINICAL_RECORD_TYPES);

const chronicExamFindingsSchema: z.ZodType<ChronicExamFindings> = z.object({
  exam_id: idSchema,
  record_type: z.literal('MAN').optional(),
  currently_has_wheals: optionalNullableBoolean,
  spontaneous_urticaria_predominant: optionalNullableBoolean,
  angioedema_during_episode: optionalNullableBoolean,
  currently_has_angioedema: optionalNullableBoolean,
  eyelid_swelling: optionalNullableBoolean,
  lip_swelling: optionalNullableBoolean,
  tongue_swelling: optionalNullableBoolean,
  laryngeal_swelling: optionalNullableBoolean,
  genital_swelling: optionalNullableBoolean,
  swelling_at_other_sites: optionalNullableBoolean,
  other_swelling_site_details: optionalNullableString,
  angioedema_duration_without_medication: optionalNullableString,
  aas7_score: optionalNullableNumber,
  follow_up_diagnosis: optionalNullableString,
  wheal_locations: optionalNullableString,
  wheal_exacerbating_factors: optionalNullableString,
  wheal_occurrence_context: optionalNullableString,
  angioedema_episode_count: optionalNullableNumber,
  angioedema_occurrence_context: optionalNullableString,
  severe_angioedema_hospitalization_count: optionalNullableNumber,
  angioedema_duration_with_medication: optionalNullableString,
  angioedema_side: optionalNullableString,
  spontaneous_urticaria_duration_weeks: optionalNullableNumber,
  inducible_urticaria_predominant: optionalNullableBoolean,
  inducible_urticaria_duration_weeks: optionalNullableNumber,
  equivalent_urticaria_pattern: optionalNullableBoolean,
  urticaria_pattern_unknown: optionalNullableBoolean,
  onset_order_relative_to_wheals: optionalNullableString,
  angioedema_within_last_week: optionalNullableBoolean,
  occurrence_interval: optionalNullableString,
  other_facial_swelling: optionalNullableBoolean,
  foot_swelling: optionalNullableBoolean,
  hand_swelling: optionalNullableBoolean,
  other_organ_abnormalities: optionalNullableBoolean,
  other_organ_abnormality_details: optionalNullableString,
});

const acuteExamFindingsSchema: z.ZodType<AcuteExamFindings> = z.object({
  exam_id: idSchema,
  record_type: z.literal('CAP').optional(),
  has_wheals: optionalNullableBoolean,
  has_wheal_photos: optionalNullableBoolean,
  skin_symptoms: optionalNullableString,
  respiratory_symptoms: optionalNullableString,
  cardiovascular_symptoms: optionalNullableString,
  gastrointestinal_symptoms: optionalNullableString,
  vomiting_count: optionalNullableNumber,
  respiratory_symptoms_vs_usual: optionalNullableString,
  cardiovascular_symptoms_vs_usual: optionalNullableString,
  gastrointestinal_symptoms_vs_usual: optionalNullableString,
});

const examRecordSchema: z.ZodType<ExamRecord> = z.object({
  exam_id: idSchema,
  record_id: idSchema,
  doctor_id: optionalIdSchema,
  clinic_id: optionalIdSchema,
  record_type: recordTypeSchema,
  exam_date: optionalNullableString,
  visit_number: optionalNullableNumber,
  exam_session_type: optionalNullableString,
  serum_sample_collected: optionalNullableBoolean,
  has_fever: optionalNullableBoolean,
  fever_temperature_c: optionalNullableNumber,
  follow_up_date: optionalNullableString,
  visit_summary: optionalNullableString,
  next_visit_plan: optionalNullableString,
  instructions: optionalNullableString,
  doctor: z
    .object({
      doctor_id: idSchema,
      doctor_name: optionalNullableString,
    })
    .nullable()
    .optional(),
  clinic: z
    .object({
      clinic_id: idSchema,
      clinic_name: optionalNullableString,
    })
    .nullable()
    .optional(),
  clinical_findings: z
    .union([chronicExamFindingsSchema, acuteExamFindingsSchema])
    .nullable()
    .optional(),
});

const patientExamHistoryItemSchema: z.ZodType<PatientExamHistoryItem> =
  z.object({
    record_id: idSchema,
    record_type: recordTypeSchema,
    exam_id: idSchema,
    visit_number: optionalNullableNumber,
    exam_date: optionalNullableString,
    doctor_id: optionalIdSchema,
    exam_session_type: optionalNullableString,
    follow_up_date: optionalNullableString,
  });

const medicalRecordAdministrativeSchema: z.ZodType<MedicalRecordAdministrativeRecord> =
  z.object({
    record_id: idSchema,
    patient_id: idSchema,
    record_type: recordTypeSchema,
    status: z.string(),
    referral_diagnosis: optionalNullableString,
    initial_clinic_diagnosis: optionalNullableString,
    onset_duration_weeks: optionalNullableNumber,
    first_examination_at: optionalNullableString,
    outpatient_treatment_start_date: optionalNullableString,
    outpatient_treatment_end_date: optionalNullableString,
    insurance_treatment_outcome: optionalNullableString,
    family_history: optionalNullableString,
    family_history_details: optionalNullableString,
    treated_before_first_visit: optionalNullableBoolean,
    full_name: optionalNullableString,
  });

const vitalSignsEntrySchema: z.ZodType<VitalSignsEntry> = z.object({
  vital_sign_id: idSchema,
  exam_id: idSchema,
  measured_at: optionalNullableString,
  doctor_id: optionalIdSchema,
  consciousness_level: optionalNullableString,
  temperature: optionalNullableNumber,
  heart_rate: optionalNullableNumber,
  systolic_blood_pressure: optionalNullableNumber,
  diastolic_blood_pressure: optionalNullableNumber,
  respiratory_rate: optionalNullableNumber,
  oxygen_saturation: optionalNullableNumber,
  created_at: optionalNullableString,
  updated_at: optionalNullableString,
});

const lesionDetailRecordSchema: z.ZodType<LesionDetailRecord> = z.object({
  lesion_detail_id: idSchema,
  exam_id: idSchema,
  record_type: recordTypeSchema,
  location: optionalNullableString,
  lesion_type: optionalNullableString,
  maximum_size_mm: optionalNullableNumber,
  other_lesion_type: optionalNullableString,
  average_duration: optionalNullableNumber,
  special_location_details: optionalNullableString,
  wheal_characteristic_id: optionalIdSchema,
  wheal_characteristic_name: optionalNullableString,
  minimum_size_mm: optionalNullableNumber,
  uniform_size_mm: optionalNullableNumber,
  size_type: optionalNullableString,
  progression: optionalNullableString,
  wheal_count: optionalNullableNumber,
  associated_angioedema: optionalNullableBoolean,
  size: optionalNullableNumber,
  duration: optionalNullableNumber,
  measured_at: optionalNullableString,
  medication_status: optionalNullableString,
  quantity: optionalNullableNumber,
});

const chronicDiagnosisSchema: z.ZodType<ChronicDiagnosis> = z.object({
  record_id: idSchema,
  record_type: z.literal('MAN').optional(),
  primary_diagnosis: z
    .enum(['CSU', 'CIndU', 'CSU + CIndU', 'Phu mach don thuan'])
    .nullable()
    .optional()
    .transform(value => (value === undefined ? null : value)),
  csu_subtype: z
    .enum([
      'CSU Type I',
      'CSU Type IIb',
      'Chong lap Type I + Type IIb',
      'Khong xac dinh',
    ])
    .nullable()
    .optional()
    .transform(value => (value === undefined ? null : value)),
  dermographism: optionalNullableBoolean,
  cholinergic_urticaria: optionalNullableBoolean,
  cold_urticaria: optionalNullableBoolean,
  adrenergic_urticaria: optionalNullableBoolean,
  aquagenic_urticaria: optionalNullableBoolean,
  solar_urticaria: optionalNullableBoolean,
  other_inducible_urticaria: optionalNullableBoolean,
  other_inducible_urticaria_details: optionalNullableString,
  disease_course_manifestation: z
    .enum(['Chi san phu', 'Chi phu mach', 'San phu + phu mach'])
    .nullable()
    .optional()
    .transform(value => (value === undefined ? null : value)),
});

const acuteDiagnosisSchema: z.ZodType<AcuteDiagnosis> = z.object({
  record_id: idSchema,
  record_type: z.literal('CAP').optional(),
  hospitalized: optionalNullableBoolean,
  diagnosed_anaphylactic_shock: optionalNullableBoolean,
  diagnosed_anaphylaxis: optionalNullableBoolean,
  diagnosed_severe_acute_urticaria: optionalNullableBoolean,
  diagnosed_common_acute_urticaria: optionalNullableBoolean,
  underlying_skin_disease_history: optionalNullableString,
  underlying_respiratory_disease_history: optionalNullableString,
  underlying_circulatory_disease_history: optionalNullableString,
  cardiovascular_history_details: optionalNullableString,
  chronic_gastrointestinal_history_details: optionalNullableString,
  underlying_gastrointestinal_disease_history: optionalNullableString,
  suspected_trigger_group: optionalNullableString,
  suspected_trigger_this_episode: optionalNullableBoolean,
  suspected_trigger_name: optionalNullableString,
  history_type: optionalNullableString,
  previous_reaction: optionalNullableBoolean,
  exposure_to_onset_duration: optionalNullableString,
  average_duration: optionalNullableString,
  time_since_last_episode: optionalNullableString,
  anaphylaxis_history_details: optionalNullableString,
  allergy_history_details: optionalNullableString,
  treated_for_current_episode: optionalNullableBoolean,
  age_at_first_onset: optionalNullableNumber,
  previous_acute_urticaria_episode_count: optionalNullableNumber,
  comorbid_conditions: optionalNullableString,
});

const selfHistorySchema: z.ZodType<SelfHistoryRecord> = z.object({
  record_id: idSchema,
  personal_history_id: optionalIdSchema,
  atopic_history: optionalNullableString,
  atopic_dermatitis: optionalNullableBoolean,
  asthma: optionalNullableBoolean,
  allergic_rhinitis: optionalNullableBoolean,
  other_atopic_condition: optionalNullableBoolean,
  other_atopic_condition_details: optionalNullableString,
  thyroid_disease_history: optionalNullableBoolean,
  thyroid_disease_details: optionalNullableString,
  autoimmune_disease_history: optionalNullableBoolean,
  autoimmune_disease_details: optionalNullableString,
  allergy_history: optionalNullableString,
  drug_allergy: optionalNullableBoolean,
  drug_allergy_details: optionalNullableString,
  food_allergy: optionalNullableBoolean,
  food_allergy_details: optionalNullableString,
  other_allergen_allergy: optionalNullableBoolean,
  other_allergen_allergy_details: optionalNullableString,
  anaphylaxis_history: optionalNullableBoolean,
  anaphylaxis_history_details: optionalNullableString,
  chronic_infection_history: optionalNullableBoolean,
  chronic_infection_history_details: optionalNullableString,
  other_disease_history: optionalNullableBoolean,
  other_disease_history_details: optionalNullableString,
});

const allergyContextSchema: z.ZodType<AllergyContextRecord> = z.object({
  record_id: idSchema,
  allergy_context_id: optionalIdSchema,
  suspected_food: optionalNullableString,
  food_exposure_duration: optionalNullableNumber,
  previous_food_reaction: optionalNullableBoolean,
  food_history_type: optionalNullableString,
  food_history_details: optionalNullableString,
  suspected_medication: optionalNullableString,
  medication_exposure_duration: optionalNullableNumber,
  previous_medication_reaction: optionalNullableBoolean,
  medication_history_type: optionalNullableString,
  medication_history_details: optionalNullableString,
  suspected_insect: optionalNullableString,
  insect_exposure_duration: optionalNullableNumber,
  previous_insect_reaction: optionalNullableBoolean,
  insect_history_type: optionalNullableString,
  insect_history_details: optionalNullableString,
  other_suspected_trigger: optionalNullableString,
  other_symptom_duration: optionalNullableNumber,
  previous_other_trigger_reaction: optionalNullableBoolean,
  other_trigger_history_type: optionalNullableString,
  other_trigger_history_details: optionalNullableString,
});

const previousEpisodesSchema: z.ZodType<PreviousEpisodesRecord> = z.object({
  record_id: idSchema,
  previous_episode_history_id: optionalIdSchema,
  had_similar_previous_episodes: optionalNullableBoolean,
  age_at_onset: optionalNullableNumber,
  previous_episode_count: optionalNullableNumber,
  episode_course: optionalNullableString,
  wheal_manifestation: optionalNullableBoolean,
  angioedema_manifestation: optionalNullableBoolean,
  other_manifestation_details: optionalNullableString,
  previous_hospitalization: optionalNullableString,
  hospitalization_count: optionalNullableNumber,
  time_since_last_episode: optionalNullableNumber,
  previous_episode_course: optionalNullableString,
});

const infectionStatusSchema: z.ZodType<InfectionStatusRecord> = z.object({
  record_id: idSchema,
  infection_status_id: optionalIdSchema,
  cough: optionalNullableBoolean,
  sore_throat: optionalNullableBoolean,
  sneezing: optionalNullableBoolean,
  runny_nose: optionalNullableBoolean,
  respiratory_symptom_duration: optionalNullableNumber,
  respiratory_symptom_interval: optionalNullableNumber,
  painful_urination: optionalNullableBoolean,
  burning_urination: optionalNullableBoolean,
  urinary_symptom_duration: optionalNullableNumber,
  urinary_symptom_interval: optionalNullableNumber,
  acne: optionalNullableBoolean,
  skin_abscess: optionalNullableBoolean,
  skin_symptom_duration: optionalNullableNumber,
  skin_symptom_interval: optionalNullableNumber,
  other_infection_details: optionalNullableString,
  other_symptom_duration: optionalNullableNumber,
  other_symptom_interval: optionalNullableNumber,
});

const promsNullableNumber = zodOptionalStringNumber
  .optional()
  .transform(value => (value === undefined ? null : value));

const promsResultSchema: z.ZodType<PromsResultRecord> = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      proms_result_id: obj.proms_result_id ?? obj.proms_id,
      proms_id: obj.proms_id ?? obj.proms_result_id,
    };
  },
  z.object({
    proms_result_id: optionalIdSchema,
    proms_id: optionalIdSchema,
    exam_id: idSchema,
    record_id: optionalIdSchema,
    record_type: optionalNullableString,
    uct_score: promsNullableNumber,
    aect_score: promsNullableNumber,
    act_legacy_score: promsNullableNumber,
    dlqi_score: promsNullableNumber,
    cu_q2ol_score: promsNullableNumber,
    updated_at: optionalNullableString,
  }),
);

const activityAssessmentSchema: z.ZodType<ActivityAssessmentResponse> =
  z.object({
    assessment_id: optionalIdSchema,
    exam_id: idSchema,
    record_id: optionalIdSchema,
    record_type: optionalNullableString,
    has_seven_days_data: optionalNullableBoolean,
    assessor_id: optionalIdSchema,
    assessor_name: optionalNullableString,
    assessed_at: optionalNullableString,
    hss7_wheal_without_medication: promsNullableNumber,
    hss7_wheal_with_regular_medication: promsNullableNumber,
    hss7_wheal_with_irregular_medication: promsNullableNumber,
    iss7_itch_without_medication: promsNullableNumber,
    iss7_itch_with_regular_medication: promsNullableNumber,
    iss7_itch_with_irregular_medication: promsNullableNumber,
    uas7_total_without_medication: promsNullableNumber,
    uas7_total_with_regular_medication: promsNullableNumber,
    uas7_total_with_irregular_medication: promsNullableNumber,
    notes: optionalNullableString,
  });

export function toNumericIdIfPossible(id: string): number | string {
  const trimmed = id.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
}

export function assertOnlineForClinicalV3Write(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể lưu lên máy chủ khi mất kết nối mạng. Dữ liệu nháp cục bộ vẫn được giữ an toàn.',
      { code: 'NETWORK_ERROR' },
    );
  }
}

export function getDoctorClinicalErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === '1003') {
      return `Không có quyền (mã ${error.code}): Chỉ bác sĩ phụ trách hồ sơ mới được phép thực hiện thao tác này.`;
    }
    if (error.code === '1005' || error.status === 409) {
      return `Hồ sơ đã hoàn tất hoặc đã hủy (mã ${
        error.code ?? '1005'
      }), không thể chỉnh sửa.`;
    }
    if (error.status === 403) {
      return 'Không có quyền truy cập chức năng lâm sàng này (mã 403).';
    }
    if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') {
      return 'Mất kết nối mạng hoặc quá thời gian chờ. Thay đổi cục bộ được giữ trong bản nháp.';
    }
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Không thể xử lý dữ liệu lâm sàng. Vui lòng thử lại.';
}

export async function createExam(
  payload: CreateExamPayload,
): Promise<ExamRecord> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return examRecordSchema.parse(createExamMock(payload));
  }
  const response = await apiClient.post<SlideApiEnvelope<unknown>>(
    '/api/v1/exams',
    {
      ...payload,
      record_id: toNumericIdIfPossible(payload.record_id),
      clinic_id:
        payload.clinic_id != null
          ? toNumericIdIfPossible(payload.clinic_id)
          : undefined,
    },
  );
  return examRecordSchema.parse(response.data.data);
}

export async function getExamsByRecord(
  recordId: string,
  params?: { page?: number; page_size?: number },
): Promise<ExamRecord[]> {
  if (isMockEnabled('doctorClinical')) {
    return z.array(examRecordSchema).parse(getExamsByRecordMock(recordId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/exams',
    {
      params: {
        record_id: toNumericIdIfPossible(recordId),
        ...(params?.page !== undefined ? { page: params.page } : {}),
        ...(params?.page_size !== undefined
          ? { page_size: params.page_size }
          : {}),
      },
    },
  );
  return z.array(examRecordSchema).parse(response.data.data);
}

export async function getExamDetail(examId: string): Promise<ExamRecord> {
  if (isMockEnabled('doctorClinical')) {
    return examRecordSchema.parse(getExamDetailMock(examId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    `/api/v1/exams/${encodeURIComponent(examId)}`,
  );
  return examRecordSchema.parse(response.data.data);
}

export async function updateExam(
  examId: string,
  payload: UpdateExamPayload,
): Promise<ExamRecord> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return examRecordSchema.parse(updateExamMock(examId, payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    `/api/v1/exams/${encodeURIComponent(examId)}`,
    {
      ...payload,
      clinic_id:
        payload.clinic_id != null
          ? toNumericIdIfPossible(payload.clinic_id)
          : undefined,
    },
  );
  return examRecordSchema.parse(response.data.data);
}

export async function getPatientExamHistory(
  patientId: string,
): Promise<PatientExamHistoryItem[]> {
  if (isMockEnabled('doctorClinical')) {
    return z
      .array(patientExamHistoryItemSchema)
      .parse(getPatientExamHistoryMock(patientId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    `/api/v1/patients/${encodeURIComponent(patientId)}/medical-records/history`,
  );
  return z.array(patientExamHistoryItemSchema).parse(response.data.data);
}

export async function updateMedicalRecordAdministrative(
  recordId: string,
  payload: MedicalRecordAdministrativeUpdatePayload,
): Promise<MedicalRecordAdministrativeRecord> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return medicalRecordAdministrativeSchema.parse(
      updateMedicalRecordAdministrativeMock(recordId, payload),
    );
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    `/api/v1/medical-records/${encodeURIComponent(recordId)}`,
    payload,
  );
  return medicalRecordAdministrativeSchema.parse(response.data.data);
}

export async function upsertChronicExamFindings(
  payload: UpsertChronicExamFindingsPayload,
): Promise<ChronicExamFindings> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return chronicExamFindingsSchema.parse(
      upsertChronicExamFindingsMock(payload),
    );
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/chronic-exam-findings',
    payload,
  );
  return chronicExamFindingsSchema.parse(response.data.data);
}

export async function upsertAcuteExamFindings(
  payload: UpsertAcuteExamFindingsPayload,
): Promise<AcuteExamFindings> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return acuteExamFindingsSchema.parse(upsertAcuteExamFindingsMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/acute-exam-findings',
    payload,
  );
  return acuteExamFindingsSchema.parse(response.data.data);
}

export async function addVitalSigns(
  payload: AddVitalSignsPayload,
): Promise<VitalSignsEntry> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return vitalSignsEntrySchema.parse(addVitalSignsMock(payload));
  }
  const response = await apiClient.post<SlideApiEnvelope<unknown>>(
    '/api/v1/vital-signs',
    payload,
  );
  return vitalSignsEntrySchema.parse(response.data.data);
}

export async function getVitalSigns(
  examId: string,
): Promise<VitalSignsEntry[]> {
  if (isMockEnabled('doctorClinical')) {
    return z.array(vitalSignsEntrySchema).parse(getVitalSignsMock(examId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/vital-signs',
    { params: { exam_id: examId } },
  );
  return z.array(vitalSignsEntrySchema).parse(response.data.data);
}

export async function addLesionDetailsBulk(
  payload: AddLesionDetailsBulkPayload,
): Promise<LesionDetailRecord[]> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return z
      .array(lesionDetailRecordSchema)
      .parse(addLesionDetailsBulkMock(payload));
  }
  const response = await apiClient.post<SlideApiEnvelope<unknown>>(
    '/api/v1/lesion-details',
    payload,
  );
  return z.array(lesionDetailRecordSchema).parse(response.data.data);
}

export async function getLesionDetails(
  examId: string,
): Promise<LesionDetailRecord[]> {
  if (isMockEnabled('doctorClinical')) {
    return z
      .array(lesionDetailRecordSchema)
      .parse(getLesionDetailsMock(examId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/lesion-details',
    { params: { exam_id: examId } },
  );
  return z.array(lesionDetailRecordSchema).parse(response.data.data);
}

export async function updateLesionDetail(
  lesionDetailId: string,
  payload: UpdateLesionDetailPayload,
  recordType?: ClinicalRecordType,
): Promise<LesionDetailRecord> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return lesionDetailRecordSchema.parse(
      updateLesionDetailMock(lesionDetailId, payload),
    );
  }
  const encodedId = encodeURIComponent(lesionDetailId);
  const path = recordType
    ? `/api/v1/lesion-details/${encodeURIComponent(recordType)}/${encodedId}`
    : `/api/v1/lesion-details/${encodedId}`;
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    path,
    payload,
  );
  return lesionDetailRecordSchema.parse(response.data.data);
}

export async function deleteLesionDetail(
  lesionDetailId: string,
  recordType?: ClinicalRecordType,
): Promise<void> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    deleteLesionDetailMock(lesionDetailId);
    return;
  }
  const encodedId = encodeURIComponent(lesionDetailId);
  const path = recordType
    ? `/api/v1/lesion-details/${encodeURIComponent(recordType)}/${encodedId}`
    : `/api/v1/lesion-details/${encodedId}`;
  await apiClient.delete(path);
}

export async function upsertChronicDiagnosis(
  payload: UpsertChronicDiagnosisPayload,
): Promise<ChronicDiagnosis> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return chronicDiagnosisSchema.parse(upsertChronicDiagnosisMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/chronic-diagnosis',
    {
      ...payload,
      record_id: toNumericIdIfPossible(payload.record_id),
    },
  );
  return chronicDiagnosisSchema.parse(response.data.data);
}

export async function upsertAcuteDiagnosis(
  payload: UpsertAcuteDiagnosisPayload,
): Promise<AcuteDiagnosis> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return acuteDiagnosisSchema.parse(upsertAcuteDiagnosisMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/acute-diagnosis',
    {
      ...payload,
      record_id: toNumericIdIfPossible(payload.record_id),
    },
  );
  return acuteDiagnosisSchema.parse(response.data.data);
}

export async function upsertSelfHistory(
  payload: UpsertSelfHistoryPayload,
): Promise<SelfHistoryRecord> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return selfHistorySchema.parse(upsertSelfHistoryMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/self-history',
    {
      ...payload,
      record_id: toNumericIdIfPossible(payload.record_id),
    },
  );
  return selfHistorySchema.parse(response.data.data);
}

export async function upsertAllergyContext(
  payload: UpsertAllergyContextPayload,
): Promise<AllergyContextRecord> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return allergyContextSchema.parse(upsertAllergyContextMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/allergy-context',
    {
      ...payload,
      record_id: toNumericIdIfPossible(payload.record_id),
    },
  );
  return allergyContextSchema.parse(response.data.data);
}

export async function upsertPreviousEpisodes(
  payload: UpsertPreviousEpisodesPayload,
): Promise<PreviousEpisodesRecord> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return previousEpisodesSchema.parse(upsertPreviousEpisodesMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/previous-episodes',
    {
      ...payload,
      record_id: toNumericIdIfPossible(payload.record_id),
    },
  );
  return previousEpisodesSchema.parse(response.data.data);
}

export async function upsertInfectionStatus(
  payload: UpsertInfectionStatusPayload,
  options?: { recordType?: ClinicalRecordType },
): Promise<InfectionStatusRecord> {
  if (options?.recordType === 'MAN') {
    return infectionStatusSchema.parse({
      ...payload,
      infection_status_id: null,
    });
  }
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return infectionStatusSchema.parse(upsertInfectionStatusMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/infection-status',
    {
      ...payload,
      record_id: toNumericIdIfPossible(payload.record_id),
    },
  );
  return infectionStatusSchema.parse(response.data.data);
}

export async function getProms(examId: string): Promise<PromsResponse> {
  if (isMockEnabled('doctorClinical')) {
    return promsResultSchema.parse(getExamPromsMock(examId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/proms',
    {
      params: { exam_id: toNumericIdIfPossible(examId) },
    },
  );
  return promsResultSchema.parse(response.data.data);
}

export async function upsertProms(
  payload: UpsertPromsRequest,
): Promise<PromsResponse> {
  assertOnlineForClinicalV3Write();
  const examId = String(payload.exam_id);
  if (isMockEnabled('doctorClinical')) {
    return promsResultSchema.parse(upsertExamPromsMock(examId, payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/proms',
    {
      ...payload,
      exam_id: toNumericIdIfPossible(examId),
    },
  );
  return promsResultSchema.parse(response.data.data);
}

export async function getExamProms(examId: string): Promise<PromsResultRecord> {
  return getProms(examId);
}

export async function upsertExamProms(
  examId: string,
  payload: UpsertPromsPayload,
): Promise<PromsResultRecord> {
  return upsertProms({
    ...payload,
    exam_id: examId,
  });
}

export async function getActivityAssessment(
  examId: string,
): Promise<ActivityAssessmentResponse> {
  if (isMockEnabled('doctorClinical')) {
    return activityAssessmentSchema.parse(getActivityAssessmentMock(examId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/activity-assessments',
    {
      params: { exam_id: toNumericIdIfPossible(examId) },
    },
  );
  return activityAssessmentSchema.parse(response.data.data);
}

export async function upsertActivityAssessment(
  payload: UpsertActivityAssessmentRequest,
): Promise<ActivityAssessmentResponse> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return activityAssessmentSchema.parse(
      upsertActivityAssessmentMock(payload),
    );
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/activity-assessments',
    {
      ...payload,
      exam_id: toNumericIdIfPossible(String(payload.exam_id)),
    },
  );
  return activityAssessmentSchema.parse(response.data.data);
}
