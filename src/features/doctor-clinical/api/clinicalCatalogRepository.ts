import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import {
  CLINICAL_RECORD_TYPES,
  type CreateStimulationTestResultsPayload,
  type LabResultRecord,
  type LegacyPrescriptionRecord,
  type RecordAttachmentItem,
  type StimulationTestResultItem,
  type StimulationTestSession,
  type StimulationTestSessionDetail,
  type StopMedicationPlan,
  type TestTypeItem,
  type UpdateStimulationTestResultPayload,
  type UploadRecordAttachmentPayload,
  type UpsertLabResultsPayload,
  type UpsertStimulationTestSessionPayload,
  type UpsertStopMedicationPayload,
  type WhealCharacteristicItem,
} from '../../../contracts/doctorClinicalV3.contract';
import { MEDIA_UPLOAD_CONSTRAINTS } from '../../../contracts/media.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  normalizeLocalMediaUri,
  normalizeMediaMimeType,
} from '../../media/services/imageValidator';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import {
  createStimulationTestResultsMock,
  deleteRecordAttachmentMock,
  deleteStimulationTestResultMock,
  getLabResultsMock,
  getLegacyPrescriptionsMock,
  getRecordAttachmentsMock,
  getStimulationTestSessionMock,
  getStopMedicationInstructionsMock,
  getTestTypesMock,
  getWhealCharacteristicsMock,
  updateStimulationTestResultMock,
  uploadRecordAttachmentMock,
  upsertLabResultsMock,
  upsertStimulationTestSessionMock,
  upsertStopMedicationInstructionsMock,
} from './doctorClinicalMock';
import {
  assertOnlineForClinicalV3Write,
  DOCTOR_CLINICAL_QUERY_KEYS,
  idSchema,
  optionalIdSchema,
  optionalNullableBoolean,
  optionalNullableNumber,
  optionalNullableString,
  toNumericIdIfPossible,
} from './examRepository';

export { DOCTOR_CLINICAL_QUERY_KEYS };

const whealCharacteristicSchema: z.ZodType<WhealCharacteristicItem> = z.object({
  wheal_characteristic_id: idSchema,
  characteristic_name: z.string(),
  description: optionalNullableString,
});

const testTypeSchema: z.ZodType<TestTypeItem> = z.object({
  test_type_id: idSchema,
  test_type_name: z.string(),
  procedure_method: optionalNullableString,
  standard_duration: optionalNullableNumber,
});

const stimulationSessionSchema: z.ZodType<StimulationTestSession> = z.object({
  stimulation_test_session_id: idSchema,
  exam_id: idSchema,
  antihistamine_discontinued: optionalNullableBoolean,
  antihistamine_discontinuation_days: optionalNullableNumber,
  corticosteroid_discontinued: optionalNullableBoolean,
  corticosteroid_discontinuation_days: optionalNullableNumber,
});

const stimulationResultSchema: z.ZodType<StimulationTestResultItem> = z.object({
  stimulation_test_result_id: idSchema,
  stimulation_test_session_id: idSchema,
  test_type_id: idSchema,
  test_type_name: optionalNullableString,
  result: z.string(),
  other_trigger_name: optionalNullableString,
  numeric_threshold: optionalNullableNumber,
  text_threshold: optionalNullableString,
  unit: optionalNullableString,
  itch_nrs_score: optionalNullableNumber,
  pain_nrs_score: optionalNullableNumber,
  burning_nrs_score: optionalNullableNumber,
});

const stimulationSessionDetailSchema: z.ZodType<StimulationTestSessionDetail> =
  stimulationSessionSchema.and(
    z.object({
      results: z.array(stimulationResultSchema).default([]),
    }),
  );

const labResultSchema: z.ZodType<LabResultRecord> = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      phien_kham_id: obj.phien_kham_id ?? obj.exam_id,
      ige_toan_phan: obj.ige_toan_phan ?? obj.total_ige,
      xet_nghiem_khac: obj.xet_nghiem_khac ?? obj.other_tests,
      can_lam_sang_khac_ghi_chu:
        obj.can_lam_sang_khac_ghi_chu ?? obj.other_lab_notes,
      thoi_diem_thuc_hien: obj.thoi_diem_thuc_hien ?? obj.performed_at,
      lym: obj.lym ?? obj.lymphocytes,
      neu: obj.neu ?? obj.neutrophils,
      plt: obj.plt ?? obj.platelets,
      tryptase_cap: obj.tryptase_cap ?? obj.acute_tryptase,
      tryptase_nen: obj.tryptase_nen ?? obj.baseline_tryptase,
      test_huyet_thanh_tu_than:
        obj.test_huyet_thanh_tu_than ?? obj.autologous_serum_skin_test_result,
      ige_khang_tpo_ket_qua:
        obj.ige_khang_tpo_ket_qua ?? obj.anti_tpo_ige_result,
      bat_ket_qua: obj.bat_ket_qua ?? obj.basophil_activation_test_result,
      ige_khang_il24_ket_qua:
        obj.ige_khang_il24_ket_qua ?? obj.anti_il24_ige_result,
      ana_hep2: obj.ana_hep2 ?? obj.ana_hep2_result,
      asst_duong_kinh_mm: obj.asst_duong_kinh_mm ?? obj.asst_wheal_diameter_mm,
      eo: obj.eo ?? obj.eosinophils,
      ba_bach_cau: obj.ba_bach_cau ?? obj.basophils,
      mau_lang_2h: obj.mau_lang_2h ?? obj.esr_2h,
      mau_lang_1h: obj.mau_lang_1h ?? obj.esr_1h,
      sieu_am_tuyen_giap: obj.sieu_am_tuyen_giap ?? obj.thyroid_ultrasound,
    };
  },
  z.object({
    lab_result_id: idSchema,
    record_id: optionalIdSchema,
    phien_kham_id: idSchema,
    loai: z.enum(CLINICAL_RECORD_TYPES),
    wbc: optionalNullableNumber,
    crp: optionalNullableNumber,
    ige_toan_phan: optionalNullableNumber,
    xet_nghiem_khac: optionalNullableString,
    can_lam_sang_khac_ghi_chu: optionalNullableString,
    thoi_diem_thuc_hien: optionalNullableString,
    lym: optionalNullableNumber,
    neu: optionalNullableNumber,
    plt: optionalNullableNumber,
    tryptase_cap: optionalNullableNumber,
    tryptase_nen: optionalNullableNumber,
    nlr: optionalNullableNumber,
    plr: optionalNullableNumber,
    test_huyet_thanh_tu_than: optionalNullableString,
    ige_khang_tpo_ket_qua: optionalNullableString,
    bat_ket_qua: optionalNullableString,
    ige_khang_il24_ket_qua: optionalNullableString,
    ana_hep2: optionalNullableString,
    asst_duong_kinh_mm: optionalNullableNumber,
    eo: optionalNullableNumber,
    ba_bach_cau: optionalNullableNumber,
    anti_tpo: optionalNullableNumber,
    tsh: optionalNullableNumber,
    ft4: optionalNullableNumber,
    ft3: optionalNullableNumber,
    mau_lang_2h: optionalNullableNumber,
    mau_lang_1h: optionalNullableNumber,
    sieu_am_tuyen_giap: optionalNullableString,
  }),
);

const legacyPrescriptionItemSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      chi_tiet_id: obj.chi_tiet_id ?? obj.item_id ?? obj.id,
      ma_thuoc: obj.ma_thuoc ?? obj.medicine_id,
      ten_thuoc_bo_sung:
        obj.ten_thuoc_bo_sung ?? obj.custom_medicine_name ?? obj.medicine_name,
      lieu_dung: obj.lieu_dung ?? obj.dosage,
      thoi_gian_dung: obj.thoi_gian_dung ?? obj.duration,
      ma_ke_hoach_dieu_tri: obj.ma_ke_hoach_dieu_tri ?? obj.treatment_plan_id,
    };
  },
  z.object({
    chi_tiet_id: optionalIdSchema,
    ma_thuoc: optionalIdSchema,
    ten_thuoc_bo_sung: optionalNullableString,
    lieu_dung: optionalNullableString,
    thoi_gian_dung: optionalNullableString,
    ma_ke_hoach_dieu_tri: optionalIdSchema,
  }),
);

const legacyPrescriptionSchema: z.ZodType<LegacyPrescriptionRecord> =
  z.preprocess(
    raw => {
      if (!raw || typeof raw !== 'object') {
        return raw;
      }
      const obj = raw as Record<string, unknown>;
      return {
        ...obj,
        phien_kham_id: obj.phien_kham_id ?? obj.exam_id ?? '',
        ngay_ke_don: obj.ngay_ke_don ?? obj.prescribed_date,
        trang_thai_don: obj.trang_thai_don ?? obj.prescription_status,
        ghi_chu_dieu_tri: obj.ghi_chu_dieu_tri ?? obj.treatment_notes,
        ngung_thuoc_lan_sau:
          obj.ngung_thuoc_lan_sau ?? obj.stop_medication_next_time ?? false,
      };
    },
    z.object({
      prescription_id: idSchema,
      record_id: idSchema,
      phien_kham_id: idSchema,
      ngay_ke_don: optionalNullableString,
      trang_thai_don: optionalNullableString,
      ghi_chu_dieu_tri: optionalNullableString,
      ngung_thuoc_lan_sau: z.boolean().default(false),
      items: z.array(legacyPrescriptionItemSchema).default([]),
    }),
  );

const stopInstructionSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      chi_dan_id: obj.chi_dan_id ?? obj.instruction_id ?? obj.id,
      thuoc_can_ngung: obj.thuoc_can_ngung ?? obj.medication_to_stop,
      ngung_tu_ngay: obj.ngung_tu_ngay ?? obj.stop_from_date,
      thoi_gian_ngung_ngay: obj.thoi_gian_ngung_ngay ?? obj.duration_off_days,
      muc_dich: obj.muc_dich ?? obj.purpose,
      muc_dich_khac_ghi_ro:
        obj.muc_dich_khac_ghi_ro ?? obj.other_purpose_details,
    };
  },
  z.object({
    chi_dan_id: optionalIdSchema,
    thuoc_can_ngung: z.string(),
    ngung_tu_ngay: optionalNullableString,
    thoi_gian_ngung_ngay: optionalNullableNumber,
    muc_dich: optionalNullableString,
    muc_dich_khac_ghi_ro: optionalNullableString,
  }),
);

const stopMedicationPlanSchema: z.ZodType<StopMedicationPlan> = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      don_thuoc_id: obj.don_thuoc_id ?? obj.prescription_id,
      ngung_thuoc_lan_sau:
        obj.ngung_thuoc_lan_sau ?? obj.stop_medication_next_time ?? false,
    };
  },
  z.object({
    don_thuoc_id: idSchema,
    ngung_thuoc_lan_sau: z.boolean(),
    instructions: z.array(stopInstructionSchema).default([]),
  }),
);

const attachmentSchema: z.ZodType<RecordAttachmentItem> = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      attachment_id: obj.attachment_id ?? obj.id,
      record_id: obj.record_id,
      ten_tep_goc: obj.ten_tep_goc ?? obj.original_file_name ?? obj.file_name,
      duong_dan_url: obj.duong_dan_url ?? obj.file_url ?? obj.url,
      dinh_dang_tep: obj.dinh_dang_tep ?? obj.file_format,
      loai_phuong_tien: obj.loai_phuong_tien ?? obj.media_type ?? obj.mime_type,
      dung_luong_byte: obj.dung_luong_byte ?? obj.file_size_bytes,
      phan_loai_muc_dich: obj.phan_loai_muc_dich ?? obj.purpose_category,
      mo_ta_tep: obj.mo_ta_tep ?? obj.file_description,
      thoi_diem_tao: obj.thoi_diem_tao ?? obj.created_at,
    };
  },
  z.object({
    attachment_id: idSchema,
    record_id: idSchema,
    ten_tep_goc: optionalNullableString,
    duong_dan_url: z.string(),
    dinh_dang_tep: optionalNullableString,
    loai_phuong_tien: optionalNullableString,
    dung_luong_byte: optionalNullableNumber,
    phan_loai_muc_dich: optionalNullableString,
    mo_ta_tep: optionalNullableString,
    thoi_diem_tao: optionalNullableString,
  }),
);

function validateLabResultsPayload(payload: UpsertLabResultsPayload): void {
  if (
    payload.asst_duong_kinh_mm != null &&
    payload.test_huyet_thanh_tu_than !== 'Duong tinh'
  ) {
    throw new ApiError(
      'Đường kính ASST chỉ được nhập khi kết quả test huyết thanh tự thân là Duong tinh.',
      { code: '1001', status: 400 },
    );
  }
}

function isTransientStopInstructionError(error: unknown): boolean {
  if (error instanceof ApiError) {
    if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') {
      return true;
    }
    return error.status !== undefined && error.status >= 500;
  }
  return false;
}

function saveStopInstructionsAsLocalDraft(
  payload: UpsertStopMedicationPayload,
  medicalRecordId: string | undefined,
  errorMessage?: string,
): StopMedicationPlan {
  const draftKey = medicalRecordId ?? `prescription:${payload.don_thuoc_id}`;
  const draftSavedAt = new Date().toISOString();
  clinicalDraftStore.saveDraftSection(
    draftKey,
    'stop_instructions',
    {
      don_thuoc_id: payload.don_thuoc_id,
      instructions: payload.instructions,
      saved_at: draftSavedAt,
    },
    {
      syncState: 'local_draft',
      errorMessage: errorMessage ?? null,
    },
  );
  return {
    don_thuoc_id: payload.don_thuoc_id,
    ngung_thuoc_lan_sau: payload.instructions.length > 0,
    instructions: payload.instructions,
    is_local_draft: true,
    draft_saved_at: draftSavedAt,
  };
}

export async function getWhealCharacteristics(): Promise<
  WhealCharacteristicItem[]
> {
  if (isMockEnabled('doctorClinical')) {
    return z
      .array(whealCharacteristicSchema)
      .parse(getWhealCharacteristicsMock());
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/wheal-characteristics',
  );
  return z.array(whealCharacteristicSchema).parse(response.data.data);
}

export async function getTestTypes(): Promise<TestTypeItem[]> {
  if (isMockEnabled('doctorClinical')) {
    return z.array(testTypeSchema).parse(getTestTypesMock());
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/test-types',
  );
  return z.array(testTypeSchema).parse(response.data.data);
}

export async function upsertStimulationTestSession(
  recordId: string,
  examId: string,
  payload: UpsertStimulationTestSessionPayload,
): Promise<StimulationTestSession> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return stimulationSessionSchema.parse(
      upsertStimulationTestSessionMock(recordId, examId, payload),
    );
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    `/api/v1/medical-records/${encodeURIComponent(
      recordId,
    )}/exams/${encodeURIComponent(examId)}/stimulation-test-session`,
    payload,
  );
  return stimulationSessionSchema.parse(response.data.data);
}

export async function getStimulationTestSession(
  recordId: string,
  examId: string,
): Promise<StimulationTestSessionDetail> {
  if (isMockEnabled('doctorClinical')) {
    return stimulationSessionDetailSchema.parse(
      getStimulationTestSessionMock(recordId, examId),
    );
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    `/api/v1/medical-records/${encodeURIComponent(
      recordId,
    )}/exams/${encodeURIComponent(examId)}/stimulation-test-session`,
  );
  return stimulationSessionDetailSchema.parse(response.data.data);
}

export async function createStimulationTestResults(
  recordId: string,
  examId: string,
  payload: CreateStimulationTestResultsPayload,
): Promise<StimulationTestResultItem[]> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return z
      .array(stimulationResultSchema)
      .parse(createStimulationTestResultsMock(recordId, examId, payload));
  }
  const response = await apiClient.post<SlideApiEnvelope<unknown>>(
    `/api/v1/medical-records/${encodeURIComponent(
      recordId,
    )}/exams/${encodeURIComponent(examId)}/stimulation-test-session/results`,
    {
      items: payload.items.map(item => ({
        ...item,
        test_type_id: toNumericIdIfPossible(item.test_type_id),
      })),
    },
  );
  return z.array(stimulationResultSchema).parse(response.data.data);
}

export async function updateStimulationTestResult(
  resultId: string,
  payload: UpdateStimulationTestResultPayload,
): Promise<StimulationTestResultItem> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return stimulationResultSchema.parse(
      updateStimulationTestResultMock(resultId, payload),
    );
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    `/api/v1/stimulation-test-results/${encodeURIComponent(resultId)}`,
    {
      ...payload,
      test_type_id:
        payload.test_type_id !== undefined
          ? toNumericIdIfPossible(payload.test_type_id)
          : undefined,
    },
  );
  return stimulationResultSchema.parse(response.data.data);
}

export async function deleteStimulationTestResult(
  resultId: string,
): Promise<void> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    deleteStimulationTestResultMock(resultId);
    return;
  }
  await apiClient.delete(
    `/api/v1/stimulation-test-results/${encodeURIComponent(resultId)}`,
  );
}

export async function upsertLabResults(
  payload: UpsertLabResultsPayload,
): Promise<LabResultRecord> {
  assertOnlineForClinicalV3Write();
  validateLabResultsPayload(payload);
  if (isMockEnabled('doctorClinical')) {
    return labResultSchema.parse(upsertLabResultsMock(payload));
  }
  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/lab-results',
    {
      record_id: toNumericIdIfPossible(payload.record_id),
      exam_id: toNumericIdIfPossible(payload.phien_kham_id),
      wbc: payload.wbc,
      crp: payload.crp,
      total_ige: payload.ige_toan_phan,
      other_tests: payload.xet_nghiem_khac,
      other_lab_notes: payload.can_lam_sang_khac_ghi_chu,
      performed_at: payload.thoi_diem_thuc_hien,
      lymphocytes: payload.lym,
      neutrophils: payload.neu,
      platelets: payload.plt,
      acute_tryptase: payload.tryptase_cap,
      baseline_tryptase: payload.tryptase_nen,
      autologous_serum_skin_test_result: payload.test_huyet_thanh_tu_than,
      anti_tpo_ige_result: payload.ige_khang_tpo_ket_qua,
      basophil_activation_test_result: payload.bat_ket_qua,
      anti_il24_ige_result: payload.ige_khang_il24_ket_qua,
      ana_hep2_result: payload.ana_hep2,
      asst_wheal_diameter_mm: payload.asst_duong_kinh_mm,
      eosinophils: payload.eo,
      basophils: payload.ba_bach_cau,
      anti_tpo: payload.anti_tpo,
      tsh: payload.tsh,
      ft4: payload.ft4,
      ft3: payload.ft3,
      esr_2h: payload.mau_lang_2h,
      esr_1h: payload.mau_lang_1h,
      thyroid_ultrasound: payload.sieu_am_tuyen_giap,
    },
  );
  return labResultSchema.parse(response.data.data);
}

export async function getLabResults(examId: string): Promise<LabResultRecord> {
  if (isMockEnabled('doctorClinical')) {
    return labResultSchema.parse(getLabResultsMock(examId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/lab-results',
    {
      params: { exam_id: toNumericIdIfPossible(examId) },
    },
  );
  return labResultSchema.parse(response.data.data);
}

export async function getLegacyPrescriptions(params: {
  examId?: string;
  recordId?: string;
}): Promise<LegacyPrescriptionRecord[]> {
  if (isMockEnabled('doctorClinical')) {
    return z
      .array(legacyPrescriptionSchema)
      .parse(getLegacyPrescriptionsMock(params));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/prescriptions',
    {
      params: {
        ...(params.examId
          ? { exam_id: toNumericIdIfPossible(params.examId) }
          : {}),
        ...(params.recordId
          ? { record_id: toNumericIdIfPossible(params.recordId) }
          : {}),
      },
    },
  );
  const rawData = response.data.data;
  const list = Array.isArray(rawData)
    ? rawData
    : rawData &&
      typeof rawData === 'object' &&
      Array.isArray((rawData as { items?: unknown }).items)
    ? (rawData as { items: unknown[] }).items
    : [];
  return z.array(legacyPrescriptionSchema).parse(list);
}

export async function upsertStopMedicationInstructions(
  payload: UpsertStopMedicationPayload,
  options?: { medicalRecordId?: string },
): Promise<StopMedicationPlan> {
  if (isOfflineReadOnlyMode()) {
    return saveStopInstructionsAsLocalDraft(
      payload,
      options?.medicalRecordId,
      'Ngoại tuyến — đã lưu nháp chỉ dẫn ngừng thuốc cục bộ.',
    );
  }

  if (isMockEnabled('doctorClinical')) {
    return stopMedicationPlanSchema.parse(
      upsertStopMedicationInstructionsMock(payload),
    );
  }

  try {
    const wireInstructions = payload.instructions.map(item => {
      const raw = item as unknown as Record<string, unknown>;
      return {
        medication_to_stop: raw.medication_to_stop ?? item.thuoc_can_ngung,
        stop_from_date:
          raw.stop_from_date !== undefined
            ? raw.stop_from_date
            : item.ngung_tu_ngay ?? null,
        duration_off_days:
          raw.duration_off_days !== undefined
            ? raw.duration_off_days
            : item.thoi_gian_ngung_ngay ?? null,
        purpose:
          raw.purpose !== undefined ? raw.purpose : item.muc_dich ?? null,
        other_purpose_details:
          raw.other_purpose_details !== undefined
            ? raw.other_purpose_details
            : item.muc_dich_khac_ghi_ro ?? null,
      };
    });
    const response = await apiClient.put<SlideApiEnvelope<unknown>>(
      '/api/v1/stop-instructions',
      {
        prescription_id: toNumericIdIfPossible(payload.don_thuoc_id),
        instructions: wireInstructions,
      },
    );
    return stopMedicationPlanSchema.parse(response.data.data);
  } catch (error) {
    if (isTransientStopInstructionError(error)) {
      return saveStopInstructionsAsLocalDraft(
        payload,
        options?.medicalRecordId,
        error instanceof Error
          ? error.message
          : 'Lỗi kết nối máy chủ tạm thời.',
      );
    }
    throw error;
  }
}

export async function getStopMedicationInstructions(
  prescriptionId: string,
): Promise<StopMedicationPlan> {
  if (isMockEnabled('doctorClinical')) {
    return stopMedicationPlanSchema.parse(
      getStopMedicationInstructionsMock(prescriptionId),
    );
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/stop-instructions',
    {
      params: { prescription_id: toNumericIdIfPossible(prescriptionId) },
    },
  );
  return stopMedicationPlanSchema.parse(response.data.data);
}

export async function getRecordAttachments(
  recordId: string,
): Promise<RecordAttachmentItem[]> {
  if (isMockEnabled('doctorClinical')) {
    return z.array(attachmentSchema).parse(getRecordAttachmentsMock(recordId));
  }
  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/attachments',
    { params: { record_id: recordId } },
  );
  return z.array(attachmentSchema).parse(response.data.data);
}

export async function uploadRecordAttachment(
  payload: UploadRecordAttachmentPayload,
): Promise<RecordAttachmentItem> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    return attachmentSchema.parse(uploadRecordAttachmentMock(payload));
  }
  const formData = new FormData();
  const normalizedUri = normalizeLocalMediaUri(payload.uri);
  const normalizedMime =
    normalizeMediaMimeType(
      payload.mime_type,
      payload.file_name || normalizedUri,
    ) || 'image/jpeg';
  formData.append('file', {
    uri: normalizedUri,
    name: payload.file_name,
    type: normalizedMime,
  } as unknown as Blob);
  formData.append('record_id', payload.record_id);
  if (payload.purpose_category) {
    formData.append('purpose_category', payload.purpose_category);
  }
  if (payload.file_description) {
    formData.append('file_description', payload.file_description);
  }

  const response = await apiClient.post<SlideApiEnvelope<unknown>>(
    '/api/v1/attachments',
    formData,
    {
      timeout: MEDIA_UPLOAD_CONSTRAINTS.UPLOAD_TIMEOUT_MS,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  );
  return attachmentSchema.parse(response.data.data);
}

export async function deleteRecordAttachment(
  attachmentId: string,
): Promise<void> {
  assertOnlineForClinicalV3Write();
  if (isMockEnabled('doctorClinical')) {
    deleteRecordAttachmentMock(attachmentId);
    return;
  }
  await apiClient.delete(
    `/api/v1/attachments/${encodeURIComponent(attachmentId)}`,
  );
}
