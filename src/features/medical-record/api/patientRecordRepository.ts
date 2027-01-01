import { z } from 'zod';
import type {
  PaginatedResponse,
  SlideApiEnvelope,
} from '../../../contracts/api.contract';
import type {
  LabRequestRecord,
  PrescriptionRecord,
} from '../../../contracts/clinical.contract';
import {
  MEDICAL_RECORD_STATUSES,
  type ClassifyQuestion,
  type ExamHistoryResponse,
  type ExamResponse,
  type MedicalRecordCreatePayload,
  type MedicalRecordDetail,
  type MedicalRecordListParams,
  type MedicalRecordStatus,
  type MedicalRecordSummary,
  type MedicalRecordUpsertAnswersPayload,
} from '../../../contracts/medicalRecord.contract';
import type {
  Template,
  TemplateQuestion,
} from '../../../contracts/template.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { isNotFoundApiError } from '../../../core/api/errorCodes';
import {
  zodOptionalStringNumber,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  mediaAttachmentSchema,
  templateRepository,
  templateSchema,
} from '../../dynamic-form/api/templateRepository';
import { ACUTE_A_TEMPLATE_FALLBACK } from '../../dynamic-form/templates/acuteATemplateFallback';
import { CHRONIC_B_TEMPLATE_FALLBACK } from '../../dynamic-form/templates/chronicBTemplateFallback';
import {
  classifyTemplateMock,
  createMedicalRecordMock,
  getClassifyQuestionsMock,
  getLabRequestsByMedicalRecordMock,
  getMedicalRecordDetailMock,
  getMedicalRecordSummaryMock,
  getMyMedicalRecordsMock,
  getPrescriptionsByMedicalRecordMock,
  upsertMedicalRecordAnswersMock,
  type ClassifyTemplateResult,
} from './patientRecordMock';

const idSchema = z.union([z.string(), z.number()]).transform(String);

const optionalNullableString = z
  .string()
  .nullable()
  .optional()
  .transform(value => (value === undefined ? null : value));

const classifyOptionSchema = z.object({
  id: idSchema,
  option_value: z.string(),
  option_label: z.string(),
  template_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
});

const classifyQuestionSchema: z.ZodType<ClassifyQuestion> = z.object({
  id: idSchema,
  question_text: z.string(),
  order: zodOptionalStringNumber,
  template_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  options: z.array(classifyOptionSchema).optional(),
});

const classifyResultSchema: z.ZodType<ClassifyTemplateResult> = z.object({
  template_id: idSchema,
  template_name: optionalNullableString,
  reason: optionalNullableString,
});

const coercedAnswerValueSchema = z
  .unknown()
  .optional()
  .transform(value => {
    if (value === undefined || value === null) {
      return null;
    }
    if (Array.isArray(value)) {
      return JSON.stringify(value);
    }
    if (typeof value === 'string') {
      return value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    return null;
  });

const medicalRecordAnswerSchema = z.object({
  id: idSchema.optional(),
  question_id: idSchema,
  question_option_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  answer_text: optionalNullableString,
  answer_value: coercedAnswerValueSchema,
  attachments: z
    .array(mediaAttachmentSchema)
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().optional(),
});

const optionalNullableNumber = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform(value => {
    if (value === undefined || value === null || value === '') {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  });

const medicalRecordSummaryObjectSchema = z.object({
  id: idSchema,
  patient_id: idSchema,
  patient_name: optionalNullableString,
  template_id: idSchema,
  template_name: optionalNullableString,
  assigned_doctor_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  assigned_doctor_name: optionalNullableString,
  status: z.enum(MEDICAL_RECORD_STATUSES),
  instructions: optionalNullableString,
  created_at: z.string(),
  updated_at: optionalNullableString,
  completed_at: optionalNullableString,
  exam_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  follow_up_date: optionalNullableString,
  visit_number: optionalNullableNumber,
  next_visit_plan: optionalNullableString,
  record_type: optionalNullableString,
  exam_date: optionalNullableString,
  exam_session_type: optionalNullableString,
  clinic_name: optionalNullableString,
});

export const medicalRecordSummarySchema: z.ZodType<MedicalRecordSummary> =
  medicalRecordSummaryObjectSchema;

export const medicalRecordDetailSchema: z.ZodType<MedicalRecordDetail> =
  medicalRecordSummaryObjectSchema.extend({
    template: templateSchema.optional(),
    answers: z.array(medicalRecordAnswerSchema).default([]),
    visit_summary: optionalNullableString,
  });

export interface CreateMedicalRecordOptions {
  /** Use Form Builder endpoint `POST /api/v1/medical_records` (patient flow). */
  useFormBuilderEndpoint?: boolean;
  /** Explicit record type (`CAP` or `MAN`) when creating via Form Builder endpoint. */
  loaiBenhAn?: 'CAP' | 'MAN';
  /** Optional template name used to infer `CAP` / `MAN` when `loaiBenhAn` is omitted. */
  templateName?: string;
  /** Optional template metadata used to serialize question types (e.g. `number` -> numeric `answer_value`). */
  template?: Template | null;
}

export interface PatientPrescriptionStopInstruction {
  id: string;
  medication_to_stop: string;
  stop_from_date?: string | null;
  duration_off_days?: number | null;
  purpose?: string | null;
  other_purpose_details?: string | null;
}

export interface PatientPrescriptionDetail extends PrescriptionRecord {
  prescription_status?: string | null;
  treatment_notes?: string | null;
  stop_medication_next_time?: boolean;
  medications_to_stop_before_follow_up?: string | null;
  stop_instructions?: PatientPrescriptionStopInstruction[];
}

export function getRecordTypeLabel(recordType?: string | null): string | null {
  const normalized = (recordType ?? '').trim().toUpperCase();
  if (!normalized) {
    return null;
  }
  if (normalized === 'CAP' || normalized === 'ACUTE') {
    return 'Mày đay cấp tính';
  }
  if (normalized === 'MAN' || normalized === 'CHRONIC') {
    return 'Mày đay mạn tính';
  }
  return recordType?.trim() || null;
}

export function resolveLoaiBenhAn(input: {
  loaiBenhAn?: 'CAP' | 'MAN';
  templateId?: string;
  templateName?: string;
}): 'CAP' | 'MAN' {
  if (input.loaiBenhAn === 'CAP' || input.loaiBenhAn === 'MAN') {
    return input.loaiBenhAn;
  }
  const haystack = `${input.templateId ?? ''} ${
    input.templateName ?? ''
  }`.toLowerCase();
  if (
    haystack.includes('cap') ||
    haystack.includes('cấp') ||
    haystack.includes('acute') ||
    haystack.includes('nhánh a') ||
    haystack.includes('nhanh a')
  ) {
    return 'CAP';
  }
  if (
    haystack.includes('man') ||
    haystack.includes('mãn') ||
    haystack.includes('chronic') ||
    haystack.includes('nhánh b') ||
    haystack.includes('nhanh b')
  ) {
    return 'MAN';
  }
  return 'MAN';
}

function toNumericIdIfPossible(id: string): string | number {
  const trimmed = id.trim();
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  return id;
}

function extractOptionalString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

const examDoctorSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      full_name:
        extractOptionalString(obj.doctor_name) ??
        extractOptionalString(obj.full_name) ??
        null,
    };
  },
  z.object({
    doctor_id: z
      .union([idSchema, z.null()])
      .optional()
      .transform(v => v ?? null),
    full_name: optionalNullableString,
    specialty: optionalNullableString,
  }),
);

const examClinicSchema = z.object({
  clinic_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  name: optionalNullableString,
  clinic_name: optionalNullableString,
});

export const examHistoryResponseSchema: z.ZodType<ExamHistoryResponse> =
  z.object({
    record_id: idSchema,
    record_type: optionalNullableString,
    exam_id: z
      .union([idSchema, z.null()])
      .optional()
      .transform(v => v ?? null),
    status: optionalNullableString,
    visit_number: optionalNullableNumber,
    exam_date: optionalNullableString,
    doctor_id: z
      .union([idSchema, z.null()])
      .optional()
      .transform(v => v ?? null),
    doctor: examDoctorSchema.nullable().optional(),
    clinic: examClinicSchema.nullable().optional(),
    exam_session_type: optionalNullableString,
    follow_up_date: optionalNullableString,
  });

export const examResponseSchema: z.ZodType<ExamResponse> = z.object({
  exam_id: idSchema,
  record_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  doctor_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  clinic_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  record_type: optionalNullableString,
  status: optionalNullableString,
  exam_date: optionalNullableString,
  visit_number: optionalNullableNumber,
  exam_session_type: optionalNullableString,
  serum_sample_collected: z.boolean().nullable().optional(),
  has_fever: z.boolean().nullable().optional(),
  fever_temperature_c: optionalNullableNumber,
  follow_up_date: optionalNullableString,
  visit_summary: optionalNullableString,
  next_visit_plan: optionalNullableString,
  instructions: optionalNullableString,
  doctor: examDoctorSchema.nullable().optional(),
  clinic: examClinicSchema.nullable().optional(),
});

function normalizeRecordStatus(
  rawStatus: string | null | undefined,
): MedicalRecordStatus {
  const normalized = (rawStatus ?? '').trim().toLowerCase();
  if ((MEDICAL_RECORD_STATUSES as readonly string[]).includes(normalized)) {
    return normalized as MedicalRecordStatus;
  }
  if (
    normalized === 'closed' ||
    normalized === 'done' ||
    normalized === 'finished' ||
    normalized === 'complete'
  ) {
    return 'completed';
  }
  if (normalized === 'canceled' || normalized === 'cancel') {
    return 'cancelled';
  }
  if (
    normalized === 'waiting' ||
    normalized === 'submitted' ||
    normalized === 'new'
  ) {
    return 'pending';
  }
  if (
    normalized === 'active' ||
    normalized === 'open' ||
    normalized === 'ongoing' ||
    normalized === 'in-progress' ||
    normalized === 'in progress'
  ) {
    return 'in_progress';
  }
  return 'in_progress';
}

function resolvePatientId(explicitPatientId?: string): string | undefined {
  const explicit = explicitPatientId?.trim();
  if (explicit) {
    return explicit;
  }
  const user = getSessionState().user as
    | ({
        id?: string;
        personId?: string;
        patient_id?: string | number;
        person_id?: string | number;
      } | null)
    | undefined;
  if (!user) {
    return undefined;
  }
  if (
    user.patient_id !== undefined &&
    user.patient_id !== null &&
    String(user.patient_id).trim()
  ) {
    return String(user.patient_id).trim();
  }
  if (
    user.person_id !== undefined &&
    user.person_id !== null &&
    String(user.person_id).trim()
  ) {
    return String(user.person_id).trim();
  }
  if (user.personId && user.personId.trim()) {
    return user.personId.trim();
  }
  return user.id?.trim() || undefined;
}

function mapExamHistoryToSummary(
  entry: ExamHistoryResponse,
  fallbackPatientId: string,
): MedicalRecordSummary {
  const rawRecord = entry as ExamHistoryResponse & {
    doctor_name?: string | null;
    created_at?: string | null;
    template_id?: string | null;
    template_name?: string | null;
  };
  return {
    id: entry.record_id,
    patient_id: fallbackPatientId,
    patient_name: null,
    template_id: rawRecord.template_id ?? '',
    template_name:
      rawRecord.template_name ?? getRecordTypeLabel(entry.record_type) ?? null,
    assigned_doctor_id: entry.doctor_id ?? entry.doctor?.doctor_id ?? null,
    assigned_doctor_name:
      extractOptionalString(rawRecord.doctor_name) ??
      extractOptionalString(entry.doctor?.full_name) ??
      null,
    status: normalizeRecordStatus(entry.status),
    instructions: null,
    created_at: rawRecord.created_at || entry.exam_date || '',
    updated_at: null,
    completed_at: null,
    exam_id: entry.exam_id ?? null,
    follow_up_date: entry.follow_up_date ?? null,
    visit_number: entry.visit_number ?? null,
    next_visit_plan: null,
    record_type: entry.record_type ?? null,
    exam_date: entry.exam_date ?? null,
    exam_session_type: entry.exam_session_type ?? null,
    clinic_name: entry.clinic?.clinic_name ?? entry.clinic?.name ?? null,
  };
}

function normalizeDetailPayload(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) {
    return raw;
  }
  const obj = raw as Record<string, unknown>;
  const recordType =
    extractOptionalString(obj.record_type) ??
    extractOptionalString(obj.loai_benh_an) ??
    null;
  const doctorObj =
    obj.doctor && typeof obj.doctor === 'object'
      ? (obj.doctor as Record<string, unknown>)
      : null;
  const doctorName =
    extractOptionalString(obj.assigned_doctor_name) ??
    extractOptionalString(obj.doctor_name) ??
    extractOptionalString(doctorObj?.doctor_name) ??
    extractOptionalString(doctorObj?.full_name) ??
    null;
  const templateName =
    extractOptionalString(obj.template_name) ??
    getRecordTypeLabel(recordType) ??
    null;
  const createdAt =
    extractOptionalString(obj.created_at) ??
    extractOptionalString(obj.first_examination_at) ??
    extractOptionalString(obj.exam_date) ??
    '';

  if ('id' in obj && obj.id !== undefined) {
    return {
      ...obj,
      patient_id: obj.patient_id ?? '',
      ...(recordType !== null ? { record_type: recordType } : {}),
      ...(doctorName !== null ? { assigned_doctor_name: doctorName } : {}),
      ...(templateName !== null && !extractOptionalString(obj.template_name)
        ? { template_name: templateName }
        : {}),
      ...(typeof obj.template_id === 'string' ||
      typeof obj.template_id === 'number'
        ? {}
        : { template_id: '' }),
      status: normalizeRecordStatus(
        typeof obj.status === 'string' ? obj.status : null,
      ),
      created_at: createdAt,
      answers: Array.isArray(obj.answers) ? obj.answers : [],
    };
  }
  if (
    ('record_id' in obj && obj.record_id !== undefined) ||
    ('medical_record_id' in obj && obj.medical_record_id !== undefined)
  ) {
    return {
      ...obj,
      id: obj.record_id ?? obj.medical_record_id,
      patient_id: obj.patient_id ?? '',
      template_id: obj.template_id ?? '',
      template_name: templateName,
      record_type: recordType,
      assigned_doctor_id:
        obj.assigned_doctor_id ?? obj.doctor_id ?? doctorObj?.doctor_id ?? null,
      assigned_doctor_name: doctorName,
      status: normalizeRecordStatus(
        typeof obj.status === 'string' ? obj.status : null,
      ),
      created_at: createdAt,
      answers: Array.isArray(obj.answers) ? obj.answers : [],
    };
  }
  return raw;
}

export function isMedicalRecordConflictError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  const httpStatus = error.status ?? error.normalized?.httpStatus;
  return error.code === '1005' || error.code === '1010' || httpStatus === 409;
}

export function getPatientRecordErrorMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) {
    return null;
  }
  if (error.code === '1005') {
    return (
      error.message ||
      'Bệnh nhân đã có hồ sơ đang hoạt động hoặc hồ sơ đã hoàn tất.'
    );
  }
  if (error.code === '1003') {
    return error.message || 'Mục biểu mẫu này không dành cho bệnh nhân.';
  }
  if (error.code === '1001') {
    return (
      error.message || 'Dữ liệu câu trả lời hoặc loại bệnh án không hợp lệ.'
    );
  }
  if (error.code === '1010') {
    return (
      error.message || 'Hồ sơ đã hoàn tất hoặc bị khóa, không thể chỉnh sửa.'
    );
  }
  return error.message || null;
}

const paginatedSummarySchema = z.object({
  items: z.array(medicalRecordSummarySchema),
  page: zodStringNumber,
  limit: zodStringNumber,
  total_records: zodStringNumber,
  total_pages: zodStringNumber.optional(),
});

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

export const patientLabRequestRecordSchema: z.ZodType<LabRequestRecord> =
  z.object({
    id: idSchema,
    medical_record_id: idSchema,
    note: optionalNullableString,
    created_at: z.string(),
    items: z.array(labRequestItemResultSchema),
  });

const prescriptionStopInstructionSchema: z.ZodType<PatientPrescriptionStopInstruction> =
  z.preprocess(
    raw => {
      if (!raw || typeof raw !== 'object') {
        return raw;
      }
      const obj = raw as Record<string, unknown>;
      return {
        id:
          obj.id ??
          obj.stop_instruction_id ??
          obj.instruction_id ??
          obj.chi_dan_id ??
          `stop-${String(
            obj.medication_to_stop ?? obj.thuoc_can_ngung ?? 'item',
          )}`,
        medication_to_stop:
          extractOptionalString(obj.medication_to_stop) ??
          extractOptionalString(obj.thuoc_can_ngung) ??
          'Thuốc cần ngừng',
        stop_from_date:
          extractOptionalString(obj.stop_from_date) ??
          extractOptionalString(obj.ngung_tu_ngay) ??
          null,
        duration_off_days:
          obj.duration_off_days ?? obj.thoi_gian_ngung_ngay ?? null,
        purpose:
          extractOptionalString(obj.purpose) ??
          extractOptionalString(obj.muc_dich) ??
          null,
        other_purpose_details:
          extractOptionalString(obj.other_purpose_details) ??
          extractOptionalString(obj.muc_dich_khac_ghi_ro) ??
          null,
      };
    },
    z.object({
      id: idSchema,
      medication_to_stop: z.string(),
      stop_from_date: optionalNullableString,
      duration_off_days: optionalNullableNumber,
      purpose: optionalNullableString,
      other_purpose_details: optionalNullableString,
    }),
  );

const prescriptionItemSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      id:
        obj.id ??
        obj.prescription_item_id ??
        obj.item_id ??
        obj.chi_tiet_id ??
        'item',
      medicine_name:
        extractOptionalString(obj.medicine_name) ??
        extractOptionalString(obj.custom_medicine_name) ??
        extractOptionalString(obj.ten_thuoc_bo_sung) ??
        'Thuốc theo đơn',
      dosage:
        extractOptionalString(obj.dosage) ??
        extractOptionalString(obj.lieu_dung) ??
        '',
      frequency: extractOptionalString(obj.frequency) ?? '',
      duration:
        extractOptionalString(obj.duration) ??
        extractOptionalString(obj.thoi_gian_dung) ??
        '',
      instruction:
        extractOptionalString(obj.instruction) ??
        extractOptionalString(obj.note) ??
        null,
    };
  },
  z.object({
    id: idSchema,
    medicine_name: z.string(),
    dosage: z.string().default(''),
    frequency: z.string().default(''),
    duration: z.string().default(''),
    instruction: optionalNullableString,
  }),
);

export const patientPrescriptionRecordSchema: z.ZodType<PatientPrescriptionDetail> =
  z.preprocess(
    raw => {
      if (!raw || typeof raw !== 'object') {
        return raw;
      }
      const obj = raw as Record<string, unknown>;
      const rawItems = Array.isArray(obj.items)
        ? obj.items.map((item, idx) => {
            if (item && typeof item === 'object') {
              const itemObj = item as Record<string, unknown>;
              if (
                itemObj.id === undefined &&
                itemObj.prescription_item_id === undefined &&
                itemObj.item_id === undefined &&
                itemObj.chi_tiet_id === undefined
              ) {
                return { ...itemObj, id: `item-${idx + 1}` };
              }
            }
            return item;
          })
        : [];
      const treatmentNotes =
        extractOptionalString(obj.treatment_notes) ??
        extractOptionalString(obj.ghi_chu_dieu_tri) ??
        null;
      const note = extractOptionalString(obj.note) ?? treatmentNotes;
      const createdAt =
        extractOptionalString(obj.created_at) ??
        extractOptionalString(obj.prescribed_date) ??
        extractOptionalString(obj.ngay_ke_don) ??
        '';
      const stopMedicationNextTime =
        typeof obj.stop_medication_next_time === 'boolean'
          ? obj.stop_medication_next_time
          : typeof obj.ngung_thuoc_lan_sau === 'boolean'
          ? obj.ngung_thuoc_lan_sau
          : undefined;
      return {
        id: obj.id ?? obj.prescription_id ?? '',
        medical_record_id: obj.medical_record_id ?? obj.record_id ?? '',
        note,
        created_at: createdAt,
        items: rawItems,
        prescription_status:
          extractOptionalString(obj.prescription_status) ??
          extractOptionalString(obj.trang_thai_don) ??
          null,
        treatment_notes: treatmentNotes,
        ...(stopMedicationNextTime !== undefined
          ? { stop_medication_next_time: stopMedicationNextTime }
          : {}),
        medications_to_stop_before_follow_up:
          extractOptionalString(obj.medications_to_stop_before_follow_up) ??
          null,
        ...(Array.isArray(obj.stop_instructions)
          ? { stop_instructions: obj.stop_instructions }
          : {}),
      };
    },
    z.object({
      id: idSchema,
      medical_record_id: idSchema,
      note: optionalNullableString,
      created_at: z.string(),
      items: z.array(prescriptionItemSchema),
      prescription_status: optionalNullableString,
      treatment_notes: optionalNullableString,
      stop_medication_next_time: z.boolean().optional(),
      medications_to_stop_before_follow_up: optionalNullableString,
      stop_instructions: z.array(prescriptionStopInstructionSchema).optional(),
    }),
  );

function assertOnlineForPatientRecordWrite(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể nộp hoặc cập nhật bệnh án khi mất kết nối mạng.',
      {
        code: 'NETWORK_ERROR',
      },
    );
  }
}

export interface ClassifyAnswerInput {
  question_id: string;
  option_id?: string;
  option_value?: string;
}

function isClassifyEndpointNotFoundError(error: unknown): boolean {
  if (error instanceof ApiError) {
    const httpStatus = error.status ?? error.normalized?.httpStatus;
    return (
      httpStatus === 404 ||
      httpStatus === 405 ||
      error.code === '1004' ||
      error.normalized?.code === '1004'
    );
  }
  const maybeStatus = (error as { response?: { status?: number } })?.response
    ?.status;
  return maybeStatus === 404 || maybeStatus === 405;
}

async function resolveFallbackClassifyResult(
  answers: ClassifyAnswerInput[],
): Promise<ClassifyTemplateResult> {
  const isAcute = answers.some(item => {
    const val = `${item.option_value ?? ''} ${
      item.option_id ?? ''
    }`.toLowerCase();
    return (
      val.includes('acute') ||
      val.includes('cap') ||
      val.includes('lt_6w') ||
      val.includes('opt-cq-3')
    );
  });

  try {
    const liveTemplates = await templateRepository.getTemplates();
    const matched = liveTemplates.find(tmpl => {
      const key = `${tmpl.id} ${tmpl.name}`.toLowerCase();
      return isAcute
        ? key.includes('cap') || key.includes('cấp') || key.includes('acute')
        : key.includes('man') || key.includes('mãn') || key.includes('chronic');
    });
    if (matched) {
      return classifyResultSchema.parse({
        template_id: matched.id,
        template_name: matched.name,
        reason: isAcute
          ? 'Phân loại tự động nhánh Cấp (< 6 tuần) từ danh mục biểu mẫu.'
          : 'Phân loại tự động nhánh Mãn (≥ 6 tuần) từ danh mục biểu mẫu.',
      });
    }
  } catch {
    // Fall back to embedded CAP/MAN fallback templates if /templates/all is unreachable.
  }

  const fallbackTemplate = isAcute
    ? ACUTE_A_TEMPLATE_FALLBACK
    : CHRONIC_B_TEMPLATE_FALLBACK;
  return classifyResultSchema.parse({
    template_id: fallbackTemplate.id,
    template_name: fallbackTemplate.name,
    reason: isAcute
      ? 'Sử dụng biểu mẫu dự phòng nhánh Cấp (< 6 tuần).'
      : 'Sử dụng biểu mẫu dự phòng nhánh Mãn (≥ 6 tuần).',
  });
}

function normalizeLabResultPayload(
  rawData: unknown,
  medicalRecordId: string,
  examId: string,
): LabRequestRecord[] {
  if (Array.isArray(rawData)) {
    return z.array(patientLabRequestRecordSchema).parse(rawData);
  }
  if (rawData && typeof rawData === 'object') {
    const record = rawData as Record<string, unknown>;
    if (Array.isArray(record.items)) {
      return z.array(patientLabRequestRecordSchema).parse(record.items);
    }
    if ('lab_result_id' in record || 'exam_id' in record) {
      const labResultId = String(record.lab_result_id ?? record.id ?? examId);
      const performedAt =
        typeof record.performed_at === 'string'
          ? record.performed_at
          : typeof record.updated_at === 'string'
          ? record.updated_at
          : '';
      const fields: Array<[string, unknown, string]> = [
        ['WBC', record.wbc, 'G/L'],
        ['CRP', record.crp, 'mg/L'],
        ['IgE toàn phần', record.total_ige, 'IU/mL'],
        ['ASST', record.autologous_serum_skin_test_result, ''],
        ['Anti-TPO IgE', record.anti_tpo_ige_result, ''],
        ['BAT', record.basophil_activation_test_result, ''],
        ['Xét nghiệm khác', record.other_tests, ''],
      ];
      const items = fields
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
            typeof record.other_lab_notes === 'string'
              ? record.other_lab_notes
              : null,
          updated_at: performedAt || undefined,
        }));
      return [
        {
          id: labResultId,
          medical_record_id: String(record.record_id ?? medicalRecordId),
          note:
            typeof record.other_lab_notes === 'string'
              ? record.other_lab_notes
              : null,
          created_at: performedAt,
          items,
        },
      ];
    }
  }
  return [];
}

function isZodError(error: unknown): boolean {
  return (
    error instanceof z.ZodError ||
    (error instanceof Error && error.name === 'ZodError')
  );
}

function serializeFormBuilderAnswerValue(
  raw: string | null | undefined,
): string | string[] | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const hasObjectEntry = parsed.some(
          item => item !== null && typeof item === 'object',
        );
        if (hasObjectEntry) {
          // Preserve structured JSON arrays (e.g. medication / family member lists) as raw text.
          return raw;
        }
        return parsed.map(item => String(item));
      }
    } catch {
      // Keep original string when not valid JSON array
    }
  }
  return raw;
}

const answerCountResponseSchema = z.object({
  count: zodStringNumber,
});

function isLocalFallbackTemplateId(templateId: string | undefined): boolean {
  const normalized = (templateId ?? '').trim();
  return (
    normalized === CHRONIC_B_TEMPLATE_FALLBACK.id ||
    normalized === ACUTE_A_TEMPLATE_FALLBACK.id
  );
}

type FormBuilderWireAnswer = {
  question_id: string;
  question_option_id?: string | number | null;
  answer_text?: string | null;
  answer_value?: string | number | string[] | null;
};

function extractMedicalRecordList(rawData: unknown): unknown[] {
  if (Array.isArray(rawData)) {
    return rawData;
  }
  if (rawData && typeof rawData === 'object') {
    const obj = rawData as Record<string, unknown>;
    if (Array.isArray(obj.content)) {
      return obj.content;
    }
    if (Array.isArray(obj.items)) {
      return obj.items;
    }
  }
  return [];
}

function mapRawMedicalRecordToSummary(
  raw: unknown,
  fallbackPatientId: string,
): MedicalRecordSummary | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const normalized = normalizeDetailPayload(raw);
  if (!normalized || typeof normalized !== 'object') {
    return null;
  }
  const obj = normalized as Record<string, unknown>;
  const rawId = obj.id;
  if (rawId === undefined || rawId === null || String(rawId).trim() === '') {
    return null;
  }
  const resolvedPatientId =
    obj.patient_id !== undefined &&
    obj.patient_id !== null &&
    String(obj.patient_id).trim() !== ''
      ? String(obj.patient_id).trim()
      : fallbackPatientId;
  const parsed = medicalRecordSummarySchema.safeParse({
    ...obj,
    id: rawId,
    patient_id: resolvedPatientId,
    template_id: obj.template_id ?? '',
    created_at: obj.created_at ?? '',
  });
  return parsed.success ? parsed.data : null;
}

function mergeMedicalRecordSummaries(
  recordsList: MedicalRecordSummary[],
  historyList: MedicalRecordSummary[],
): MedicalRecordSummary[] {
  const historyByRecordId = new Map<string, MedicalRecordSummary>();
  for (const entry of historyList) {
    const prev = historyByRecordId.get(entry.id);
    if (!prev || (entry.visit_number ?? 0) >= (prev.visit_number ?? 0)) {
      historyByRecordId.set(entry.id, entry);
    }
  }

  const merged: MedicalRecordSummary[] = [];
  const seenIds = new Set<string>();

  for (const record of recordsList) {
    if (seenIds.has(record.id)) {
      continue;
    }
    seenIds.add(record.id);
    const history = historyByRecordId.get(record.id);
    if (!history) {
      merged.push(record);
      continue;
    }
    merged.push({
      ...record,
      // Keep authoritative status from /medical-records
      status: record.status,
      // Enrich doctor/exam/follow-up metadata from /history
      assigned_doctor_id:
        history.assigned_doctor_id ?? record.assigned_doctor_id ?? null,
      assigned_doctor_name:
        history.assigned_doctor_name ?? record.assigned_doctor_name ?? null,
      exam_id: history.exam_id ?? record.exam_id ?? null,
      exam_date: history.exam_date ?? record.exam_date ?? null,
      exam_session_type:
        history.exam_session_type ?? record.exam_session_type ?? null,
      follow_up_date: history.follow_up_date ?? record.follow_up_date ?? null,
      visit_number: history.visit_number ?? record.visit_number ?? null,
      clinic_name: history.clinic_name ?? record.clinic_name ?? null,
      record_type: record.record_type ?? history.record_type ?? null,
      template_id: record.template_id || history.template_id || '',
      template_name: record.template_name ?? history.template_name ?? null,
      created_at: record.created_at || history.created_at || '',
    });
  }

  for (const history of historyByRecordId.values()) {
    if (!seenIds.has(history.id)) {
      seenIds.add(history.id);
      merged.push(history);
    }
  }

  return merged;
}

function isBlankAnswerText(value: string | null | undefined): boolean {
  return typeof value !== 'string' || value.trim().length === 0;
}

function buildTemplateQuestionMap(
  template?: Template | null,
): Map<string, TemplateQuestion> {
  const map = new Map<string, TemplateQuestion>();
  if (!template?.sections) {
    return map;
  }
  for (const section of template.sections) {
    for (const question of section.questions ?? []) {
      map.set(question.id, question);
    }
  }
  return map;
}

function serializeFormBuilderAnswers(
  answers: MedicalRecordCreatePayload['answers'],
  template?: Template | null,
): FormBuilderWireAnswer[] {
  const questionById = buildTemplateQuestionMap(template);
  const serialized: FormBuilderWireAnswer[] = [];

  for (const item of answers) {
    if (!item.question_id || item.question_id.trim() === '') {
      continue;
    }
    const q = questionById.get(item.question_id);
    if (q?.question_type === 'label' || q?.question_type === 'image_upload') {
      continue;
    }

    const serializedValue = serializeFormBuilderAnswerValue(item.answer_value);
    const rawOptionId =
      typeof item.question_option_id === 'string'
        ? item.question_option_id.trim()
        : item.question_option_id;
    const hasOptionId =
      rawOptionId !== null && rawOptionId !== undefined && rawOptionId !== '';

    // Numeric questions: backend strictly requires JSON number in answer_value ONLY (no answer_text).
    if (q?.question_type === 'number') {
      const rawNumeric =
        typeof serializedValue === 'string' && serializedValue.trim().length > 0
          ? serializedValue
          : item.answer_text;
      if (typeof rawNumeric !== 'string' || rawNumeric.trim().length === 0) {
        continue;
      }
      const parsedNum = Number(rawNumeric.trim().replace(',', '.'));
      if (!Number.isFinite(parsedNum)) {
        continue;
      }
      serialized.push({
        question_id: item.question_id,
        answer_value: parsedNum,
      });
      continue;
    }

    // Radio (single-choice): send integer question_option_id only (+ optional distinct answer_text).
    if (q?.question_type === 'radio' || hasOptionId) {
      let resolvedOptId: string | number | null | undefined = hasOptionId
        ? rawOptionId
        : undefined;
      if (resolvedOptId === undefined && q?.options) {
        const scalar =
          typeof serializedValue === 'string' &&
          serializedValue.trim().length > 0
            ? serializedValue.trim()
            : typeof item.answer_text === 'string'
            ? item.answer_text.trim()
            : '';
        if (scalar) {
          resolvedOptId = q.options.find(
            opt => opt.option_value === scalar,
          )?.id;
        }
      }
      if (
        resolvedOptId !== undefined &&
        resolvedOptId !== null &&
        resolvedOptId !== ''
      ) {
        const parsedOptionId =
          typeof resolvedOptId === 'number'
            ? resolvedOptId
            : toNumericIdIfPossible(resolvedOptId);
        const matchedOpt = q?.options?.find(
          opt => String(opt.id) === String(resolvedOptId),
        );
        const trimmedText =
          typeof item.answer_text === 'string' ? item.answer_text.trim() : '';
        const hasDistinctText =
          trimmedText.length > 0 &&
          trimmedText !== item.answer_value &&
          trimmedText !== matchedOpt?.option_value;
        serialized.push({
          question_id: item.question_id,
          question_option_id: parsedOptionId,
          ...(hasDistinctText ? { answer_text: item.answer_text } : {}),
        });
      }
      continue;
    }

    // Text / date / structured-list-in-text (e.g. MAN_B6_CHI_TIET, MAN_B8_GHI_RO):
    // backend strictly requires answer_text ONLY (never answer_value).
    if (
      q?.question_type === 'text' ||
      q?.question_type === 'date' ||
      q?.question_type === 'medication_list' ||
      q?.question_type === 'matrix_cards' ||
      q?.question_type === 'repeatable_list'
    ) {
      const rawText = !isBlankAnswerText(item.answer_text)
        ? item.answer_text
        : typeof item.answer_value === 'string' &&
          item.answer_value.trim().length > 0
        ? item.answer_value
        : typeof serializedValue === 'string' &&
          serializedValue.trim().length > 0
        ? serializedValue
        : null;
      if (typeof rawText === 'string' && rawText.trim().length > 0) {
        serialized.push({
          question_id: item.question_id,
          answer_text: rawText,
        });
      }
      continue;
    }

    // Checkbox (multi-choice): send array answer_value (omit answer_text when null/mirrored).
    if (q?.question_type === 'checkbox' || Array.isArray(serializedValue)) {
      // Without template metadata, JSON arrays of objects (e.g. medication / family cards)
      // belong to text questions, not multi-choice checkboxes.
      if (
        !q &&
        Array.isArray(serializedValue) &&
        serializedValue.length > 0 &&
        !serializedValue.every(
          el =>
            typeof el === 'string' ||
            typeof el === 'number' ||
            typeof el === 'boolean',
        )
      ) {
        const rawJsonText = !isBlankAnswerText(item.answer_text)
          ? item.answer_text
          : typeof item.answer_value === 'string' &&
            item.answer_value.trim().length > 0
          ? item.answer_value
          : JSON.stringify(serializedValue);
        serialized.push({
          question_id: item.question_id,
          answer_text: rawJsonText,
        });
        continue;
      }

      const valuesArr = Array.isArray(serializedValue)
        ? serializedValue
        : typeof serializedValue === 'string' &&
          serializedValue.trim().length > 0
        ? [serializedValue.trim()]
        : [];
      if (valuesArr.length === 0 && isBlankAnswerText(item.answer_text)) {
        continue;
      }
      if (q?.question_type === 'checkbox') {
        if (valuesArr.length === 0) {
          continue;
        }
        serialized.push({
          question_id: item.question_id,
          answer_value: valuesArr,
        });
        continue;
      }
      const isMirroredSelectionText = item.answer_text === item.answer_value;
      serialized.push({
        question_id: item.question_id,
        answer_text: isMirroredSelectionText ? null : item.answer_text ?? null,
        answer_value: valuesArr,
      });
      continue;
    }

    // Skip empty / unanswered entries so POST /api/v1/medical_records stays valid.
    const hasText = !isBlankAnswerText(item.answer_text);
    const hasScalarValue =
      typeof serializedValue === 'string' && serializedValue.trim().length > 0;
    if (!hasText && !hasScalarValue) {
      continue;
    }

    if (
      hasText &&
      (serializedValue === null ||
        !hasScalarValue ||
        item.answer_text === item.answer_value)
    ) {
      serialized.push({
        question_id: item.question_id,
        answer_text: item.answer_text,
      });
      continue;
    }

    // Backward compatibility for legacy/other answer shapes.
    serialized.push({
      question_id: item.question_id,
      ...(item.question_option_id !== undefined
        ? { question_option_id: item.question_option_id }
        : {}),
      answer_text: item.answer_text ?? null,
      answer_value: serializedValue,
    });
  }

  return serialized;
}

export const patientRecordRepository = {
  /**
   * `medrec01`: Fetch classification questions before creating a Medical Record.
   * Falls back to canonical 6-week CAP/MAN questions when backend returns 404/1004.
   */
  async getClassifyQuestions(): Promise<ClassifyQuestion[]> {
    if (isMockEnabled('medicalRecord')) {
      return z.array(classifyQuestionSchema).parse(getClassifyQuestionsMock());
    }

    try {
      const response = await apiClient.get<
        SlideApiEnvelope<ClassifyQuestion[]>
      >('/api/v1/medical-records/classify-questions');
      return z.array(classifyQuestionSchema).parse(response.data.data);
    } catch (error) {
      if (isClassifyEndpointNotFoundError(error)) {
        return z
          .array(classifyQuestionSchema)
          .parse(getClassifyQuestionsMock());
      }
      throw error;
    }
  },

  /**
   * `medrec02`: Submit classification answers to resolve the appropriate `Template`.
   * Falls back to live `/templates/all` or embedded CAP/MAN template when backend returns 404/1004.
   */
  async classifyTemplate(
    answers: ClassifyAnswerInput[],
  ): Promise<ClassifyTemplateResult> {
    assertOnlineForPatientRecordWrite();

    if (isMockEnabled('medicalRecord')) {
      return classifyResultSchema.parse(classifyTemplateMock(answers));
    }

    try {
      const response = await apiClient.post<
        SlideApiEnvelope<ClassifyTemplateResult>
      >('/api/v1/medical-records/classify', { answers });
      return classifyResultSchema.parse(response.data.data);
    } catch (error) {
      if (isClassifyEndpointNotFoundError(error)) {
        return resolveFallbackClassifyResult(answers);
      }
      throw error;
    }
  },

  /**
   * Creates a Medical Record.
   * - Patient flow (`options.useFormBuilderEndpoint === true`): `POST /api/v1/medical_records` (underscore — Form Builder)
   *   sending `CreateFormRecordRequest { template_id, loai_benh_an: 'CAP' | 'MAN', patient_id, answers }`.
   * - Doctor flow (default): `POST /api/v1/patients/{patient_id}/medical-records` (hyphen — Medical Record CRUD).
   */
  async createMedicalRecord(
    payload: MedicalRecordCreatePayload,
    options?: CreateMedicalRecordOptions,
  ): Promise<MedicalRecordDetail> {
    assertOnlineForPatientRecordWrite();

    if (isMockEnabled('medicalRecord')) {
      const session = getSessionState();
      const created = await createMedicalRecordMock(payload, {
        id: session.user?.id,
        fullName: session.user?.fullName,
      });
      return medicalRecordDetailSchema.parse(created);
    }

    const patientId = resolvePatientId(payload.patient_id);

    if (options?.useFormBuilderEndpoint) {
      const loaiBenhAn = resolveLoaiBenhAn({
        loaiBenhAn: options.loaiBenhAn,
        templateId: payload.template_id,
        templateName: options.templateName,
      });
      const isFallbackTemplate = isLocalFallbackTemplateId(payload.template_id);
      const wirePatientId = patientId
        ? toNumericIdIfPossible(patientId)
        : undefined;
      const formPayload = isFallbackTemplate
        ? {
            loai_benh_an: loaiBenhAn,
            ...(wirePatientId !== undefined
              ? { patient_id: wirePatientId }
              : {}),
            answers: [],
          }
        : {
            template_id: payload.template_id,
            loai_benh_an: loaiBenhAn,
            ...(wirePatientId !== undefined
              ? { patient_id: wirePatientId }
              : {}),
            answers: serializeFormBuilderAnswers(
              payload.answers,
              options.template,
            ),
          };
      const response = await apiClient.post<SlideApiEnvelope<unknown>>(
        '/api/v1/medical_records',
        formPayload,
      );
      const normalized = normalizeDetailPayload(response.data.data);
      const detailObj =
        normalized && typeof normalized === 'object'
          ? (normalized as Record<string, unknown>)
          : {};
      return medicalRecordDetailSchema.parse({
        ...detailObj,
        template_id: detailObj.template_id || payload.template_id,
        record_type: detailObj.record_type ?? loaiBenhAn,
        template_name:
          detailObj.template_name ??
          options.templateName ??
          getRecordTypeLabel(loaiBenhAn),
        answers:
          Array.isArray(detailObj.answers) && detailObj.answers.length > 0
            ? detailObj.answers
            : payload.answers,
      });
    }

    const path = patientId
      ? `/api/v1/patients/${encodeURIComponent(patientId)}/medical-records`
      : '/api/v1/medical-records';
    const requestBody = isLocalFallbackTemplateId(payload.template_id)
      ? {
          loai_benh_an: resolveLoaiBenhAn({
            loaiBenhAn: options?.loaiBenhAn,
            templateId: payload.template_id,
            templateName: options?.templateName,
          }),
          trang_thai: payload.status ?? 'draft',
        }
      : payload;
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      path,
      requestBody,
    );
    return medicalRecordDetailSchema.parse(
      normalizeDetailPayload(response.data.data),
    );
  },

  /**
   * Fetches patient medical records by merging:
   * - `GET /api/v1/medical-records?page=1&size=50` (Spring Page `data.content`, filtered by `patient_id`)
   * - `GET /api/v1/patients/{patient_id}/medical-records/history` (best-effort exam/doctor/follow-up metadata)
   * Keeps authoritative `status` from `/medical-records` and filters by `params?.status` after merging.
   */
  async getMyMedicalRecords(
    params?: MedicalRecordListParams,
  ): Promise<PaginatedResponse<MedicalRecordSummary>> {
    if (isMockEnabled('medicalRecord')) {
      return paginatedSummarySchema.parse(getMyMedicalRecordsMock(params));
    }

    const patientId = resolvePatientId(params?.patient_id);

    if (!patientId) {
      const queryParams = params?.status
        ? { status: params.status }
        : undefined;
      const response = await apiClient.get<SlideApiEnvelope<unknown>>(
        '/api/v1/medical-records',
        queryParams ? { params: queryParams } : undefined,
      );
      const rawData = response.data.data;
      if (
        rawData &&
        typeof rawData === 'object' &&
        !Array.isArray(rawData) &&
        Array.isArray((rawData as Record<string, unknown>).items)
      ) {
        return paginatedSummarySchema.parse(rawData);
      }
      const list = extractMedicalRecordList(rawData)
        .map(item => mapRawMedicalRecordToSummary(item, ''))
        .filter((item): item is MedicalRecordSummary => item !== null);
      const filtered = params?.status
        ? list.filter(item => item.status === params.status)
        : list;
      const page = params?.page ?? 1;
      const limit =
        params?.limit ?? (filtered.length > 0 ? filtered.length : 20);
      return {
        items: filtered,
        page,
        limit,
        total_records: filtered.length,
        total_pages: Math.max(1, Math.ceil(filtered.length / limit)),
      };
    }

    const historyPath = `/api/v1/patients/${encodeURIComponent(
      patientId,
    )}/medical-records/history`;

    const [recordsSettled, historySettled] = await Promise.allSettled([
      apiClient.get<SlideApiEnvelope<unknown>>('/api/v1/medical-records', {
        params: { page: 1, size: 50 },
      }),
      apiClient.get<SlideApiEnvelope<unknown>>(historyPath),
    ]);

    if (
      recordsSettled.status === 'rejected' &&
      historySettled.status === 'rejected'
    ) {
      throw recordsSettled.reason;
    }

    const session = getSessionState();
    const isOwnPatientQuery =
      session.role === 'PATIENT' && !params?.patient_id?.trim();

    const recordsList: MedicalRecordSummary[] = [];
    if (recordsSettled.status === 'fulfilled') {
      const rawItems = extractMedicalRecordList(
        recordsSettled.value.data?.data,
      );
      for (const rawItem of rawItems) {
        const mapped = mapRawMedicalRecordToSummary(rawItem, patientId);
        if (
          mapped &&
          (isOwnPatientQuery || String(mapped.patient_id) === String(patientId))
        ) {
          recordsList.push(mapped);
        }
      }
    }

    const historyList: MedicalRecordSummary[] = [];
    if (historySettled.status === 'fulfilled') {
      const rawHistoryData = historySettled.value.data?.data;
      if (Array.isArray(rawHistoryData)) {
        const parsedHistory = z
          .array(examHistoryResponseSchema)
          .safeParse(rawHistoryData);
        if (parsedHistory.success) {
          for (const entry of parsedHistory.data) {
            historyList.push(mapExamHistoryToSummary(entry, patientId));
          }
        }
      } else if (
        rawHistoryData &&
        typeof rawHistoryData === 'object' &&
        Array.isArray((rawHistoryData as Record<string, unknown>).items)
      ) {
        const parsedPage = paginatedSummarySchema.safeParse(rawHistoryData);
        if (parsedPage.success) {
          historyList.push(...parsedPage.data.items);
        }
      }
    }

    let merged = mergeMedicalRecordSummaries(recordsList, historyList).map(
      item => {
        if (item.created_at) {
          return item;
        }
        try {
          const cachedRaw = getMedicalMmkv().getString(
            `medical-record:detail:${item.id}`,
          );
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw) as { created_at?: unknown };
            if (
              typeof cached.created_at === 'string' &&
              cached.created_at.trim().length > 0
            ) {
              return { ...item, created_at: cached.created_at };
            }
          }
        } catch {
          // Ignore corrupted cache entry
        }
        return item;
      },
    );

    const missingDateItems = merged
      .filter(item => !item.created_at && item.id.trim().length > 0)
      .slice(0, 5);
    if (missingDateItems.length > 0) {
      const backfilled = await Promise.allSettled(
        missingDateItems.map(async item => {
          const res = await apiClient.get<SlideApiEnvelope<unknown>>(
            `/api/v1/medical_records/${encodeURIComponent(item.id)}/answers`,
          );
          const raw = res.data?.data;
          const entries: unknown[] = Array.isArray(raw)
            ? raw
            : raw && typeof raw === 'object'
            ? Array.isArray((raw as Record<string, unknown>).items)
              ? ((raw as Record<string, unknown>).items as unknown[])
              : Array.isArray((raw as Record<string, unknown>).answers)
              ? ((raw as Record<string, unknown>).answers as unknown[])
              : []
            : [];
          let earliest: string | undefined;
          let earliestMs = Number.POSITIVE_INFINITY;
          for (const entry of entries) {
            if (!entry || typeof entry !== 'object') {
              continue;
            }
            const obj = entry as Record<string, unknown>;
            const rawTs = obj.created_at ?? obj.updated_at;
            if (typeof rawTs !== 'string' || !rawTs.trim()) {
              continue;
            }
            const ms = Date.parse(rawTs.trim());
            if (!Number.isNaN(ms) && ms < earliestMs) {
              earliestMs = ms;
              earliest = rawTs.trim();
            }
          }
          return { id: item.id, created_at: earliest };
        }),
      );
      const dateById = new Map<string, string>();
      for (const result of backfilled) {
        if (result.status === 'fulfilled' && result.value.created_at) {
          dateById.set(result.value.id, result.value.created_at);
        }
      }
      if (dateById.size > 0) {
        merged = merged.map(item => {
          const filled = dateById.get(item.id);
          return !item.created_at && filled
            ? { ...item, created_at: filled }
            : item;
        });
      }
    }
    const filtered = params?.status
      ? merged.filter(item => item.status === params.status)
      : merged;
    const page = params?.page ?? 1;
    const limit = params?.limit ?? (filtered.length > 0 ? filtered.length : 20);
    const total_records = filtered.length;
    const total_pages = Math.max(1, Math.ceil(total_records / limit));
    return {
      items: filtered,
      page,
      limit,
      total_records,
      total_pages,
    };
  },

  /**
   * `GET /api/v1/exams?record_id=`: Fetch exam sessions linked to a Medical Record.
   */
  async getExamsByRecord(recordId: string): Promise<ExamResponse[]> {
    if (isMockEnabled('medicalRecord')) {
      const detail = await getMedicalRecordDetailMock(recordId);
      if (!detail.exam_id) {
        return [];
      }
      return [
        {
          exam_id: detail.exam_id,
          record_id: detail.id,
          doctor_id: detail.assigned_doctor_id ?? null,
          record_type: detail.record_type ?? null,
          status: detail.status,
          exam_date: detail.exam_date ?? null,
          visit_number: detail.visit_number ?? null,
          exam_session_type: detail.exam_session_type ?? null,
          follow_up_date: detail.follow_up_date ?? null,
          visit_summary: detail.visit_summary ?? null,
          next_visit_plan: detail.next_visit_plan ?? null,
          instructions: detail.instructions ?? null,
        },
      ];
    }

    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      '/api/v1/exams',
      { params: { record_id: recordId } },
    );
    const data = response.data.data;
    const items = Array.isArray(data)
      ? data
      : typeof data === 'object' &&
        data !== null &&
        Array.isArray((data as Record<string, unknown>).items)
      ? ((data as Record<string, unknown>).items as unknown[])
      : [];
    return z.array(examResponseSchema).parse(items);
  },

  /**
   * `medrec06`: Fetch summary card for a Medical Record.
   */
  async getMedicalRecordSummary(
    medicalRecordId: string,
  ): Promise<MedicalRecordSummary> {
    if (isMockEnabled('medicalRecord')) {
      return medicalRecordSummarySchema.parse(
        getMedicalRecordSummaryMock(medicalRecordId),
      );
    }

    const response = await apiClient.get<
      SlideApiEnvelope<MedicalRecordSummary>
    >(`/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}/summary`);
    return medicalRecordSummarySchema.parse(response.data.data);
  },

  /**
   * `GET /api/v1/medical-records/{id}` (hyphen — Medical Record CRUD):
   * Fetch full Medical Record detail and answers, enriching follow-up/exam fields
   * from `GET /api/v1/exams?record_id=` when omitted by the record endpoint.
   */
  async getMedicalRecordDetail(
    medicalRecordId: string,
  ): Promise<MedicalRecordDetail> {
    if (isMockEnabled('medicalRecord')) {
      const detail = await getMedicalRecordDetailMock(medicalRecordId);
      return medicalRecordDetailSchema.parse(detail);
    }

    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      `/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}`,
    );
    let detail = medicalRecordDetailSchema.parse(
      normalizeDetailPayload(response.data.data),
    );

    if (detail.answers.length === 0) {
      try {
        const answersRes = await apiClient.get<SlideApiEnvelope<unknown>>(
          `/api/v1/medical_records/${encodeURIComponent(
            medicalRecordId,
          )}/answers`,
        );
        const rawAnswers = Array.isArray(answersRes.data?.data)
          ? answersRes.data.data
          : [];
        if (rawAnswers.length > 0) {
          const parsedAnswers = z
            .array(medicalRecordAnswerSchema)
            .safeParse(rawAnswers);
          if (parsedAnswers.success && parsedAnswers.data.length > 0) {
            const earliestCreatedAt = rawAnswers
              .map(item =>
                item && typeof item === 'object'
                  ? (item as Record<string, unknown>).created_at
                  : null,
              )
              .filter(
                (val): val is string =>
                  typeof val === 'string' && val.trim().length > 0,
              )
              .sort()[0];
            detail = {
              ...detail,
              answers: parsedAnswers.data,
              created_at: detail.created_at || earliestCreatedAt || '',
            };
          }
        }
      } catch (err) {
        if (!isNotFoundApiError(err)) {
          // Ignore 405/network issues on answers hydration so record detail stays usable.
        }
      }
    }

    if (detail.answers.length === 0) {
      try {
        const cachedRaw = getMedicalMmkv().getString(
          `medical-record:detail:${medicalRecordId}`,
        );
        if (cachedRaw) {
          const parsedCached = medicalRecordDetailSchema.safeParse(
            JSON.parse(cachedRaw),
          );
          if (parsedCached.success && parsedCached.data.answers.length > 0) {
            detail = {
              ...detail,
              answers: parsedCached.data.answers,
              created_at: detail.created_at || parsedCached.data.created_at,
            };
          }
        }
      } catch {
        // Ignore corrupted cache entry
      }
    }

    const needsExamHydration =
      !detail.exam_id ||
      !detail.assigned_doctor_name ||
      !detail.created_at ||
      !detail.exam_date ||
      !detail.record_type ||
      !detail.follow_up_date ||
      !detail.instructions ||
      !detail.next_visit_plan;
    if (!needsExamHydration) {
      return detail;
    }

    try {
      const exams = await patientRecordRepository.getExamsByRecord(
        medicalRecordId,
      );
      const targetExam =
        (detail.exam_id
          ? exams.find(exam => exam.exam_id === detail.exam_id)
          : undefined) ?? exams[exams.length - 1];
      if (!targetExam) {
        return detail;
      }

      let hydratedExam: ExamResponse = targetExam;
      const missingExamDetailFields =
        !(detail.instructions ?? targetExam.instructions) ||
        !(detail.next_visit_plan ?? targetExam.next_visit_plan);
      if (missingExamDetailFields && targetExam.exam_id) {
        try {
          const examDetailRes = await apiClient.get<SlideApiEnvelope<unknown>>(
            `/api/v1/exams/${encodeURIComponent(targetExam.exam_id)}`,
          );
          const parsedExamDetail = examResponseSchema.safeParse(
            examDetailRes?.data?.data,
          );
          if (parsedExamDetail.success) {
            hydratedExam = {
              ...targetExam,
              ...parsedExamDetail.data,
              doctor: parsedExamDetail.data.doctor ?? targetExam.doctor,
              clinic: parsedExamDetail.data.clinic ?? targetExam.clinic,
            };
          }
        } catch {
          // Safe fallback to summary fields from GET /api/v1/exams?record_id=
        }
      }

      const recordType = detail.record_type ?? hydratedExam.record_type ?? null;
      return {
        ...detail,
        exam_id: detail.exam_id ?? hydratedExam.exam_id,
        assigned_doctor_id:
          detail.assigned_doctor_id ??
          hydratedExam.doctor_id ??
          hydratedExam.doctor?.doctor_id ??
          null,
        assigned_doctor_name:
          detail.assigned_doctor_name ?? hydratedExam.doctor?.full_name ?? null,
        record_type: recordType,
        template_name:
          detail.template_name ?? getRecordTypeLabel(recordType) ?? null,
        exam_date: detail.exam_date ?? hydratedExam.exam_date ?? null,
        created_at: detail.created_at || hydratedExam.exam_date || '',
        visit_number: detail.visit_number ?? hydratedExam.visit_number ?? null,
        exam_session_type:
          detail.exam_session_type ?? hydratedExam.exam_session_type ?? null,
        follow_up_date:
          detail.follow_up_date ?? hydratedExam.follow_up_date ?? null,
        visit_summary:
          detail.visit_summary ?? hydratedExam.visit_summary ?? null,
        next_visit_plan:
          detail.next_visit_plan ?? hydratedExam.next_visit_plan ?? null,
        instructions: detail.instructions ?? hydratedExam.instructions ?? null,
      };
    } catch {
      return detail;
    }
  },

  /**
   * `PUT /api/v1/medical_records/{id}/answers` (underscore — Form Builder):
   * Upsert answers on an active (non-completed) Medical Record.
   * Rejects with code `1005` / `1010` when already `completed`.
   */
  async upsertMedicalRecordAnswers(
    medicalRecordId: string,
    payload: MedicalRecordUpsertAnswersPayload,
    options?: { template?: Template | null },
  ): Promise<MedicalRecordDetail> {
    assertOnlineForPatientRecordWrite();

    if (isMockEnabled('medicalRecord')) {
      const updated = await upsertMedicalRecordAnswersMock(
        medicalRecordId,
        payload,
      );
      return medicalRecordDetailSchema.parse(updated);
    }

    const response = await apiClient.put<SlideApiEnvelope<unknown>>(
      `/api/v1/medical_records/${encodeURIComponent(medicalRecordId)}/answers`,
      {
        ...payload,
        answers: serializeFormBuilderAnswers(
          payload.answers,
          options?.template,
        ),
      },
    );
    const data = response.data.data;
    if (Array.isArray(data)) {
      const parsedAnswers = z.array(medicalRecordAnswerSchema).parse(data);
      return {
        id: medicalRecordId,
        patient_id: resolvePatientId() ?? '',
        template_id: '',
        status: 'in_progress',
        created_at: '',
        answers: parsedAnswers,
      };
    }
    const isCountPayload =
      typeof data === 'object' &&
      data !== null &&
      'count' in data &&
      !('id' in data) &&
      !('record_id' in data) &&
      !('medical_record_id' in data);
    if (isCountPayload) {
      answerCountResponseSchema.parse(data);
      try {
        const refreshed = await patientRecordRepository.getMedicalRecordDetail(
          medicalRecordId,
        );
        return {
          ...refreshed,
          answers:
            refreshed.answers.length > 0 ? refreshed.answers : payload.answers,
        };
      } catch {
        return {
          id: medicalRecordId,
          patient_id: resolvePatientId() ?? '',
          template_id: '',
          status: 'in_progress',
          created_at: '',
          answers: payload.answers,
        };
      }
    }
    return medicalRecordDetailSchema.parse(normalizeDetailPayload(data));
  },

  /**
   * `GET /api/v1/lab-results?exam_id=`: Fetch and merge lab results across all exam sessions
   * for a Medical Record, silently skipping sessions that return 404/1004.
   * Supports both array payloads and OpenAPI single `LabResultResponse` objects.
   */
  async getLabRequestsByMedicalRecord(
    medicalRecordId: string,
    options?: { examId?: string },
  ): Promise<LabRequestRecord[]> {
    if (isMockEnabled('clinical')) {
      return z
        .array(patientLabRequestRecordSchema)
        .parse(getLabRequestsByMedicalRecordMock(medicalRecordId));
    }

    let examIds: string[] = [];
    if (options?.examId) {
      examIds = [options.examId];
    } else {
      try {
        const exams = await patientRecordRepository.getExamsByRecord(
          medicalRecordId,
        );
        examIds = Array.from(
          new Set(
            exams
              .map(exam => exam.exam_id?.trim())
              .filter((id): id is string => Boolean(id)),
          ),
        );
      } catch {
        examIds = [];
      }
      if (examIds.length === 0) {
        return [];
      }
    }

    const mergedById = new Map<string, LabRequestRecord>();
    const results = await Promise.all(
      examIds.map(async examId => {
        try {
          const response = await apiClient.get<SlideApiEnvelope<unknown>>(
            '/api/v1/lab-results',
            { params: { exam_id: examId } },
          );
          return normalizeLabResultPayload(
            response.data.data,
            medicalRecordId,
            examId,
          );
        } catch (error) {
          if (isNotFoundApiError(error)) {
            return [];
          }
          throw error;
        }
      }),
    );

    for (const labList of results) {
      for (const lab of labList) {
        if (!mergedById.has(lab.id)) {
          mergedById.set(lab.id, lab);
        }
      }
    }
    return Array.from(mergedById.values());
  },

  /**
   * `GET /api/v1/stop-instructions?prescription_id=`: Fetch stop-medication instructions
   * for a specific prescription (never sends `record_id`).
   */
  async getStopInstructionsByPrescription(
    prescriptionId: string,
  ): Promise<PatientPrescriptionStopInstruction[]> {
    if (!prescriptionId.trim() || isMockEnabled('clinical')) {
      return [];
    }

    try {
      const response = await apiClient.get<SlideApiEnvelope<unknown>>(
        '/api/v1/stop-instructions',
        { params: { prescription_id: toNumericIdIfPossible(prescriptionId) } },
      );
      const rawData = response.data.data;
      const rawInstructions = Array.isArray(rawData)
        ? rawData
        : rawData &&
          typeof rawData === 'object' &&
          Array.isArray((rawData as { instructions?: unknown }).instructions)
        ? (rawData as { instructions: unknown[] }).instructions
        : [];
      const parsed: PatientPrescriptionStopInstruction[] = [];
      for (const item of rawInstructions) {
        const result = prescriptionStopInstructionSchema.safeParse(item);
        if (result.success) {
          parsed.push(result.data);
        }
      }
      return parsed;
    } catch (error) {
      if (isNotFoundApiError(error)) {
        return [];
      }
      return [];
    }
  },

  /**
   * `GET /api/v1/prescriptions?record_id=`: Fetch Prescriptions for a Medical Record.
   * Supports both raw arrays and `{ items }` paginated envelopes and normalizes live server fields.
   */
  async getPrescriptionsByMedicalRecord(
    medicalRecordId: string,
  ): Promise<PatientPrescriptionDetail[]> {
    if (isMockEnabled('clinical')) {
      return z
        .array(patientPrescriptionRecordSchema)
        .parse(getPrescriptionsByMedicalRecordMock(medicalRecordId));
    }

    try {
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
      return z.array(patientPrescriptionRecordSchema).parse(list);
    } catch (error) {
      if (isZodError(error)) {
        throw new Error(
          'Không thể đọc dữ liệu đơn thuốc từ máy chủ. Vui lòng thử lại sau.',
        );
      }
      throw error;
    }
  },
};
