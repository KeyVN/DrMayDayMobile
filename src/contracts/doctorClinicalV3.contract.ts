/**
 * Clinical V3 contracts aligned with DrMayDayBackend clinical controllers/DTOs
 * and doctor_mobile_mockup_v3_final.html (including local adapter models).
 */

export const CLINICAL_RECORD_TYPES = ['CAP', 'MAN'] as const;
export type ClinicalRecordType = (typeof CLINICAL_RECORD_TYPES)[number];

export const MEDICAL_RECORD_FAMILY_HISTORY_VALUES = [
  'Co',
  'Khong',
  'Khong ro',
] as const;
export type MedicalRecordFamilyHistoryValue =
  (typeof MEDICAL_RECORD_FAMILY_HISTORY_VALUES)[number];

export const MEDICAL_RECORD_TREATMENT_OUTCOMES = [
  'Khoi benh',
  'Do',
  'Khong do',
  'Nang hon',
  'Chet',
  'Bien chung',
] as const;
export type MedicalRecordTreatmentOutcome =
  (typeof MEDICAL_RECORD_TREATMENT_OUTCOMES)[number];

export const CHRONIC_PRIMARY_DIAGNOSES = [
  'CSU',
  'CIndU',
  'CSU + CIndU',
  'Phu mach don thuan',
] as const;
export type ChronicPrimaryDiagnosis =
  (typeof CHRONIC_PRIMARY_DIAGNOSES)[number];

export const CSU_SUBTYPES = [
  'CSU Type I',
  'CSU Type IIb',
  'Chong lap Type I + Type IIb',
  'Khong xac dinh',
] as const;
export type CsuSubtype = (typeof CSU_SUBTYPES)[number];

export const DISEASE_COURSE_MANIFESTATIONS = [
  'Chi san phu',
  'Chi phu mach',
  'San phu + phu mach',
] as const;
export type DiseaseCourseManifestation =
  (typeof DISEASE_COURSE_MANIFESTATIONS)[number];

export const CINDU_FLAG_KEYS = [
  'dermographism',
  'cholinergic_urticaria',
  'cold_urticaria',
  'adrenergic_urticaria',
  'aquagenic_urticaria',
  'solar_urticaria',
  'other_inducible_urticaria',
] as const;
export type CinduFlagKey = (typeof CINDU_FLAG_KEYS)[number];

export const LAB_TRI_STATE_RESULTS = [
  'Duong tinh',
  'Am tinh',
  'Chua lam',
] as const;
export type LabTriStateResult = (typeof LAB_TRI_STATE_RESULTS)[number];

export const LAB_BINARY_RESULTS = ['Duong tinh', 'Am tinh'] as const;
export type LabBinaryResult = (typeof LAB_BINARY_RESULTS)[number];

export const STIMULATION_TEST_RESULTS = ['Duong tinh', 'Am tinh'] as const;
export type StimulationTestResultValue =
  (typeof STIMULATION_TEST_RESULTS)[number];

export const STOP_MEDICATION_PURPOSES = [
  'Test huyet thanh tu than',
  'Test kich thich',
  'Khac',
] as const;
export type StopMedicationPurpose = (typeof STOP_MEDICATION_PURPOSES)[number];

export const PRESCRIPTION_STATUSES = [
  'DANG_DIEU_TRI',
  'HOAN_THANH',
  'HUY',
] as const;
export type LegacyPrescriptionStatus = (typeof PRESCRIPTION_STATUSES)[number];

// ---------------------------------------------------------------------------
// Exam & Medical Record Administrative Contracts
// ---------------------------------------------------------------------------

export interface ExamDoctorRef {
  doctor_id: string;
  doctor_name?: string | null;
}

export interface ExamClinicRef {
  clinic_id: string;
  clinic_name?: string | null;
}

export interface ChronicExamFindings {
  exam_id: string;
  record_type?: 'MAN';
  currently_has_wheals?: boolean | null;
  spontaneous_urticaria_predominant?: boolean | null;
  angioedema_during_episode?: boolean | null;
  currently_has_angioedema?: boolean | null;
  eyelid_swelling?: boolean | null;
  lip_swelling?: boolean | null;
  tongue_swelling?: boolean | null;
  laryngeal_swelling?: boolean | null;
  genital_swelling?: boolean | null;
  swelling_at_other_sites?: boolean | null;
  other_swelling_site_details?: string | null;
  angioedema_duration_without_medication?: string | null;
  aas7_score?: number | null;
  follow_up_diagnosis?: string | null;
  wheal_locations?: string | null;
  wheal_exacerbating_factors?: string | null;
  wheal_occurrence_context?: string | null;
  angioedema_episode_count?: number | null;
  angioedema_occurrence_context?: string | null;
  severe_angioedema_hospitalization_count?: number | null;
  angioedema_duration_with_medication?: string | null;
  angioedema_side?: string | null;
  spontaneous_urticaria_duration_weeks?: number | null;
  inducible_urticaria_predominant?: boolean | null;
  inducible_urticaria_duration_weeks?: number | null;
  equivalent_urticaria_pattern?: boolean | null;
  urticaria_pattern_unknown?: boolean | null;
  onset_order_relative_to_wheals?: string | null;
  angioedema_within_last_week?: boolean | null;
  occurrence_interval?: string | null;
  other_facial_swelling?: boolean | null;
  foot_swelling?: boolean | null;
  hand_swelling?: boolean | null;
  other_organ_abnormalities?: boolean | null;
  other_organ_abnormality_details?: string | null;
}

export interface UpsertChronicExamFindingsPayload {
  exam_id: string;
  currently_has_wheals?: boolean | null;
  co_anh_san_phu?: boolean | null;
  spontaneous_urticaria_predominant?: boolean | null;
  thoi_gian_ton_tai_san_phu?: string | null;
  angioedema_during_episode?: boolean | null;
  currently_has_angioedema?: boolean | null;
  co_anh_phu_mach?: boolean | null;
  eyelid_swelling?: boolean | null;
  lip_swelling?: boolean | null;
  tongue_swelling?: boolean | null;
  laryngeal_swelling?: boolean | null;
  phu_vi_tri_ban_tay_chan?: boolean | null;
  genital_swelling?: boolean | null;
  swelling_at_other_sites?: boolean | null;
  other_swelling_site_details?: string | null;
  angioedema_duration_without_medication?: string | null;
  aas7_score?: number | null;
  follow_up_diagnosis?: string | null;
  wheal_locations?: string | null;
  wheal_exacerbating_factors?: string | null;
  wheal_occurrence_context?: string | null;
  angioedema_episode_count?: number | null;
  angioedema_occurrence_context?: string | null;
  severe_angioedema_hospitalization_count?: number | null;
  angioedema_duration_with_medication?: string | null;
  angioedema_side?: string | null;
  spontaneous_urticaria_duration_weeks?: number | null;
  inducible_urticaria_predominant?: boolean | null;
  inducible_urticaria_duration_weeks?: number | null;
  equivalent_urticaria_pattern?: boolean | null;
  urticaria_pattern_unknown?: boolean | null;
  onset_order_relative_to_wheals?: string | null;
  angioedema_within_last_week?: boolean | null;
  occurrence_interval?: string | null;
  other_facial_swelling?: boolean | null;
  foot_swelling?: boolean | null;
  hand_swelling?: boolean | null;
  other_organ_abnormalities?: boolean | null;
  other_organ_abnormality_details?: string | null;
}

export interface AcuteExamFindings {
  exam_id: string;
  record_type?: 'CAP';
  has_wheals?: boolean | null;
  has_wheal_photos?: boolean | null;
  skin_symptoms?: string | null;
  respiratory_symptoms?: string | null;
  cardiovascular_symptoms?: string | null;
  gastrointestinal_symptoms?: string | null;
  vomiting_count?: number | null;
  respiratory_symptoms_vs_usual?: string | null;
  cardiovascular_symptoms_vs_usual?: string | null;
  gastrointestinal_symptoms_vs_usual?: string | null;
}

export interface UpsertAcuteExamFindingsPayload {
  exam_id: string;
  has_wheals?: boolean | null;
  has_wheal_photos?: boolean | null;
  trieu_chung_da_niem_mac?: boolean | null;
  skin_symptoms?: string | null;
  trieu_chung_ho_hap?: boolean | null;
  respiratory_symptoms?: string | null;
  trieu_chung_tuan_hoan?: boolean | null;
  cardiovascular_symptoms?: string | null;
  trieu_chung_tieu_hoa?: boolean | null;
  gastrointestinal_symptoms?: string | null;
  vomiting_count?: number | null;
  trieu_chung_khac?: string | null;
  respiratory_symptoms_vs_usual?: string | null;
  cardiovascular_symptoms_vs_usual?: string | null;
  gastrointestinal_symptoms_vs_usual?: string | null;
}

export interface ExamRecord {
  exam_id: string;
  record_id: string;
  doctor_id?: string | null;
  clinic_id?: string | null;
  record_type: ClinicalRecordType;
  exam_date?: string | null;
  visit_number?: number | null;
  exam_session_type?: string | null;
  serum_sample_collected?: boolean | null;
  has_fever?: boolean | null;
  fever_temperature_c?: number | null;
  follow_up_date?: string | null;
  visit_summary?: string | null;
  next_visit_plan?: string | null;
  instructions?: string | null;
  doctor?: ExamDoctorRef | null;
  clinic?: ExamClinicRef | null;
  clinical_findings?: ChronicExamFindings | AcuteExamFindings | null;
}

export interface CreateExamPayload {
  record_id: string;
  clinic_id?: string | null;
  exam_date?: string | null;
  visit_number?: number | null;
  exam_session_type?: string | null;
  serum_sample_collected?: boolean | null;
  has_fever?: boolean | null;
  fever_temperature_c?: number | null;
  follow_up_date?: string | null;
  visit_summary?: string | null;
  next_visit_plan?: string | null;
  instructions?: string | null;
}

export type UpdateExamPayload = Omit<
  CreateExamPayload,
  'record_id' | 'visit_number'
>;

export interface PatientExamHistoryItem {
  record_id: string;
  record_type: ClinicalRecordType;
  exam_id: string;
  visit_number?: number | null;
  exam_date?: string | null;
  doctor_id?: string | null;
  exam_session_type?: string | null;
  follow_up_date?: string | null;
}

export interface MedicalRecordAdministrativeUpdatePayload {
  status?: string | null;
  referral_diagnosis?: string | null;
  initial_clinic_diagnosis?: string | null;
  onset_duration_weeks?: number | null;
  first_examination_at?: string | null;
  outpatient_treatment_start_date?: string | null;
  outpatient_treatment_end_date?: string | null;
  insurance_treatment_outcome?: MedicalRecordTreatmentOutcome | string | null;
  family_history?: MedicalRecordFamilyHistoryValue | string | null;
  family_history_details?: string | null;
  treated_before_first_visit?: boolean | null;
}

export interface MedicalRecordAdministrativeRecord {
  record_id: string;
  patient_id: string;
  record_type: ClinicalRecordType;
  status: string;
  referral_diagnosis?: string | null;
  initial_clinic_diagnosis?: string | null;
  onset_duration_weeks?: number | null;
  first_examination_at?: string | null;
  outpatient_treatment_start_date?: string | null;
  outpatient_treatment_end_date?: string | null;
  insurance_treatment_outcome?: string | null;
  family_history?: string | null;
  family_history_details?: string | null;
  treated_before_first_visit?: boolean | null;
  full_name?: string | null;
}

// ---------------------------------------------------------------------------
// Vital Signs & Lesion Details
// ---------------------------------------------------------------------------

export interface VitalSignsEntry {
  vital_sign_id: string;
  exam_id: string;
  measured_at?: string | null;
  doctor_id?: string | null;
  consciousness_level?: string | null;
  temperature?: number | null;
  heart_rate?: number | null;
  systolic_blood_pressure?: number | null;
  diastolic_blood_pressure?: number | null;
  respiratory_rate?: number | null;
  oxygen_saturation?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AddVitalSignsPayload {
  exam_id: string;
  measured_at?: string | null;
  heart_rate?: number | null;
  systolic_blood_pressure?: number | null;
  diastolic_blood_pressure?: number | null;
  respiratory_rate?: number | null;
  oxygen_saturation?: number | null;
  consciousness_level?: string | null;
  temperature?: number | null;
  co_bat_thuong_co_quan?: boolean | null;
  bat_thuong_co_quan_ghi_ro?: string | null;
}

export interface LesionDetailRecord {
  lesion_detail_id: string;
  exam_id: string;
  record_type: ClinicalRecordType;
  location?: string | null;
  lesion_type?: string | null;
  maximum_size_mm?: number | null;
  other_lesion_type?: string | null;
  average_duration?: number | null;
  special_location_details?: string | null;
  wheal_characteristic_id?: string | null;
  wheal_characteristic_name?: string | null;
  minimum_size_mm?: number | null;
  uniform_size_mm?: number | null;
  size_type?: string | null;
  progression?: string | null;
  wheal_count?: number | null;
  associated_angioedema?: boolean | null;
  size?: number | null;
  duration?: number | null;
  measured_at?: string | null;
  medication_status?: string | null;
  quantity?: number | null;
}

export interface LesionDetailItemInput {
  location?: string | null;
  lesion_type?: string | null;
  maximum_size_mm?: number | null;
  minimum_size_mm?: number | null;
  uniform_size_mm?: number | null;
  size_type?: string | null;
  other_lesion_type?: string | null;
  average_duration?: number | null;
  progression?: string | null;
  wheal_count?: number | null;
  associated_angioedema?: boolean | null;
  special_location_details?: string | null;
  wheal_characteristic_id?: string | null;
  size?: number | null;
  duration?: number | null;
  measured_at?: string | null;
  medication_status?: string | null;
  quantity?: number | null;
}

export interface AddLesionDetailsBulkPayload {
  exam_id: string;
  items: LesionDetailItemInput[];
}

export type UpdateLesionDetailPayload = LesionDetailItemInput;

// ---------------------------------------------------------------------------
// Diagnosis & Clinical Context (CAP & MAN)
// ---------------------------------------------------------------------------

export interface ChronicDiagnosis {
  record_id: string;
  record_type?: 'MAN';
  primary_diagnosis?: ChronicPrimaryDiagnosis | null;
  csu_subtype?: CsuSubtype | null;
  dermographism?: boolean | null;
  cholinergic_urticaria?: boolean | null;
  cold_urticaria?: boolean | null;
  adrenergic_urticaria?: boolean | null;
  aquagenic_urticaria?: boolean | null;
  solar_urticaria?: boolean | null;
  other_inducible_urticaria?: boolean | null;
  other_inducible_urticaria_details?: string | null;
  disease_course_manifestation?: DiseaseCourseManifestation | null;
}

export type UpsertChronicDiagnosisPayload = Omit<
  ChronicDiagnosis,
  'record_type'
>;

export interface AcuteDiagnosis {
  record_id: string;
  record_type?: 'CAP';
  hospitalized?: boolean | null;
  diagnosed_anaphylactic_shock?: boolean | null;
  diagnosed_anaphylaxis?: boolean | null;
  diagnosed_severe_acute_urticaria?: boolean | null;
  diagnosed_common_acute_urticaria?: boolean | null;
  underlying_skin_disease_history?: string | null;
  underlying_respiratory_disease_history?: string | null;
  underlying_circulatory_disease_history?: string | null;
  cardiovascular_history_details?: string | null;
  chronic_gastrointestinal_history_details?: string | null;
  underlying_gastrointestinal_disease_history?: string | null;
  suspected_trigger_group?: string | null;
  suspected_trigger_this_episode?: boolean | null;
  suspected_trigger_name?: string | null;
  history_type?: string | null;
  previous_reaction?: boolean | null;
  exposure_to_onset_duration?: string | null;
  average_duration?: string | null;
  time_since_last_episode?: string | null;
  anaphylaxis_history_details?: string | null;
  allergy_history_details?: string | null;
  treated_for_current_episode?: boolean | null;
  age_at_first_onset?: number | null;
  previous_acute_urticaria_episode_count?: number | null;
  comorbid_conditions?: string | null;
}

export type UpsertAcuteDiagnosisPayload = Omit<AcuteDiagnosis, 'record_type'>;

export interface SelfHistoryRecord {
  record_id: string;
  personal_history_id?: string | null;
  atopic_history?: string | null;
  atopic_dermatitis?: boolean | null;
  asthma?: boolean | null;
  allergic_rhinitis?: boolean | null;
  other_atopic_condition?: boolean | null;
  other_atopic_condition_details?: string | null;
  thyroid_disease_history?: boolean | null;
  thyroid_disease_details?: string | null;
  autoimmune_disease_history?: boolean | null;
  autoimmune_disease_details?: string | null;
  allergy_history?: string | null;
  drug_allergy?: boolean | null;
  drug_allergy_details?: string | null;
  food_allergy?: boolean | null;
  food_allergy_details?: string | null;
  other_allergen_allergy?: boolean | null;
  other_allergen_allergy_details?: string | null;
  anaphylaxis_history?: boolean | null;
  anaphylaxis_history_details?: string | null;
  chronic_infection_history?: boolean | null;
  chronic_infection_history_details?: string | null;
  other_disease_history?: boolean | null;
  other_disease_history_details?: string | null;
}

export type UpsertSelfHistoryPayload = Omit<
  SelfHistoryRecord,
  'personal_history_id'
>;

export interface AllergyContextRecord {
  record_id: string;
  allergy_context_id?: string | null;
  suspected_food?: string | null;
  food_exposure_duration?: number | null;
  previous_food_reaction?: boolean | null;
  food_history_type?: string | null;
  food_history_details?: string | null;
  suspected_medication?: string | null;
  medication_exposure_duration?: number | null;
  previous_medication_reaction?: boolean | null;
  medication_history_type?: string | null;
  medication_history_details?: string | null;
  suspected_insect?: string | null;
  insect_exposure_duration?: number | null;
  previous_insect_reaction?: boolean | null;
  insect_history_type?: string | null;
  insect_history_details?: string | null;
  other_suspected_trigger?: string | null;
  other_symptom_duration?: number | null;
  previous_other_trigger_reaction?: boolean | null;
  other_trigger_history_type?: string | null;
  other_trigger_history_details?: string | null;
}

export type UpsertAllergyContextPayload = Omit<
  AllergyContextRecord,
  'allergy_context_id'
>;

export interface PreviousEpisodesRecord {
  record_id: string;
  previous_episode_history_id?: string | null;
  had_similar_previous_episodes?: boolean | null;
  age_at_onset?: number | null;
  previous_episode_count?: number | null;
  episode_course?: string | null;
  wheal_manifestation?: boolean | null;
  angioedema_manifestation?: boolean | null;
  other_manifestation_details?: string | null;
  previous_hospitalization?: string | null;
  hospitalization_count?: number | null;
  time_since_last_episode?: number | null;
  previous_episode_course?: string | null;
}

export type UpsertPreviousEpisodesPayload = Omit<
  PreviousEpisodesRecord,
  'previous_episode_history_id'
>;

export interface InfectionStatusRecord {
  record_id: string;
  infection_status_id?: string | null;
  cough?: boolean | null;
  sore_throat?: boolean | null;
  sneezing?: boolean | null;
  runny_nose?: boolean | null;
  respiratory_symptom_duration?: number | null;
  respiratory_symptom_interval?: number | null;
  painful_urination?: boolean | null;
  burning_urination?: boolean | null;
  urinary_symptom_duration?: number | null;
  urinary_symptom_interval?: number | null;
  acne?: boolean | null;
  skin_abscess?: boolean | null;
  skin_symptom_duration?: number | null;
  skin_symptom_interval?: number | null;
  other_infection_details?: string | null;
  other_symptom_duration?: number | null;
  other_symptom_interval?: number | null;
}

export type UpsertInfectionStatusPayload = Omit<
  InfectionStatusRecord,
  'infection_status_id'
>;

// ---------------------------------------------------------------------------
// Catalogs, Stimulation Tests, Labs, Stop Instructions & Attachments
// ---------------------------------------------------------------------------

export interface WhealCharacteristicItem {
  wheal_characteristic_id: string;
  characteristic_name: string;
  description?: string | null;
}

export interface TestTypeItem {
  test_type_id: string;
  test_type_name: string;
  procedure_method?: string | null;
  standard_duration?: number | null;
}

export interface StimulationTestSession {
  stimulation_test_session_id: string;
  exam_id: string;
  antihistamine_discontinued?: boolean | null;
  antihistamine_discontinuation_days?: number | null;
  corticosteroid_discontinued?: boolean | null;
  corticosteroid_discontinuation_days?: number | null;
}

export interface StimulationTestResultItem {
  stimulation_test_result_id: string;
  stimulation_test_session_id: string;
  test_type_id: string;
  test_type_name?: string | null;
  result: StimulationTestResultValue | string;
  other_trigger_name?: string | null;
  numeric_threshold?: number | null;
  text_threshold?: string | null;
  unit?: string | null;
  itch_nrs_score?: number | null;
  pain_nrs_score?: number | null;
  burning_nrs_score?: number | null;
}

export interface StimulationTestSessionDetail extends StimulationTestSession {
  results: StimulationTestResultItem[];
}

export interface UpsertStimulationTestSessionPayload {
  antihistamine_discontinued?: boolean | null;
  antihistamine_discontinuation_days?: number | null;
  corticosteroid_discontinued?: boolean | null;
  corticosteroid_discontinuation_days?: number | null;
}

export interface StimulationTestResultInput {
  test_type_id: string;
  result: StimulationTestResultValue | string;
  other_trigger_name?: string | null;
  numeric_threshold?: number | null;
  text_threshold?: string | null;
  unit?: string | null;
  itch_nrs_score?: number | null;
  pain_nrs_score?: number | null;
  burning_nrs_score?: number | null;
}

export interface CreateStimulationTestResultsPayload {
  items: StimulationTestResultInput[];
}

export type UpdateStimulationTestResultPayload =
  Partial<StimulationTestResultInput>;

export interface LabResultRecord {
  lab_result_id: string;
  record_id?: string | null;
  phien_kham_id: string;
  loai: ClinicalRecordType;
  wbc?: number | null;
  crp?: number | null;
  ige_toan_phan?: number | null;
  xet_nghiem_khac?: string | null;
  can_lam_sang_khac_ghi_chu?: string | null;
  thoi_diem_thuc_hien?: string | null;
  // CAP
  lym?: number | null;
  neu?: number | null;
  plt?: number | null;
  tryptase_cap?: number | null;
  tryptase_nen?: number | null;
  nlr?: number | null;
  plr?: number | null;
  // MAN
  test_huyet_thanh_tu_than?: LabTriStateResult | string | null;
  ige_khang_tpo_ket_qua?: LabTriStateResult | string | null;
  bat_ket_qua?: LabTriStateResult | string | null;
  ige_khang_il24_ket_qua?: LabTriStateResult | string | null;
  ana_hep2?: LabBinaryResult | string | null;
  asst_duong_kinh_mm?: number | null;
  eo?: number | null;
  ba_bach_cau?: number | null;
  anti_tpo?: number | null;
  tsh?: number | null;
  ft4?: number | null;
  ft3?: number | null;
  mau_lang_2h?: number | null;
  mau_lang_1h?: number | null;
  sieu_am_tuyen_giap?: string | null;
}

export interface UpsertLabResultsPayload {
  record_id: string;
  phien_kham_id: string;
  wbc?: number | null;
  crp?: number | null;
  ige_toan_phan?: number | null;
  xet_nghiem_khac?: string | null;
  can_lam_sang_khac_ghi_chu?: string | null;
  thoi_diem_thuc_hien?: string | null;
  // CAP
  lym?: number | null;
  neu?: number | null;
  plt?: number | null;
  tryptase_cap?: number | null;
  tryptase_nen?: number | null;
  // MAN
  test_huyet_thanh_tu_than?: LabTriStateResult | string | null;
  ige_khang_tpo_ket_qua?: LabTriStateResult | string | null;
  bat_ket_qua?: LabTriStateResult | string | null;
  ige_khang_il24_ket_qua?: LabTriStateResult | string | null;
  ana_hep2?: LabBinaryResult | string | null;
  asst_duong_kinh_mm?: number | null;
  eo?: number | null;
  ba_bach_cau?: number | null;
  anti_tpo?: number | null;
  tsh?: number | null;
  ft4?: number | null;
  ft3?: number | null;
  mau_lang_2h?: number | null;
  mau_lang_1h?: number | null;
  sieu_am_tuyen_giap?: string | null;
}

export interface LegacyPrescriptionItem {
  chi_tiet_id?: string | null;
  ma_thuoc?: string | null;
  ten_thuoc_bo_sung?: string | null;
  lieu_dung?: string | null;
  thoi_gian_dung?: string | null;
  ma_ke_hoach_dieu_tri?: string | null;
}

export interface LegacyPrescriptionRecord {
  prescription_id: string;
  record_id: string;
  phien_kham_id: string;
  ngay_ke_don?: string | null;
  trang_thai_don?: LegacyPrescriptionStatus | string | null;
  ghi_chu_dieu_tri?: string | null;
  ngung_thuoc_lan_sau: boolean;
  items: LegacyPrescriptionItem[];
}

export interface StopMedicationInstructionInput {
  thuoc_can_ngung: string;
  ngung_tu_ngay?: string | null;
  thoi_gian_ngung_ngay?: number | null;
  muc_dich?: StopMedicationPurpose | string | null;
  muc_dich_khac_ghi_ro?: string | null;
}

export interface StopMedicationInstruction
  extends StopMedicationInstructionInput {
  chi_dan_id?: string | null;
}

export interface UpsertStopMedicationPayload {
  don_thuoc_id: string;
  instructions: StopMedicationInstructionInput[];
}

export interface StopMedicationPlan {
  don_thuoc_id: string;
  ngung_thuoc_lan_sau: boolean;
  instructions: StopMedicationInstruction[];
  is_local_draft?: boolean;
  draft_saved_at?: string;
}

export interface RecordAttachmentItem {
  attachment_id: string;
  record_id: string;
  ten_tep_goc?: string | null;
  duong_dan_url: string;
  dinh_dang_tep?: string | null;
  loai_phuong_tien?: string | null;
  dung_luong_byte?: number | null;
  phan_loai_muc_dich?: string | null;
  mo_ta_tep?: string | null;
  thoi_diem_tao?: string | null;
}

export interface UploadRecordAttachmentPayload {
  record_id: string;
  uri: string;
  file_name: string;
  mime_type: string;
  purpose_category?: string;
  file_description?: string;
}

// ---------------------------------------------------------------------------
// PROMs & Activity Assessments API Contracts (OpenAPI 160.191.46.107:8090)
// ---------------------------------------------------------------------------

export interface PromsResultRecord {
  proms_result_id?: string | null;
  proms_id?: string | null;
  exam_id: string;
  record_id?: string | null;
  record_type?: ClinicalRecordType | string | null;
  uct_score?: number | null;
  aect_score?: number | null;
  act_legacy_score?: number | null;
  dlqi_score?: number | null;
  cu_q2ol_score?: number | null;
  updated_at?: string | null;
}

export type PromsResponse = PromsResultRecord;

export interface UpsertPromsPayload {
  uct_score?: number | null;
  aect_score?: number | null;
  act_legacy_score?: number | null;
  dlqi_score?: number | null;
  cu_q2ol_score?: number | null;
}

export interface UpsertPromsRequest extends UpsertPromsPayload {
  exam_id: string | number;
}

export interface ActivityAssessmentResponse {
  assessment_id?: string | null;
  exam_id: string;
  record_id?: string | null;
  record_type?: ClinicalRecordType | string | null;
  has_seven_days_data?: boolean | null;
  assessor_id?: string | null;
  assessor_name?: string | null;
  assessed_at?: string | null;
  hss7_wheal_without_medication?: number | null;
  hss7_wheal_with_regular_medication?: number | null;
  hss7_wheal_with_irregular_medication?: number | null;
  iss7_itch_without_medication?: number | null;
  iss7_itch_with_regular_medication?: number | null;
  iss7_itch_with_irregular_medication?: number | null;
  uas7_total_without_medication?: number | null;
  uas7_total_with_regular_medication?: number | null;
  uas7_total_with_irregular_medication?: number | null;
  notes?: string | null;
}

export interface UpsertActivityAssessmentRequest {
  exam_id: string | number;
  has_seven_days_data?: boolean | null;
  assessed_at?: string | null;
  hss7_wheal_without_medication?: number | null;
  hss7_wheal_with_regular_medication?: number | null;
  hss7_wheal_with_irregular_medication?: number | null;
  iss7_itch_without_medication?: number | null;
  iss7_itch_with_regular_medication?: number | null;
  iss7_itch_with_irregular_medication?: number | null;
  uas7_total_without_medication?: number | null;
  uas7_total_with_regular_medication?: number | null;
  uas7_total_with_irregular_medication?: number | null;
  notes?: string | null;
}

// ---------------------------------------------------------------------------
// 4 Local Adapters Contracts (MMKV / Assumption Layer)
// ---------------------------------------------------------------------------

export type ClinicalDraftSyncState = 'synced' | 'local_draft' | 'sync_error';

export type ClinicalPendingSyncOpType =
  | 'update_exam'
  | 'update_record_admin'
  | 'upsert_chronic_diagnosis'
  | 'upsert_acute_diagnosis'
  | 'upsert_chronic_findings'
  | 'upsert_acute_findings'
  | 'add_vital_signs'
  | 'upsert_self_history'
  | 'upsert_allergy_context'
  | 'upsert_previous_episodes'
  | 'upsert_infection_status'
  | 'upsert_lab_results'
  | 'upsert_stimulation_session'
  | 'create_stimulation_results'
  | 'upsert_proms';

export interface ClinicalPendingSyncOp {
  opKey: string;
  type: ClinicalPendingSyncOpType;
  payload: Record<string, unknown>;
  examId?: string | null;
  queuedAt: string;
}

export interface PriorMedicationEntry {
  id: string;
  medication_name: string;
  dosage_duration?: string | null;
  response_note?: string | null;
  updated_at: string;
}

export interface ClinicalDraftRecord {
  medicalRecordId: string;
  lastSavedAt: string;
  syncState: ClinicalDraftSyncState;
  lastErrorMessage?: string | null;
  sections: Record<string, unknown>;
  priorMedications: PriorMedicationEntry[];
  pendingOps?: ClinicalPendingSyncOp[];
}

export type DoctorScheduleFilter = 'today' | 'week' | 'follow_up' | 'all';

export interface DoctorScheduleItem {
  id: string;
  medicalRecordId: string;
  examId?: string | null;
  patientId: string;
  patientName: string;
  visitType: 'first_visit' | 'follow_up';
  visitNumber?: number | null;
  scheduledDate: string;
  scheduledTime?: string | null;
  status: string;
  diagnosisSummary?: string | null;
  source: 'backend' | 'local_adapter';
}

export interface DoctorScheduleResponse {
  reference_date: string;
  filter: DoctorScheduleFilter;
  total: number;
  items: DoctorScheduleItem[];
}

export const PROMS_SCORE_BOUNDS = {
  UCT: { min: 0, max: 16 },
  AECT: { min: 0, max: 16 },
  DLQI: { min: 0, max: 30 },
  'CU-Q2oL': { min: 0, max: 100 },
} as const;

export type PromsScaleKey = keyof typeof PROMS_SCORE_BOUNDS;

export interface PromsLocalScores {
  medicalRecordId: string;
  examId?: string | null;
  uct?: number | null;
  aect?: number | null;
  actLegacy?: number | null;
  dlqi?: number | null;
  cuQ2ol?: number | null;
  source: 'backend' | 'local_adapter';
  updatedAt: string;
}

export type ClinicalProvenanceSource =
  | 'HIS'
  | 'BN_NHAP'
  | 'HE_THONG'
  | 'BAC_SI';

export type ClinicalProvenanceLabel =
  | 'HIS'
  | 'BN nhập'
  | 'Hệ thống'
  | 'BS nhập';

export type HisSyncStatus = 'linked' | 'unlinked' | 'sync_error';

export interface ClinicalDataProvenance {
  source: ClinicalProvenanceSource;
  label: ClinicalProvenanceLabel;
  readOnly: boolean;
  description?: string;
}

export interface HisSourceSummary {
  medicalRecordId: string;
  patientId?: string | null;
  hisCode?: string | null;
  status: HisSyncStatus;
  lastSyncedAt?: string | null;
  errorMessage?: string | null;
  source: 'local_adapter';
  fieldProvenance: Record<string, ClinicalDataProvenance>;
}

export interface DoctorSignAuditReceipt {
  medicalRecordId: string;
  doctorId: string;
  doctorName: string;
  practiceLicenseCode: string;
  signatureData?: string | null;
  pinVerified: boolean;
  pinVerificationMode?: 'exact_match' | 'format_only_assumption';
  signedAt: string;
  instructions?: string | null;
  recordStatus: 'completed';
  source: 'local_adapter';
}
