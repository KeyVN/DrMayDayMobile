import {
  PROMS_SCORE_BOUNDS,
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
  type CreateStimulationTestResultsPayload,
  type ExamRecord,
  type InfectionStatusRecord,
  type LabResultRecord,
  type LegacyPrescriptionRecord,
  type LesionDetailRecord,
  type MedicalRecordAdministrativeRecord,
  type MedicalRecordAdministrativeUpdatePayload,
  type PatientExamHistoryItem,
  type PreviousEpisodesRecord,
  type PromsResultRecord,
  type RecordAttachmentItem,
  type SelfHistoryRecord,
  type StimulationTestResultItem,
  type StimulationTestSession,
  type StimulationTestSessionDetail,
  type StopMedicationPlan,
  type TestTypeItem,
  type UpdateExamPayload,
  type UpdateLesionDetailPayload,
  type UpdateStimulationTestResultPayload,
  type UploadRecordAttachmentPayload,
  type UpsertAcuteDiagnosisPayload,
  type UpsertAcuteExamFindingsPayload,
  type UpsertActivityAssessmentRequest,
  type UpsertAllergyContextPayload,
  type UpsertChronicDiagnosisPayload,
  type UpsertChronicExamFindingsPayload,
  type UpsertInfectionStatusPayload,
  type UpsertLabResultsPayload,
  type UpsertPreviousEpisodesPayload,
  type UpsertPromsPayload,
  type UpsertSelfHistoryPayload,
  type UpsertStimulationTestSessionPayload,
  type UpsertStopMedicationPayload,
  type VitalSignsEntry,
  type WhealCharacteristicItem,
} from '../../../contracts/doctorClinicalV3.contract';
import { ApiError } from '../../../core/api/apiClient';

interface MockClinicalState {
  nextId: number;
  records: Map<string, MedicalRecordAdministrativeRecord>;
  exams: Map<string, ExamRecord>;
  chronicFindings: Map<string, ChronicExamFindings>;
  acuteFindings: Map<string, AcuteExamFindings>;
  vitalSigns: Map<string, VitalSignsEntry[]>;
  lesionDetails: Map<string, LesionDetailRecord[]>;
  chronicDiagnoses: Map<string, ChronicDiagnosis>;
  acuteDiagnoses: Map<string, AcuteDiagnosis>;
  selfHistories: Map<string, SelfHistoryRecord>;
  allergyContexts: Map<string, AllergyContextRecord>;
  previousEpisodes: Map<string, PreviousEpisodesRecord>;
  infectionStatuses: Map<string, InfectionStatusRecord>;
  whealCharacteristics: WhealCharacteristicItem[];
  testTypes: TestTypeItem[];
  stimulationSessions: Map<string, StimulationTestSessionDetail>;
  labResults: Map<string, LabResultRecord>;
  prescriptions: Map<string, LegacyPrescriptionRecord>;
  stopPlans: Map<string, StopMedicationPlan>;
  attachments: Map<string, RecordAttachmentItem[]>;
  promsByExamId: Map<string, PromsResultRecord>;
  activityAssessmentsByExamId: Map<string, ActivityAssessmentResponse>;
}

const DEFAULT_WHEAL_CHARACTERISTICS: WhealCharacteristicItem[] = [
  {
    wheal_characteristic_id: '1',
    characteristic_name: 'Kích thước sẩn phù',
    description: 'Đường kính tối đa, tối thiểu hoặc đồng nhất (mm)',
  },
  {
    wheal_characteristic_id: '2',
    characteristic_name: 'Thời gian tồn tại sẩn phù',
    description: 'Thời gian sẩn phù tồn tại trên da (giờ)',
  },
  {
    wheal_characteristic_id: '3',
    characteristic_name: 'Màu sắc & hình thái sẩn phù',
    description: 'Đỏ hồng, trắng nhạt trung tâm, có quầng ban đỏ',
  },
];

const DEFAULT_TEST_TYPES: TestTypeItem[] = [
  {
    test_type_id: '1',
    test_type_name: 'Da vẽ nổi (Dermographism)',
    procedure_method: 'FricTest',
    standard_duration: 10,
  },
  {
    test_type_id: '2',
    test_type_name: 'Mày đay do lạnh (Cold)',
    procedure_method: 'TempTest / Ice cube',
    standard_duration: 10,
  },
  {
    test_type_id: '3',
    test_type_name: 'Mày đay Cholinergic',
    procedure_method: 'Gắng sức / Tắm nóng',
    standard_duration: 15,
  },
  {
    test_type_id: '4',
    test_type_name: 'Mày đay do nóng (Heat)',
    procedure_method: 'TempTest nhiệt',
    standard_duration: 10,
  },
  {
    test_type_id: '5',
    test_type_name: 'Mày đay áp lực chậm (Delayed pressure)',
    procedure_method: 'Treo tạ chuẩn',
    standard_duration: 360,
  },
  {
    test_type_id: '6',
    test_type_name: 'Mày đay do ánh sáng (Solar)',
    procedure_method: 'Chiếu UVA/UVB/ánh sáng nhìn thấy',
    standard_duration: 15,
  },
  {
    test_type_id: '7',
    test_type_name: 'Mày đay do nước (Aquagenic)',
    procedure_method: 'Đắp gạc nước 35°C',
    standard_duration: 30,
  },
];

function createInitialState(): MockClinicalState {
  const records = new Map<string, MedicalRecordAdministrativeRecord>([
    [
      'mr-001',
      {
        record_id: 'mr-001',
        patient_id: 'pat-1',
        record_type: 'MAN',
        status: 'in_progress',
        onset_duration_weeks: 8,
        family_history: 'Khong',
        treated_before_first_visit: true,
        full_name: 'Nguyễn Thị Mai',
      },
    ],
    [
      'mr-002',
      {
        record_id: 'mr-002',
        patient_id: 'pat-2',
        record_type: 'CAP',
        status: 'pending',
        onset_duration_weeks: 1,
        family_history: 'Khong ro',
        treated_before_first_visit: false,
        full_name: 'Trần Quốc Long',
      },
    ],
  ]);

  const exams = new Map<string, ExamRecord>([
    [
      '1001',
      {
        exam_id: '1001',
        record_id: 'mr-001',
        doctor_id: 'doc-1',
        clinic_id: '1',
        record_type: 'MAN',
        exam_date: '2026-09-29',
        visit_number: 2,
        exam_session_type: 'TAI_KHAM',
        serum_sample_collected: true,
        has_fever: false,
        follow_up_date: '2026-10-13',
        visit_summary: 'CSU + CIndU kiểm soát chưa đạt',
        doctor: { doctor_id: 'doc-1', doctor_name: 'BS. Nguyễn Minh An' },
        clinic: { clinic_id: '1', clinic_name: 'Phòng khám Mày đay' },
      },
    ],
    [
      '1002',
      {
        exam_id: '1002',
        record_id: 'mr-002',
        doctor_id: 'doc-1',
        clinic_id: '1',
        record_type: 'CAP',
        exam_date: '2026-09-29',
        visit_number: 1,
        exam_session_type: 'KHAM_LAN_DAU',
        serum_sample_collected: false,
        has_fever: false,
        doctor: { doctor_id: 'doc-1', doctor_name: 'BS. Nguyễn Minh An' },
        clinic: { clinic_id: '1', clinic_name: 'Phòng khám Mày đay' },
      },
    ],
  ]);

  const prescriptions = new Map<string, LegacyPrescriptionRecord>([
    [
      'rx-v3-1',
      {
        prescription_id: 'rx-v3-1',
        record_id: 'mr-001',
        phien_kham_id: '1001',
        ngay_ke_don: '2026-09-29',
        trang_thai_don: 'DANG_DIEU_TRI',
        ghi_chu_dieu_tri: 'Dùng kháng H1 thế hệ 2 buổi tối',
        ngung_thuoc_lan_sau: false,
        items: [
          {
            chi_tiet_id: 'rx-item-1',
            ma_thuoc: 'MED-CET-10',
            lieu_dung: '10 mg x 1 lần/ngày',
            thoi_gian_dung: '14 ngày',
          },
        ],
      },
    ],
  ]);

  return {
    nextId: 2000,
    records,
    exams,
    chronicFindings: new Map(),
    acuteFindings: new Map(),
    vitalSigns: new Map(),
    lesionDetails: new Map(),
    chronicDiagnoses: new Map(),
    acuteDiagnoses: new Map(),
    selfHistories: new Map(),
    allergyContexts: new Map(),
    previousEpisodes: new Map(),
    infectionStatuses: new Map(),
    whealCharacteristics: DEFAULT_WHEAL_CHARACTERISTICS,
    testTypes: DEFAULT_TEST_TYPES,
    stimulationSessions: new Map(),
    labResults: new Map(),
    prescriptions,
    stopPlans: new Map(),
    attachments: new Map(),
    promsByExamId: new Map(),
    activityAssessmentsByExamId: new Map(),
  };
}

let state = createInitialState();

export function resetDoctorClinicalMockStore(): void {
  state = createInitialState();
}

function nextStringId(): string {
  state.nextId += 1;
  return String(state.nextId);
}

function requireRecord(recordId: string): MedicalRecordAdministrativeRecord {
  const found = state.records.get(recordId);
  if (found) {
    return found;
  }
  const created: MedicalRecordAdministrativeRecord = {
    record_id: recordId,
    patient_id: 'pat-1',
    record_type: 'MAN',
    status: 'in_progress',
  };
  state.records.set(recordId, created);
  return created;
}

function requireExam(examId: string): ExamRecord {
  const found = state.exams.get(examId);
  if (!found) {
    throw new ApiError(`Không tìm thấy phiên khám ${examId}`, {
      code: '1004',
      status: 404,
    });
  }
  return found;
}

export function createExamMock(payload: CreateExamPayload): ExamRecord {
  const record = requireRecord(payload.record_id);
  const existingExams = Array.from(state.exams.values()).filter(
    item => item.record_id === payload.record_id,
  );
  const visitNumber =
    payload.visit_number ??
    existingExams.reduce(
      (max, item) => Math.max(max, item.visit_number ?? 0),
      0,
    ) + 1;
  const examId = nextStringId();
  const created: ExamRecord = {
    exam_id: examId,
    record_id: payload.record_id,
    doctor_id: 'doc-1',
    clinic_id: payload.clinic_id ?? '1',
    record_type: record.record_type,
    exam_date: payload.exam_date ?? new Date().toISOString().slice(0, 10),
    visit_number: visitNumber,
    exam_session_type: payload.exam_session_type ?? 'TAI_KHAM',
    serum_sample_collected: payload.serum_sample_collected ?? false,
    has_fever: payload.has_fever ?? false,
    fever_temperature_c: payload.fever_temperature_c ?? null,
    follow_up_date: payload.follow_up_date ?? null,
    visit_summary: payload.visit_summary ?? null,
    next_visit_plan: payload.next_visit_plan ?? null,
    instructions: payload.instructions ?? null,
  };
  state.exams.set(examId, created);
  return created;
}

export function getExamsByRecordMock(recordId: string): ExamRecord[] {
  return Array.from(state.exams.values())
    .filter(item => item.record_id === recordId)
    .sort((a, b) => (a.visit_number ?? 0) - (b.visit_number ?? 0));
}

export function getExamDetailMock(examId: string): ExamRecord {
  const exam = requireExam(examId);
  const clinical_findings =
    exam.record_type === 'CAP'
      ? state.acuteFindings.get(examId) ?? null
      : state.chronicFindings.get(examId) ?? null;
  return {
    ...exam,
    clinical_findings,
  };
}

export function updateExamMock(
  examId: string,
  payload: UpdateExamPayload,
): ExamRecord {
  const exam = requireExam(examId);
  const updated: ExamRecord = {
    ...exam,
    ...payload,
  };
  state.exams.set(examId, updated);
  return updated;
}

export function getPatientExamHistoryMock(
  patientId: string,
): PatientExamHistoryItem[] {
  const matchingRecordIds = new Set(
    Array.from(state.records.values())
      .filter(record => record.patient_id === patientId)
      .map(record => record.record_id),
  );
  return Array.from(state.exams.values())
    .filter(exam => matchingRecordIds.has(exam.record_id))
    .map(exam => ({
      record_id: exam.record_id,
      record_type: exam.record_type,
      exam_id: exam.exam_id,
      visit_number: exam.visit_number ?? null,
      exam_date: exam.exam_date ?? null,
      doctor_id: exam.doctor_id ?? null,
      exam_session_type: exam.exam_session_type ?? null,
      follow_up_date: exam.follow_up_date ?? null,
    }));
}

export function updateMedicalRecordAdministrativeMock(
  recordId: string,
  payload: MedicalRecordAdministrativeUpdatePayload,
): MedicalRecordAdministrativeRecord {
  const record = requireRecord(recordId);
  const updated: MedicalRecordAdministrativeRecord = {
    ...record,
    status: payload.status ?? record.status,
    referral_diagnosis:
      payload.referral_diagnosis ?? record.referral_diagnosis ?? null,
    initial_clinic_diagnosis:
      payload.initial_clinic_diagnosis ??
      record.initial_clinic_diagnosis ??
      null,
    onset_duration_weeks:
      payload.onset_duration_weeks ?? record.onset_duration_weeks ?? null,
    first_examination_at:
      payload.first_examination_at ?? record.first_examination_at ?? null,
    outpatient_treatment_start_date:
      payload.outpatient_treatment_start_date ??
      record.outpatient_treatment_start_date ??
      null,
    outpatient_treatment_end_date:
      payload.outpatient_treatment_end_date ??
      record.outpatient_treatment_end_date ??
      null,
    insurance_treatment_outcome:
      payload.insurance_treatment_outcome ??
      record.insurance_treatment_outcome ??
      null,
    family_history: payload.family_history ?? record.family_history ?? null,
    family_history_details:
      payload.family_history_details ?? record.family_history_details ?? null,
    treated_before_first_visit:
      payload.treated_before_first_visit ??
      record.treated_before_first_visit ??
      null,
  };
  state.records.set(recordId, updated);
  return updated;
}

export function upsertChronicExamFindingsMock(
  payload: UpsertChronicExamFindingsPayload,
): ChronicExamFindings {
  const exam = requireExam(payload.exam_id);
  if (exam.record_type !== 'MAN') {
    throw new ApiError('Phiên khám không phải loại mạn tính (MAN)', {
      code: '1002',
      status: 400,
    });
  }
  const next: ChronicExamFindings = {
    ...state.chronicFindings.get(payload.exam_id),
    ...payload,
    record_type: 'MAN',
  };
  state.chronicFindings.set(payload.exam_id, next);
  return next;
}

export function upsertAcuteExamFindingsMock(
  payload: UpsertAcuteExamFindingsPayload,
): AcuteExamFindings {
  const exam = requireExam(payload.exam_id);
  if (exam.record_type !== 'CAP') {
    throw new ApiError('Phiên khám không phải loại cấp tính (CAP)', {
      code: '1002',
      status: 400,
    });
  }
  const next: AcuteExamFindings = {
    ...state.acuteFindings.get(payload.exam_id),
    ...payload,
    record_type: 'CAP',
  };
  state.acuteFindings.set(payload.exam_id, next);
  return next;
}

export function addVitalSignsMock(
  payload: AddVitalSignsPayload,
): VitalSignsEntry {
  requireExam(payload.exam_id);
  const now = new Date().toISOString();
  const entry: VitalSignsEntry = {
    vital_sign_id: nextStringId(),
    exam_id: payload.exam_id,
    measured_at: payload.measured_at ?? now,
    doctor_id: 'doc-1',
    consciousness_level: payload.consciousness_level ?? null,
    temperature: payload.temperature ?? null,
    heart_rate: payload.heart_rate ?? null,
    systolic_blood_pressure: payload.systolic_blood_pressure ?? null,
    diastolic_blood_pressure: payload.diastolic_blood_pressure ?? null,
    respiratory_rate: payload.respiratory_rate ?? null,
    oxygen_saturation: payload.oxygen_saturation ?? null,
    created_at: now,
    updated_at: now,
  };
  const existing = state.vitalSigns.get(payload.exam_id) ?? [];
  state.vitalSigns.set(payload.exam_id, [...existing, entry]);
  return entry;
}

export function getVitalSignsMock(examId: string): VitalSignsEntry[] {
  return state.vitalSigns.get(examId) ?? [];
}

export function addLesionDetailsBulkMock(
  payload: AddLesionDetailsBulkPayload,
): LesionDetailRecord[] {
  const exam = requireExam(payload.exam_id);
  const existing = state.lesionDetails.get(payload.exam_id) ?? [];
  const created = payload.items.map(item => {
    const characteristic = item.wheal_characteristic_id
      ? state.whealCharacteristics.find(
          c => c.wheal_characteristic_id === item.wheal_characteristic_id,
        )
      : undefined;
    return {
      lesion_detail_id: nextStringId(),
      exam_id: payload.exam_id,
      record_type: exam.record_type,
      ...item,
      wheal_characteristic_name: characteristic?.characteristic_name ?? null,
    } satisfies LesionDetailRecord;
  });
  state.lesionDetails.set(payload.exam_id, [...existing, ...created]);
  return created;
}

export function getLesionDetailsMock(examId: string): LesionDetailRecord[] {
  return state.lesionDetails.get(examId) ?? [];
}

export function updateLesionDetailMock(
  lesionDetailId: string,
  payload: UpdateLesionDetailPayload,
  _recordType?: ClinicalRecordType,
): LesionDetailRecord {
  for (const [examId, list] of state.lesionDetails.entries()) {
    const idx = list.findIndex(
      item => item.lesion_detail_id === lesionDetailId,
    );
    if (idx >= 0) {
      const updated: LesionDetailRecord = {
        ...list[idx],
        ...payload,
      };
      const nextList = [...list];
      nextList[idx] = updated;
      state.lesionDetails.set(examId, nextList);
      return updated;
    }
  }
  throw new ApiError(`Không tìm thấy chi tiết tổn thương ${lesionDetailId}`, {
    code: '1004',
    status: 404,
  });
}

export function deleteLesionDetailMock(
  lesionDetailId: string,
  _recordType?: ClinicalRecordType,
): void {
  for (const [examId, list] of state.lesionDetails.entries()) {
    const filtered = list.filter(
      item => item.lesion_detail_id !== lesionDetailId,
    );
    if (filtered.length !== list.length) {
      state.lesionDetails.set(examId, filtered);
      return;
    }
  }
  throw new ApiError(`Không tìm thấy chi tiết tổn thương ${lesionDetailId}`, {
    code: '1004',
    status: 404,
  });
}

export function upsertChronicDiagnosisMock(
  payload: UpsertChronicDiagnosisPayload,
): ChronicDiagnosis {
  const record = requireRecord(payload.record_id);
  if (record.record_type !== 'MAN') {
    throw new ApiError('Hồ sơ bệnh án không phải mạn tính (MAN)', {
      code: '1002',
      status: 400,
    });
  }
  const saved: ChronicDiagnosis = {
    ...payload,
    record_type: 'MAN',
  };
  state.chronicDiagnoses.set(payload.record_id, saved);
  return saved;
}

export function upsertAcuteDiagnosisMock(
  payload: UpsertAcuteDiagnosisPayload,
): AcuteDiagnosis {
  const record = requireRecord(payload.record_id);
  if (record.record_type !== 'CAP') {
    throw new ApiError('Hồ sơ bệnh án không phải cấp tính (CAP)', {
      code: '1002',
      status: 400,
    });
  }
  const saved: AcuteDiagnosis = {
    ...payload,
    record_type: 'CAP',
  };
  state.acuteDiagnoses.set(payload.record_id, saved);
  return saved;
}

export function upsertSelfHistoryMock(
  payload: UpsertSelfHistoryPayload,
): SelfHistoryRecord {
  const existing = state.selfHistories.get(payload.record_id);
  const saved: SelfHistoryRecord = {
    ...payload,
    personal_history_id: existing?.personal_history_id ?? nextStringId(),
  };
  state.selfHistories.set(payload.record_id, saved);
  return saved;
}

export function upsertAllergyContextMock(
  payload: UpsertAllergyContextPayload,
): AllergyContextRecord {
  const existing = state.allergyContexts.get(payload.record_id);
  const saved: AllergyContextRecord = {
    ...payload,
    allergy_context_id: existing?.allergy_context_id ?? nextStringId(),
  };
  state.allergyContexts.set(payload.record_id, saved);
  return saved;
}

export function upsertPreviousEpisodesMock(
  payload: UpsertPreviousEpisodesPayload,
): PreviousEpisodesRecord {
  const existing = state.previousEpisodes.get(payload.record_id);
  const saved: PreviousEpisodesRecord = {
    ...payload,
    previous_episode_history_id:
      existing?.previous_episode_history_id ?? nextStringId(),
  };
  state.previousEpisodes.set(payload.record_id, saved);
  return saved;
}

export function upsertInfectionStatusMock(
  payload: UpsertInfectionStatusPayload,
): InfectionStatusRecord {
  const existing = state.infectionStatuses.get(payload.record_id);
  const saved: InfectionStatusRecord = {
    ...payload,
    infection_status_id: existing?.infection_status_id ?? nextStringId(),
  };
  state.infectionStatuses.set(payload.record_id, saved);
  return saved;
}

export function getWhealCharacteristicsMock(): WhealCharacteristicItem[] {
  return state.whealCharacteristics;
}

export function getTestTypesMock(): TestTypeItem[] {
  return state.testTypes;
}

export function upsertStimulationTestSessionMock(
  _recordId: string,
  examId: string,
  payload: UpsertStimulationTestSessionPayload,
): StimulationTestSession {
  const existing = state.stimulationSessions.get(examId);
  const next: StimulationTestSessionDetail = {
    stimulation_test_session_id:
      existing?.stimulation_test_session_id ?? nextStringId(),
    exam_id: examId,
    antihistamine_discontinued: payload.antihistamine_discontinued ?? null,
    antihistamine_discontinuation_days:
      payload.antihistamine_discontinuation_days ?? null,
    corticosteroid_discontinued: payload.corticosteroid_discontinued ?? null,
    corticosteroid_discontinuation_days:
      payload.corticosteroid_discontinuation_days ?? null,
    results: existing?.results ?? [],
  };
  state.stimulationSessions.set(examId, next);
  return {
    stimulation_test_session_id: next.stimulation_test_session_id,
    exam_id: next.exam_id,
    antihistamine_discontinued: next.antihistamine_discontinued,
    antihistamine_discontinuation_days: next.antihistamine_discontinuation_days,
    corticosteroid_discontinued: next.corticosteroid_discontinued,
    corticosteroid_discontinuation_days:
      next.corticosteroid_discontinuation_days,
  };
}

export function getStimulationTestSessionMock(
  _recordId: string,
  examId: string,
): StimulationTestSessionDetail {
  const existing = state.stimulationSessions.get(examId);
  if (!existing) {
    throw new ApiError('Phiên test kích thích chưa được khởi tạo', {
      code: '1004',
      status: 404,
    });
  }
  return existing;
}

export function createStimulationTestResultsMock(
  _recordId: string,
  examId: string,
  payload: CreateStimulationTestResultsPayload,
): StimulationTestResultItem[] {
  const session = getStimulationTestSessionMock(_recordId, examId);
  const created: StimulationTestResultItem[] = payload.items.map(item => {
    const testType = state.testTypes.find(
      t => t.test_type_id === item.test_type_id,
    );
    return {
      stimulation_test_result_id: nextStringId(),
      stimulation_test_session_id: session.stimulation_test_session_id,
      test_type_id: item.test_type_id,
      test_type_name: testType?.test_type_name ?? null,
      result: item.result,
      other_trigger_name: item.other_trigger_name ?? null,
      numeric_threshold: item.numeric_threshold ?? null,
      text_threshold: item.text_threshold ?? null,
      unit: item.unit ?? null,
      itch_nrs_score: item.itch_nrs_score ?? null,
      pain_nrs_score: item.pain_nrs_score ?? null,
      burning_nrs_score: item.burning_nrs_score ?? null,
    };
  });
  state.stimulationSessions.set(examId, {
    ...session,
    results: [...session.results, ...created],
  });
  return created;
}

export function updateStimulationTestResultMock(
  resultId: string,
  payload: UpdateStimulationTestResultPayload,
): StimulationTestResultItem {
  for (const [examId, session] of state.stimulationSessions.entries()) {
    const idx = session.results.findIndex(
      item => item.stimulation_test_result_id === resultId,
    );
    if (idx >= 0) {
      const updated: StimulationTestResultItem = {
        ...session.results[idx],
        ...payload,
      };
      const nextResults = [...session.results];
      nextResults[idx] = updated;
      state.stimulationSessions.set(examId, {
        ...session,
        results: nextResults,
      });
      return updated;
    }
  }
  throw new ApiError(`Không tìm thấy kết quả test kích thích ${resultId}`, {
    code: '1004',
    status: 404,
  });
}

export function deleteStimulationTestResultMock(resultId: string): void {
  for (const [examId, session] of state.stimulationSessions.entries()) {
    const filtered = session.results.filter(
      item => item.stimulation_test_result_id !== resultId,
    );
    if (filtered.length !== session.results.length) {
      state.stimulationSessions.set(examId, {
        ...session,
        results: filtered,
      });
      return;
    }
  }
  throw new ApiError(`Không tìm thấy kết quả test kích thích ${resultId}`, {
    code: '1004',
    status: 404,
  });
}

export function upsertLabResultsMock(
  payload: UpsertLabResultsPayload,
): LabResultRecord {
  const exam = requireExam(payload.phien_kham_id);
  const existing = state.labResults.get(payload.phien_kham_id);
  const record: LabResultRecord = {
    ...payload,
    lab_result_id: existing?.lab_result_id ?? nextStringId(),
    loai: exam.record_type,
    nlr:
      exam.record_type === 'CAP' &&
      payload.neu != null &&
      payload.lym != null &&
      payload.lym > 0
        ? Number((payload.neu / payload.lym).toFixed(2))
        : null,
    plr:
      exam.record_type === 'CAP' &&
      payload.plt != null &&
      payload.lym != null &&
      payload.lym > 0
        ? Number((payload.plt / payload.lym).toFixed(2))
        : null,
  };
  state.labResults.set(payload.phien_kham_id, record);
  return record;
}

export function getLabResultsMock(examId: string): LabResultRecord {
  const existing = state.labResults.get(examId);
  if (!existing) {
    throw new ApiError(`Phiên khám ${examId} chưa có kết quả cận lâm sàng`, {
      code: '1004',
      status: 404,
    });
  }
  return existing;
}

export function getLegacyPrescriptionsMock(params: {
  examId?: string;
  recordId?: string;
}): LegacyPrescriptionRecord[] {
  return Array.from(state.prescriptions.values()).filter(rx => {
    if (params.examId && rx.phien_kham_id !== params.examId) {
      return false;
    }
    if (params.recordId && rx.record_id !== params.recordId) {
      return false;
    }
    return true;
  });
}

export function upsertStopMedicationInstructionsMock(
  payload: UpsertStopMedicationPayload,
): StopMedicationPlan {
  const rx = state.prescriptions.get(payload.don_thuoc_id);
  if (!rx) {
    throw new ApiError(`Không tìm thấy đơn thuốc ${payload.don_thuoc_id}`, {
      code: '1004',
      status: 404,
    });
  }
  const hasInstructions = payload.instructions.length > 0;
  state.prescriptions.set(payload.don_thuoc_id, {
    ...rx,
    ngung_thuoc_lan_sau: hasInstructions,
  });
  const plan: StopMedicationPlan = {
    don_thuoc_id: payload.don_thuoc_id,
    ngung_thuoc_lan_sau: hasInstructions,
    instructions: payload.instructions.map(item => ({
      ...item,
      chi_dan_id: nextStringId(),
    })),
  };
  state.stopPlans.set(payload.don_thuoc_id, plan);
  return plan;
}

export function getStopMedicationInstructionsMock(
  prescriptionId: string,
): StopMedicationPlan {
  const plan = state.stopPlans.get(prescriptionId);
  if (plan) {
    return plan;
  }
  return {
    don_thuoc_id: prescriptionId,
    ngung_thuoc_lan_sau: false,
    instructions: [],
  };
}

export function getRecordAttachmentsMock(
  recordId: string,
): RecordAttachmentItem[] {
  return state.attachments.get(recordId) ?? [];
}

export function uploadRecordAttachmentMock(
  payload: UploadRecordAttachmentPayload,
): RecordAttachmentItem {
  const item: RecordAttachmentItem = {
    attachment_id: nextStringId(),
    record_id: payload.record_id,
    ten_tep_goc: payload.file_name,
    duong_dan_url: payload.uri,
    dinh_dang_tep: payload.file_name.split('.').pop() ?? 'jpg',
    loai_phuong_tien: payload.mime_type,
    dung_luong_byte: 102400,
    phan_loai_muc_dich: payload.purpose_category ?? null,
    mo_ta_tep: payload.file_description ?? null,
    thoi_diem_tao: new Date().toISOString(),
  };
  const existing = state.attachments.get(payload.record_id) ?? [];
  state.attachments.set(payload.record_id, [item, ...existing]);
  return item;
}

export function deleteRecordAttachmentMock(attachmentId: string): void {
  for (const [recordId, list] of state.attachments.entries()) {
    const filtered = list.filter(item => item.attachment_id !== attachmentId);
    if (filtered.length !== list.length) {
      state.attachments.set(recordId, filtered);
      return;
    }
  }
  throw new ApiError(`Không tìm thấy tệp đính kèm ${attachmentId}`, {
    code: '1004',
    status: 404,
  });
}

function validatePromsScoreBound(
  label: string,
  value: number | null | undefined,
  min: number,
  max: number,
): void {
  if (value === undefined || value === null) {
    return;
  }
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new ApiError(
      `Điểm ${label} phải nằm trong khoảng ${min}–${max} (nhận được ${String(
        value,
      )}).`,
      { code: '1001', status: 400 },
    );
  }
}

export function getExamPromsMock(examId: string): PromsResultRecord {
  const existing = state.promsByExamId.get(examId);
  if (existing) {
    return { ...existing };
  }
  return {
    proms_result_id: null,
    exam_id: examId,
    uct_score: null,
    aect_score: null,
    act_legacy_score: null,
    dlqi_score: null,
    cu_q2ol_score: null,
    updated_at: null,
  };
}

export function upsertExamPromsMock(
  examId: string,
  payload: UpsertPromsPayload,
): PromsResultRecord {
  const hasOwn = (key: keyof UpsertPromsPayload): boolean =>
    Object.prototype.hasOwnProperty.call(payload, key) &&
    payload[key] !== undefined;

  if (hasOwn('uct_score')) {
    validatePromsScoreBound(
      'UCT',
      payload.uct_score,
      PROMS_SCORE_BOUNDS.UCT.min,
      PROMS_SCORE_BOUNDS.UCT.max,
    );
  }
  if (hasOwn('aect_score')) {
    validatePromsScoreBound(
      'AECT',
      payload.aect_score,
      PROMS_SCORE_BOUNDS.AECT.min,
      PROMS_SCORE_BOUNDS.AECT.max,
    );
  }
  if (hasOwn('act_legacy_score')) {
    validatePromsScoreBound('ACT', payload.act_legacy_score, 0, 16);
  }
  if (hasOwn('dlqi_score')) {
    validatePromsScoreBound(
      'DLQI',
      payload.dlqi_score,
      PROMS_SCORE_BOUNDS.DLQI.min,
      PROMS_SCORE_BOUNDS.DLQI.max,
    );
  }
  if (hasOwn('cu_q2ol_score')) {
    validatePromsScoreBound(
      'CU-Q2oL',
      payload.cu_q2ol_score,
      PROMS_SCORE_BOUNDS['CU-Q2oL'].min,
      PROMS_SCORE_BOUNDS['CU-Q2oL'].max,
    );
  }

  const existing = state.promsByExamId.get(examId);
  const saved: PromsResultRecord = {
    proms_result_id: existing?.proms_result_id ?? nextStringId(),
    exam_id: examId,
    uct_score: hasOwn('uct_score')
      ? payload.uct_score ?? null
      : existing?.uct_score ?? null,
    aect_score: hasOwn('aect_score')
      ? payload.aect_score ?? null
      : existing?.aect_score ?? null,
    act_legacy_score: hasOwn('act_legacy_score')
      ? payload.act_legacy_score ?? null
      : existing?.act_legacy_score ?? null,
    dlqi_score: hasOwn('dlqi_score')
      ? payload.dlqi_score ?? null
      : existing?.dlqi_score ?? null,
    cu_q2ol_score: hasOwn('cu_q2ol_score')
      ? payload.cu_q2ol_score ?? null
      : existing?.cu_q2ol_score ?? null,
    updated_at: new Date().toISOString(),
  };

  state.promsByExamId.set(examId, saved);
  return { ...saved };
}

export function getActivityAssessmentMock(
  examId: string,
): ActivityAssessmentResponse {
  const existing = state.activityAssessmentsByExamId.get(examId);
  if (existing) {
    return { ...existing };
  }
  return {
    assessment_id: null,
    exam_id: examId,
    record_id: null,
    record_type: null,
    has_seven_days_data: null,
    assessor_id: null,
    assessor_name: null,
    assessed_at: null,
    hss7_wheal_without_medication: null,
    hss7_wheal_with_regular_medication: null,
    hss7_wheal_with_irregular_medication: null,
    iss7_itch_without_medication: null,
    iss7_itch_with_regular_medication: null,
    iss7_itch_with_irregular_medication: null,
    uas7_total_without_medication: null,
    uas7_total_with_regular_medication: null,
    uas7_total_with_irregular_medication: null,
    notes: null,
  };
}

export function upsertActivityAssessmentMock(
  payload: UpsertActivityAssessmentRequest,
): ActivityAssessmentResponse {
  const examId = String(payload.exam_id);
  const existing = state.activityAssessmentsByExamId.get(examId);
  const saved: ActivityAssessmentResponse = {
    ...existing,
    ...payload,
    assessment_id: existing?.assessment_id ?? nextStringId(),
    exam_id: examId,
    assessed_at: payload.assessed_at ?? new Date().toISOString(),
  };
  state.activityAssessmentsByExamId.set(examId, saved);
  return { ...saved };
}
