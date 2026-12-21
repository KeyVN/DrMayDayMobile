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
import { ApiError, apiClient } from '../../../core/api/apiClient';
import {
  zodOptionalStringNumber,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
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

const medicalRecordAnswerSchema = z.object({
  id: idSchema.optional(),
  question_id: idSchema,
  question_option_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  answer_text: optionalNullableString,
  answer_value: optionalNullableString,
  attachments: z
    .array(mediaAttachmentSchema)
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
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

const examDoctorSchema = z.object({
  doctor_id: z
    .union([idSchema, z.null()])
    .optional()
    .transform(v => v ?? null),
  full_name: optionalNullableString,
  specialty: optionalNullableString,
});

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
  const normalized = (rawStatus ?? '').toLowerCase();
  if ((MEDICAL_RECORD_STATUSES as readonly string[]).includes(normalized)) {
    return normalized as MedicalRecordStatus;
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
  return user.id?.trim() || undefined;
}

function mapExamHistoryToSummary(
  entry: ExamHistoryResponse,
  fallbackPatientId: string,
): MedicalRecordSummary {
  return {
    id: entry.record_id,
    patient_id: fallbackPatientId,
    patient_name: null,
    template_id: '',
    template_name: null,
    assigned_doctor_id: entry.doctor_id ?? entry.doctor?.doctor_id ?? null,
    assigned_doctor_name: entry.doctor?.full_name ?? null,
    status: normalizeRecordStatus(entry.status),
    instructions: null,
    created_at: entry.exam_date ?? '',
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
  if ('id' in obj && obj.id !== undefined) {
    return raw;
  }
  if ('record_id' in obj && obj.record_id !== undefined) {
    return {
      ...obj,
      id: obj.record_id,
      patient_id: obj.patient_id ?? '',
      template_id: obj.template_id ?? '',
      status: normalizeRecordStatus(
        typeof obj.status === 'string' ? obj.status : null,
      ),
      created_at:
        (typeof obj.created_at === 'string' && obj.created_at) ||
        (typeof obj.first_examination_at === 'string' &&
          obj.first_examination_at) ||
        '',
      answers: Array.isArray(obj.answers) ? obj.answers : [],
    };
  }
  return raw;
}

export function isMedicalRecordConflictError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === '1005' || error.code === '1010')
  );
}

export function getPatientRecordErrorMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) {
    return null;
  }
  if (error.code === '1005') {
    return (
      error.message ||
      'Bệnh nhân đã có hồ sơ đang hoạt động hoặc hồ sơ đã hoàn tất (Mã 1005).'
    );
  }
  if (error.code === '1003') {
    return (
      error.message || 'Mục biểu mẫu này không dành cho bệnh nhân (Mã 1003).'
    );
  }
  if (error.code === '1001') {
    return (
      error.message ||
      'Dữ liệu câu trả lời hoặc loại bệnh án không hợp lệ (Mã 1001).'
    );
  }
  if (error.code === '1010') {
    return (
      error.message ||
      'Hồ sơ đã hoàn tất hoặc bị khóa, không thể chỉnh sửa (Mã 1010).'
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

const prescriptionItemSchema = z.object({
  id: idSchema,
  medicine_name: z.string(),
  dosage: z.string(),
  frequency: z.string(),
  duration: z.string(),
  instruction: optionalNullableString,
});

export const patientPrescriptionRecordSchema: z.ZodType<PrescriptionRecord> =
  z.object({
    id: idSchema,
    medical_record_id: idSchema,
    note: optionalNullableString,
    created_at: z.string(),
    items: z.array(prescriptionItemSchema),
  });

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
   * `POST /api/v1/patients/{patient_id}/medical-records` (hyphen — Medical Record CRUD).
   */
  async createMedicalRecord(
    payload: MedicalRecordCreatePayload,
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
    const path = patientId
      ? `/api/v1/patients/${encodeURIComponent(patientId)}/medical-records`
      : '/api/v1/medical-records';
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      path,
      payload,
    );
    return medicalRecordDetailSchema.parse(
      normalizeDetailPayload(response.data.data),
    );
  },

  /**
   * `GET /api/v1/patients/{patient_id}/medical-records/history` (query `status?`).
   * Maps `ExamHistoryResponse[]` into `PaginatedResponse<MedicalRecordSummary>`.
   */
  async getMyMedicalRecords(
    params?: MedicalRecordListParams,
  ): Promise<PaginatedResponse<MedicalRecordSummary>> {
    if (isMockEnabled('medicalRecord')) {
      return paginatedSummarySchema.parse(getMyMedicalRecordsMock(params));
    }

    const patientId = resolvePatientId(params?.patient_id);
    const path = patientId
      ? `/api/v1/patients/${encodeURIComponent(
          patientId,
        )}/medical-records/history`
      : '/api/v1/medical-records';
    const queryParams = params?.status ? { status: params.status } : undefined;

    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      path,
      queryParams ? { params: queryParams } : undefined,
    );
    const rawData = response.data.data;

    if (Array.isArray(rawData)) {
      const historyItems = z.array(examHistoryResponseSchema).parse(rawData);
      const mappedAll = historyItems.map(item =>
        mapExamHistoryToSummary(item, patientId ?? ''),
      );
      // Deduplicate by record_id, keeping the latest visit/exam per medical record.
      const byRecordId = new Map<string, MedicalRecordSummary>();
      for (const summary of mappedAll) {
        const prev = byRecordId.get(summary.id);
        if (!prev || (summary.visit_number ?? 0) >= (prev.visit_number ?? 0)) {
          byRecordId.set(summary.id, summary);
        }
      }
      const mapped = Array.from(byRecordId.values());
      const page = params?.page ?? 1;
      const limit = params?.limit ?? (mapped.length > 0 ? mapped.length : 20);
      const total_records = mapped.length;
      const total_pages = Math.max(1, Math.ceil(total_records / limit));
      return {
        items: mapped,
        page,
        limit,
        total_records,
        total_pages,
      };
    }

    return paginatedSummarySchema.parse(rawData);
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
    const detail = medicalRecordDetailSchema.parse(
      normalizeDetailPayload(response.data.data),
    );

    const needsExamHydration =
      !detail.exam_id ||
      (!detail.follow_up_date &&
        !detail.instructions &&
        !detail.next_visit_plan);
    if (!needsExamHydration) {
      return detail;
    }

    try {
      const exams = await patientRecordRepository.getExamsByRecord(
        medicalRecordId,
      );
      const latestExam = exams[exams.length - 1];
      if (!latestExam) {
        return detail;
      }
      return {
        ...detail,
        exam_id: detail.exam_id ?? latestExam.exam_id,
        exam_date: detail.exam_date ?? latestExam.exam_date ?? null,
        visit_number: detail.visit_number ?? latestExam.visit_number ?? null,
        exam_session_type:
          detail.exam_session_type ?? latestExam.exam_session_type ?? null,
        follow_up_date:
          detail.follow_up_date ?? latestExam.follow_up_date ?? null,
        visit_summary: detail.visit_summary ?? latestExam.visit_summary ?? null,
        next_visit_plan:
          detail.next_visit_plan ?? latestExam.next_visit_plan ?? null,
        instructions: detail.instructions ?? latestExam.instructions ?? null,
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
      payload,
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
    return medicalRecordDetailSchema.parse(normalizeDetailPayload(data));
  },

  /**
   * `GET /api/v1/lab-results?exam_id=`: Fetch lab results for an exam/record.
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

    let examId = options?.examId;
    if (!examId) {
      try {
        const exams = await patientRecordRepository.getExamsByRecord(
          medicalRecordId,
        );
        examId = exams[exams.length - 1]?.exam_id ?? medicalRecordId;
      } catch {
        examId = medicalRecordId;
      }
    }

    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      '/api/v1/lab-results',
      { params: { exam_id: examId } },
    );
    const rawData = response.data.data;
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
  },

  /**
   * `GET /api/v1/prescriptions?record_id=`: Fetch Prescriptions for a Medical Record.
   * Supports both raw arrays and `{ items }` paginated envelopes.
   */
  async getPrescriptionsByMedicalRecord(
    medicalRecordId: string,
  ): Promise<PrescriptionRecord[]> {
    if (isMockEnabled('clinical')) {
      return z
        .array(patientPrescriptionRecordSchema)
        .parse(getPrescriptionsByMedicalRecordMock(medicalRecordId));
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
    return z.array(patientPrescriptionRecordSchema).parse(list);
  },
};
