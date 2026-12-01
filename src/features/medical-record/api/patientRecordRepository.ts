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
  type MedicalRecordCreatePayload,
  type MedicalRecordDetail,
  type MedicalRecordListParams,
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
  templateSchema,
} from '../../dynamic-form/api/templateRepository';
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
});

export const medicalRecordSummarySchema: z.ZodType<MedicalRecordSummary> =
  medicalRecordSummaryObjectSchema;

export const medicalRecordDetailSchema: z.ZodType<MedicalRecordDetail> =
  medicalRecordSummaryObjectSchema.extend({
    template: templateSchema.optional(),
    answers: z.array(medicalRecordAnswerSchema).default([]),
  });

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

export const patientRecordRepository = {
  /**
   * `medrec01`: Fetch classification questions before creating a Medical Record.
   */
  async getClassifyQuestions(): Promise<ClassifyQuestion[]> {
    if (isMockEnabled('medicalRecord')) {
      return z.array(classifyQuestionSchema).parse(getClassifyQuestionsMock());
    }

    const response = await apiClient.get<SlideApiEnvelope<ClassifyQuestion[]>>(
      '/api/v1/medical-records/classify-questions',
    );
    return z.array(classifyQuestionSchema).parse(response.data.data);
  },

  /**
   * `medrec02`: Submit classification answers to resolve the appropriate `Template`.
   */
  async classifyTemplate(
    answers: ClassifyAnswerInput[],
  ): Promise<ClassifyTemplateResult> {
    assertOnlineForPatientRecordWrite();

    if (isMockEnabled('medicalRecord')) {
      return classifyResultSchema.parse(classifyTemplateMock(answers));
    }

    const response = await apiClient.post<
      SlideApiEnvelope<ClassifyTemplateResult>
    >('/api/v1/medical-records/classify', { answers });
    return classifyResultSchema.parse(response.data.data);
  },

  /**
   * `medrec03`: Create a new Medical Record with stripped `answers[]`.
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

    const response = await apiClient.post<
      SlideApiEnvelope<MedicalRecordDetail>
    >('/api/v1/medical-records', payload);
    return medicalRecordDetailSchema.parse(response.data.data);
  },

  /**
   * `medrec13`: List the current Patient's Medical Records.
   */
  async getMyMedicalRecords(
    params?: MedicalRecordListParams,
  ): Promise<PaginatedResponse<MedicalRecordSummary>> {
    if (isMockEnabled('medicalRecord')) {
      return paginatedSummarySchema.parse(getMyMedicalRecordsMock(params));
    }

    const response = await apiClient.get<
      SlideApiEnvelope<PaginatedResponse<MedicalRecordSummary>>
    >('/api/v1/medical-records/my-records', { params });
    return paginatedSummarySchema.parse(response.data.data);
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
    >(`/api/v1/medical-records/${medicalRecordId}/summary`);
    return medicalRecordSummarySchema.parse(response.data.data);
  },

  /**
   * `medrec05` / `medrec08`: Fetch full Medical Record detail and answers.
   */
  async getMedicalRecordDetail(
    medicalRecordId: string,
  ): Promise<MedicalRecordDetail> {
    if (isMockEnabled('medicalRecord')) {
      const detail = await getMedicalRecordDetailMock(medicalRecordId);
      return medicalRecordDetailSchema.parse(detail);
    }

    const response = await apiClient.get<SlideApiEnvelope<MedicalRecordDetail>>(
      `/api/v1/medical-records/${medicalRecordId}`,
    );
    return medicalRecordDetailSchema.parse(response.data.data);
  },

  /**
   * `medrec10`: Upsert answers on an active (non-completed) Medical Record.
   * Rejects with code `1010` when already `completed`.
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

    const response = await apiClient.put<SlideApiEnvelope<MedicalRecordDetail>>(
      `/api/v1/medical-records/${medicalRecordId}/answers`,
      payload,
    );
    return medicalRecordDetailSchema.parse(response.data.data);
  },

  /**
   * `lab02`: Fetch Lab Requests and nested results for a Medical Record.
   */
  async getLabRequestsByMedicalRecord(
    medicalRecordId: string,
  ): Promise<LabRequestRecord[]> {
    if (isMockEnabled('clinical')) {
      return z
        .array(patientLabRequestRecordSchema)
        .parse(getLabRequestsByMedicalRecordMock(medicalRecordId));
    }

    const response = await apiClient.get<SlideApiEnvelope<LabRequestRecord[]>>(
      `/api/v1/lab-requests/medical-record/${medicalRecordId}`,
    );
    return z.array(patientLabRequestRecordSchema).parse(response.data.data);
  },

  /**
   * Internal contract (ADR-0002): Fetch Prescriptions for a Medical Record.
   */
  async getPrescriptionsByMedicalRecord(
    medicalRecordId: string,
  ): Promise<PrescriptionRecord[]> {
    if (isMockEnabled('clinical')) {
      return z
        .array(patientPrescriptionRecordSchema)
        .parse(getPrescriptionsByMedicalRecordMock(medicalRecordId));
    }

    const response = await apiClient.get<
      SlideApiEnvelope<PrescriptionRecord[]>
    >(`/api/v1/prescriptions/medical-record/${medicalRecordId}`);
    return z.array(patientPrescriptionRecordSchema).parse(response.data.data);
  },
};
