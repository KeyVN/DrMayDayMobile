import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  LabRequestCreatePayload,
  LabRequestItemResult,
  LabRequestRecord,
  LabResultResponse,
  LabResultUpdatePayload,
  MedicineCatalogItem,
  PrescriptionCreatePayload,
  PrescriptionRecord,
  PrescriptionResponse,
  UpdatePrescriptionRequest,
  UpsertLabResultsRequest,
} from '../../../contracts/clinical.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  assertAssignedDoctor,
  labRequestCreateSchema,
  labResultUpdateSchema,
  prescriptionCreateSchema,
} from '../utils/clinicalValidators';
import {
  createLabRequestMock,
  createPrescriptionMock,
  getLabRequestsMock,
  getLabResultsByExamMock,
  getMedicinesMock,
  getPrescriptionsMock,
  updateLabResultMock,
  updatePrescriptionMock,
  upsertLabResultsByExamMock,
} from './clinicalMock';

export const clinicalQueryKeys = {
  labRequests: (medicalRecordId: string) =>
    ['clinical', 'lab-requests', medicalRecordId] as const,
  labResultsByExam: (examId: string) =>
    ['clinical', 'lab-results', examId] as const,
  prescriptions: (medicalRecordId: string) =>
    ['clinical', 'prescriptions', medicalRecordId] as const,
  medicines: (treatmentGroup?: string) =>
    ['clinical', 'medicines', treatmentGroup ?? 'all'] as const,
};

const idSchema = z.union([z.string(), z.number()]).transform(String);

const optionalNullableString = z
  .string()
  .nullable()
  .optional()
  .transform(value => (value === undefined ? null : value));

const labRequestItemResultSchema = z.object({
  id: idSchema,
  test_name: z.string(),
  description: optionalNullableString,
  result_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  result_value: optionalNullableString,
  result_note: optionalNullableString,
  updated_at: z.string().optional(),
});

const labRequestRecordSchema = z.object({
  id: idSchema,
  medical_record_id: idSchema,
  note: optionalNullableString,
  created_at: z.string(),
  items: z.array(labRequestItemResultSchema),
});

const prescriptionItemSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      id:
        obj.id ??
        obj.prescription_item_id ??
        obj.item_id ??
        obj.chi_tiet_id ??
        '',
      medicine_name:
        obj.medicine_name ??
        obj.custom_medicine_name ??
        obj.ten_thuoc_bo_sung ??
        '',
      dosage: obj.dosage ?? obj.lieu_dung ?? '',
      frequency: obj.frequency ?? '',
      duration: obj.duration ?? obj.thoi_gian_dung ?? '',
      instruction: obj.instruction ?? null,
    };
  },
  z.object({
    id: idSchema,
    medicine_name: z.string(),
    dosage: z.string(),
    frequency: z.string(),
    duration: z.string(),
    instruction: optionalNullableString,
  }),
);

const prescriptionRecordSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      id: obj.id ?? obj.prescription_id,
      medical_record_id: obj.medical_record_id ?? obj.record_id,
      note: obj.note ?? obj.treatment_notes,
      created_at: obj.created_at ?? obj.prescribed_date ?? '',
    };
  },
  z.object({
    id: idSchema,
    medical_record_id: idSchema,
    note: optionalNullableString,
    created_at: z.string(),
    items: z.array(prescriptionItemSchema).default([]),
  }),
);

const labResultResponseSchema = z.object({
  lab_result_id: idSchema,
  record_id: z
    .union([z.string(), z.number()])
    .nullable()
    .optional()
    .transform(v => (v == null ? null : String(v))),
  exam_id: idSchema,
  loai: optionalNullableString,
  wbc: z.number().nullable().optional(),
  crp: z.number().nullable().optional(),
  total_ige: z.number().nullable().optional(),
  other_tests: optionalNullableString,
  other_lab_notes: optionalNullableString,
  performed_at: optionalNullableString,
  updated_at: optionalNullableString,
  lymphocytes: z.number().nullable().optional(),
  neutrophils: z.number().nullable().optional(),
  platelets: z.number().nullable().optional(),
  acute_tryptase: z.number().nullable().optional(),
  baseline_tryptase: z.number().nullable().optional(),
  nlr: z.number().nullable().optional(),
  plr: z.number().nullable().optional(),
  autologous_serum_skin_test_result: optionalNullableString,
  anti_tpo_ige_result: optionalNullableString,
  basophil_activation_test_result: optionalNullableString,
  anti_il24_ige_result: optionalNullableString,
  ana_hep2_result: optionalNullableString,
  asst_wheal_diameter_mm: z.number().nullable().optional(),
  eosinophils: z.number().nullable().optional(),
  basophils: z.number().nullable().optional(),
  anti_tpo: z.number().nullable().optional(),
  tsh: z.number().nullable().optional(),
  ft4: z.number().nullable().optional(),
  ft3: z.number().nullable().optional(),
  esr_2h: z.number().nullable().optional(),
  esr_1h: z.number().nullable().optional(),
  thyroid_ultrasound: optionalNullableString,
});

const prescriptionResponseSchema = z.object({
  prescription_id: idSchema,
  record_id: idSchema,
  prescribed_date: optionalNullableString,
  prescription_status: optionalNullableString,
  treatment_notes: optionalNullableString,
  stop_medication_next_time: z.boolean().optional(),
  medications_to_stop_before_follow_up: optionalNullableString,
  created_at: optionalNullableString,
  updated_at: optionalNullableString,
  items: z.array(z.record(z.string(), z.unknown())).default([]),
});

const medicineCatalogItemSchema = z.object({
  medicine_id: idSchema,
  medicine_name: z.string(),
  active_ingredient: optionalNullableString,
  treatment_group: optionalNullableString,
});

export interface ClinicalMutationOptions {
  assignedDoctorId?: string;
  examId?: string | number | null;
}

const FALLBACK_MEDICINE_SUGGESTIONS: readonly MedicineCatalogItem[] = [
  {
    medicine_id: '',
    medicine_name: 'Bilastine 20mg',
    active_ingredient: 'Bilastine',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: '',
    medicine_name: 'Cetirizine 10mg',
    active_ingredient: 'Cetirizine dihydrochloride',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: '',
    medicine_name: 'Loratadine 10mg',
    active_ingredient: 'Loratadine',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: '',
    medicine_name: 'Fexofenadine 180mg',
    active_ingredient: 'Fexofenadine hydrochloride',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: '',
    medicine_name: 'Desloratadine 5mg',
    active_ingredient: 'Desloratadine',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: '',
    medicine_name: 'Omalizumab 150mg',
    active_ingredient: 'Omalizumab',
    treatment_group: 'Sinh hoc/dich',
  },
  {
    medicine_id: '',
    medicine_name: 'Cyclosporin 100mg',
    active_ingredient: 'Ciclosporin',
    treatment_group: 'Uc che mien dich',
  },
  {
    medicine_id: '',
    medicine_name: 'Prednisolone 5mg',
    active_ingredient: 'Prednisolone',
    treatment_group: 'Corticosteroid toan than',
  },
];

async function resolvePrescriptionExamId(
  recordId: string,
  providedExamId?: string | number | null,
): Promise<string | number | undefined> {
  if (providedExamId !== undefined && providedExamId !== null) {
    const trimmed = String(providedExamId).trim();
    if (trimmed.length > 0) {
      return toNumericIdIfPossible(trimmed);
    }
  }
  try {
    const examsResponse = await apiClient.get<SlideApiEnvelope<unknown>>(
      '/api/v1/exams',
      { params: { record_id: toNumericIdIfPossible(recordId) } },
    );
    const raw = examsResponse?.data?.data;
    const list = Array.isArray(raw)
      ? raw
      : raw &&
        typeof raw === 'object' &&
        Array.isArray((raw as { content?: unknown }).content)
      ? (raw as { content: unknown[] }).content
      : raw &&
        typeof raw === 'object' &&
        Array.isArray((raw as { items?: unknown }).items)
      ? (raw as { items: unknown[] }).items
      : [];
    if (list.length === 0) {
      return undefined;
    }
    const sorted = [...list].sort((a, b) => {
      const aObj = a as Record<string, unknown>;
      const bObj = b as Record<string, unknown>;
      const aVisit = Number(aObj.visit_number ?? aObj.exam_id ?? aObj.id ?? 0);
      const bVisit = Number(bObj.visit_number ?? bObj.exam_id ?? bObj.id ?? 0);
      return bVisit - aVisit;
    });
    const latest = sorted[0] as Record<string, unknown>;
    const candidate = latest.exam_id ?? latest.id;
    if (
      candidate !== undefined &&
      candidate !== null &&
      String(candidate).trim()
    ) {
      return toNumericIdIfPossible(String(candidate));
    }
  } catch {
    // Keep prescription creation resilient if exam lookup is unavailable
  }
  return undefined;
}

function assertOnlineForClinicalWrite(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể gửi chỉ định hoặc kê đơn khi mất kết nối mạng.',
      {
        code: 'NETWORK_ERROR',
      },
    );
  }
}

function assertDoctorPermissionIfProvided(
  options?: ClinicalMutationOptions,
): string | null {
  const session = getSessionState();
  const currentDoctorId = session.user?.id ?? null;

  if (options?.assignedDoctorId !== undefined) {
    assertAssignedDoctor({
      assignedDoctorId: options.assignedDoctorId,
      currentDoctorId,
      currentRole: session.role,
    });
  }

  return currentDoctorId;
}

function toNumericIdIfPossible(id: string | number): number | string {
  if (typeof id === 'number') {
    return Number.isFinite(id) ? id : String(id);
  }
  const trimmed = id.trim();
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  return trimmed;
}

function mapPrescriptionItemToWire(
  item: Record<string, unknown>,
): Record<string, unknown> {
  const rawMedicineId = item.medicine_id ?? item.ma_thuoc;
  const hasMedicineId =
    rawMedicineId !== undefined &&
    rawMedicineId !== null &&
    String(rawMedicineId).trim().length > 0;
  const rawName = String(
    item.custom_medicine_name ??
      item.medicine_name ??
      item.ten_thuoc_bo_sung ??
      '',
  ).trim();
  const dosageParts = [
    item.dosage ?? item.lieu_dung,
    item.frequency,
    item.instruction,
  ]
    .map(part => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  const durationVal =
    typeof item.duration === 'string'
      ? item.duration.trim()
      : typeof item.thoi_gian_dung === 'string'
      ? item.thoi_gian_dung.trim()
      : undefined;
  const wire: Record<string, unknown> = {
    ...(hasMedicineId
      ? { medicine_id: toNumericIdIfPossible(rawMedicineId as string | number) }
      : { custom_medicine_name: rawName }),
    ...(dosageParts.length > 0 ? { dosage: dosageParts.join(' • ') } : {}),
    ...(durationVal ? { duration: durationVal } : {}),
  };
  if (item.treatment_plan_id !== undefined && item.treatment_plan_id !== null) {
    wire.treatment_plan_id = toNumericIdIfPossible(
      item.treatment_plan_id as string | number,
    );
  }
  return wire;
}

const upsertLabResultsRequestSchema = z
  .object({
    record_id: z
      .union([z.string().min(1), z.number().int().positive()])
      .optional(),
    medical_record_id: z
      .union([z.string().min(1), z.number().int().positive()])
      .optional(),
    exam_id: z.union([z.string().min(1), z.number().int().positive()]),
  })
  .passthrough()
  .refine(
    raw => raw.record_id !== undefined || raw.medical_record_id !== undefined,
    'Thiếu tham số bắt buộc: record_id.',
  );

const updatePrescriptionRequestSchema = z
  .object({
    prescribed_date: z.string().nullable().optional(),
    prescription_status: z.string().nullable().optional(),
    treatment_notes: z.string().nullable().optional(),
    stop_medication_next_time: z.boolean().optional(),
    medications_to_stop_before_follow_up: z.string().nullable().optional(),
    items: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .passthrough();

function mapSingleLabResultToLegacyRequest(
  raw: Record<string, unknown>,
  fallbackRecordId: string,
): LabRequestRecord {
  const labResultId = String(raw.lab_result_id ?? raw.id ?? fallbackRecordId);
  const recordId = String(
    raw.record_id ?? raw.medical_record_id ?? fallbackRecordId,
  );
  const performedAt =
    typeof raw.performed_at === 'string'
      ? raw.performed_at
      : typeof raw.updated_at === 'string'
      ? raw.updated_at
      : '';
  const summaryFields: Array<[string, unknown, string]> = [
    ['WBC', raw.wbc, 'G/L'],
    ['CRP', raw.crp, 'mg/L'],
    ['IgE toàn phần', raw.total_ige, 'IU/mL'],
    ['ASST', raw.autologous_serum_skin_test_result, ''],
    ['Anti-TPO IgE', raw.anti_tpo_ige_result, ''],
    ['BAT', raw.basophil_activation_test_result, ''],
  ];
  const items = summaryFields
    .filter(
      ([, val]) =>
        val !== undefined && val !== null && String(val).trim() !== '',
    )
    .map(([label, val, unit], idx) => ({
      id: `${labResultId}-item-${idx + 1}`,
      test_name: label,
      description: null,
      result_id: labResultId,
      result_value: unit ? `${String(val)} ${unit}` : String(val),
      result_note:
        typeof raw.other_lab_notes === 'string' ? raw.other_lab_notes : null,
      updated_at: performedAt || undefined,
    }));

  return {
    id: labResultId,
    medical_record_id: recordId,
    note: typeof raw.other_lab_notes === 'string' ? raw.other_lab_notes : null,
    created_at: performedAt,
    items,
  };
}

function normalizeLabRequestsData(
  rawData: unknown,
  fallbackRecordId: string,
): LabRequestRecord[] {
  if (Array.isArray(rawData)) {
    return z.array(labRequestRecordSchema).parse(rawData);
  }
  if (rawData && typeof rawData === 'object') {
    const record = rawData as Record<string, unknown>;
    if (Array.isArray(record.items)) {
      return z.array(labRequestRecordSchema).parse(record.items);
    }
    if ('lab_result_id' in record || 'exam_id' in record) {
      return [mapSingleLabResultToLegacyRequest(record, fallbackRecordId)];
    }
  }
  return [];
}

/**
 * Fetch lab results/requests via OpenAPI `GET /api/v1/lab-results?exam_id=`.
 */
export async function getLabRequests(
  medicalRecordId: string,
): Promise<LabRequestRecord[]> {
  if (isMockEnabled('clinical')) {
    return z
      .array(labRequestRecordSchema)
      .parse(getLabRequestsMock(medicalRecordId));
  }

  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/lab-results',
    { params: { exam_id: medicalRecordId } },
  );
  return normalizeLabRequestsData(response.data.data, medicalRecordId);
}

/**
 * Create/upsert lab orders via OpenAPI `PUT /api/v1/lab-results`.
 */
export async function createLabRequest(
  payload: LabRequestCreatePayload,
  options?: ClinicalMutationOptions,
): Promise<LabRequestRecord> {
  assertOnlineForClinicalWrite();
  const actorDoctorId = assertDoctorPermissionIfProvided(options);

  const parsedPayload = labRequestCreateSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError(
      parsedPayload.error.issues[0]?.message ??
        'Dữ liệu chỉ định xét nghiệm không hợp lệ.',
      {
        code: '1001',
        status: 400,
      },
    );
  }

  if (isMockEnabled('clinical')) {
    return labRequestRecordSchema.parse(
      createLabRequestMock(parsedPayload.data, actorDoctorId),
    );
  }

  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/lab-results',
    {
      record_id: parsedPayload.data.medical_record_id,
      exam_id: parsedPayload.data.medical_record_id,
      other_tests: parsedPayload.data.items.map(i => i.test_name).join(', '),
      other_lab_notes: parsedPayload.data.note ?? null,
    },
  );
  const raw = response.data.data;
  if (raw && typeof raw === 'object' && 'items' in raw) {
    return labRequestRecordSchema.parse(raw);
  }
  return mapSingleLabResultToLegacyRequest(
    (raw ?? {}) as Record<string, unknown>,
    parsedPayload.data.medical_record_id,
  );
}

/**
 * Update lab result via OpenAPI `PUT /api/v1/lab-results`.
 */
export async function updateLabResult(
  payload: LabResultUpdatePayload,
  options?: ClinicalMutationOptions,
): Promise<LabRequestItemResult> {
  assertOnlineForClinicalWrite();
  const actorDoctorId = assertDoctorPermissionIfProvided(options);

  const parsedPayload = labResultUpdateSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError(
      parsedPayload.error.issues[0]?.message ??
        'Dữ liệu kết quả xét nghiệm không hợp lệ.',
      {
        code: '1001',
        status: 400,
      },
    );
  }

  if (isMockEnabled('clinical')) {
    return labRequestItemResultSchema.parse(
      updateLabResultMock(parsedPayload.data, actorDoctorId),
    );
  }

  const response = await apiClient.put<SlideApiEnvelope<LabRequestItemResult>>(
    '/api/v1/lab-results',
    {
      lab_request_item_id: parsedPayload.data.lab_request_item_id,
      result_value: parsedPayload.data.result_value,
      result_note: parsedPayload.data.result_note ?? null,
    },
  );
  return labRequestItemResultSchema.parse(response.data.data);
}

/**
 * Internal contract (ADR-0002): Fetch Prescriptions for a Medical Record.
 */
export async function getPrescriptions(
  medicalRecordId: string,
): Promise<PrescriptionRecord[]> {
  if (isMockEnabled('clinical')) {
    return z
      .array(prescriptionRecordSchema)
      .parse(getPrescriptionsMock(medicalRecordId));
  }

  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/prescriptions',
    { params: { record_id: medicalRecordId } },
  );
  const rawData = response.data.data;
  const list = Array.isArray(rawData)
    ? rawData
    : rawData &&
      typeof rawData === 'object' &&
      Array.isArray((rawData as { items?: unknown }).items)
    ? (rawData as { items: unknown[] }).items
    : [];
  return z.array(prescriptionRecordSchema).parse(list);
}

/**
 * `rx01`: Create a Prescription with one or more `items[]`.
 */
export async function createPrescription(
  payload: PrescriptionCreatePayload,
  options?: ClinicalMutationOptions,
): Promise<PrescriptionRecord> {
  assertOnlineForClinicalWrite();
  const actorDoctorId = assertDoctorPermissionIfProvided(options);

  const parsedPayload = prescriptionCreateSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError(
      parsedPayload.error.issues[0]?.message ??
        'Dữ liệu đơn thuốc không hợp lệ.',
      {
        code: '1001',
        status: 400,
      },
    );
  }

  if (isMockEnabled('clinical')) {
    return prescriptionRecordSchema.parse(
      createPrescriptionMock(parsedPayload.data, actorDoctorId),
    );
  }

  const resolvedExamId = await resolvePrescriptionExamId(
    parsedPayload.data.medical_record_id,
    options?.examId ??
      (
        payload as PrescriptionCreatePayload & {
          exam_id?: string | number | null;
        }
      ).exam_id,
  );

  const wirePayload = {
    record_id: toNumericIdIfPossible(parsedPayload.data.medical_record_id),
    ...(resolvedExamId !== undefined ? { exam_id: resolvedExamId } : {}),
    prescribed_date: new Date().toISOString().slice(0, 10),
    prescription_status: 'DANG_DIEU_TRI',
    stop_medication_next_time: false,
    ...(parsedPayload.data.note !== undefined
      ? { treatment_notes: parsedPayload.data.note }
      : {}),
    items: parsedPayload.data.items.map(item =>
      mapPrescriptionItemToWire(item as unknown as Record<string, unknown>),
    ),
  };

  const response = await apiClient.post<SlideApiEnvelope<PrescriptionRecord>>(
    '/api/v1/prescriptions',
    wirePayload,
  );
  return prescriptionRecordSchema.parse(response.data.data);
}

/**
 * Fetch medicine catalog suggestions for prescription entry.
 */
export async function getMedicines(
  treatmentGroup?: string,
): Promise<MedicineCatalogItem[]> {
  if (isMockEnabled('clinical')) {
    return z
      .array(medicineCatalogItemSchema)
      .parse(getMedicinesMock(treatmentGroup));
  }

  const normalizedGroup = treatmentGroup?.trim();
  const response = await apiClient.get<SlideApiEnvelope<MedicineCatalogItem[]>>(
    '/api/v1/medicines',
    {
      params: normalizedGroup
        ? { treatment_group: normalizedGroup }
        : undefined,
    },
  );
  const parsed = z.array(medicineCatalogItemSchema).parse(response.data.data);
  if (parsed.length > 0) {
    return parsed;
  }
  if (!normalizedGroup) {
    return [...FALLBACK_MEDICINE_SUGGESTIONS];
  }
  return FALLBACK_MEDICINE_SUGGESTIONS.filter(
    med => med.treatment_group?.toLowerCase() === normalizedGroup.toLowerCase(),
  );
}

/**
 * OpenAPI `GET /api/v1/lab-results?exam_id=`
 */
export async function getLabResultsByExam(
  examId: string,
): Promise<LabResultResponse> {
  if (isMockEnabled('clinical')) {
    return labResultResponseSchema.parse(
      getLabResultsByExamMock(examId),
    ) as LabResultResponse;
  }

  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/lab-results',
    { params: { exam_id: examId } },
  );
  return labResultResponseSchema.parse(response.data.data) as LabResultResponse;
}

/**
 * OpenAPI `PUT /api/v1/lab-results`
 */
export async function upsertLabResultsByExam(
  payload: UpsertLabResultsRequest,
  options?: ClinicalMutationOptions,
): Promise<LabResultResponse> {
  assertOnlineForClinicalWrite();
  assertDoctorPermissionIfProvided(options);

  const parsedPayload = upsertLabResultsRequestSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError('Dữ liệu kết quả cận lâm sàng không hợp lệ.', {
      code: '1001',
      status: 400,
    });
  }

  if (isMockEnabled('clinical')) {
    return labResultResponseSchema.parse(
      upsertLabResultsByExamMock(payload),
    ) as LabResultResponse;
  }

  const raw = payload as UpsertLabResultsRequest & {
    medical_record_id?: string | number;
    crp_value?: number | null;
    total_ige_value?: number | null;
    wbc_value?: number | null;
  };
  const resolvedRecordId = raw.record_id ?? raw.medical_record_id;
  const wirePayload: Record<string, unknown> = {
    ...raw,
    record_id:
      resolvedRecordId !== undefined
        ? toNumericIdIfPossible(resolvedRecordId)
        : undefined,
    exam_id: toNumericIdIfPossible(raw.exam_id),
    ...(raw.crp === undefined && raw.crp_value !== undefined
      ? { crp: raw.crp_value }
      : {}),
    ...(raw.total_ige === undefined && raw.total_ige_value !== undefined
      ? { total_ige: raw.total_ige_value }
      : {}),
    ...(raw.wbc === undefined && raw.wbc_value !== undefined
      ? { wbc: raw.wbc_value }
      : {}),
  };
  delete wirePayload.medical_record_id;
  delete wirePayload.crp_value;
  delete wirePayload.total_ige_value;
  delete wirePayload.wbc_value;

  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    '/api/v1/lab-results',
    wirePayload,
  );
  return labResultResponseSchema.parse(response.data.data) as LabResultResponse;
}

/**
 * OpenAPI `PUT /api/v1/prescriptions/{prescription_id}`
 */
export async function updatePrescription(
  prescriptionId: string,
  payload: UpdatePrescriptionRequest,
  options?: ClinicalMutationOptions,
): Promise<PrescriptionResponse> {
  assertOnlineForClinicalWrite();
  assertDoctorPermissionIfProvided(options);

  const trimmedId = prescriptionId.trim();
  const parsedPayload = updatePrescriptionRequestSchema.safeParse(payload);
  if (!trimmedId || !parsedPayload.success) {
    throw new ApiError('Dữ liệu cập nhật đơn thuốc không hợp lệ.', {
      code: '1001',
      status: 400,
    });
  }

  if (isMockEnabled('clinical')) {
    return prescriptionResponseSchema.parse(
      updatePrescriptionMock(trimmedId, payload),
    ) as PrescriptionResponse;
  }

  const wirePayload: Record<string, unknown> = {
    ...payload,
    ...(Array.isArray(payload.items)
      ? {
          items: payload.items.map(item =>
            mapPrescriptionItemToWire(
              item as unknown as Record<string, unknown>,
            ),
          ),
        }
      : {}),
  };

  const response = await apiClient.put<SlideApiEnvelope<unknown>>(
    `/api/v1/prescriptions/${encodeURIComponent(trimmedId)}`,
    wirePayload,
  );
  return prescriptionResponseSchema.parse(
    response.data.data,
  ) as PrescriptionResponse;
}
