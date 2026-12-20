import { z } from 'zod';
import type {
  PaginatedResponse,
  SlideApiEnvelope,
} from '../../../contracts/api.contract';
import {
  MEDICAL_RECORD_STATUSES,
  type MedicalRecordListParams,
  type MedicalRecordSummary,
} from '../../../contracts/medicalRecord.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { zodStringNumber } from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  claimDoctorMedicalRecordMock,
  getDoctorMedicalRecordSummaryMock,
  listDoctorPendingRecordsMock,
} from './doctorPendingMock';

const optionalNullableString = z
  .string()
  .nullable()
  .optional()
  .transform(value => {
    if (value === undefined || value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

const medicalRecordSummarySchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  patient_id: z.union([z.string(), z.number()]).transform(String),
  patient_name: optionalNullableString,
  template_id: z.union([z.string(), z.number()]).transform(String),
  template_name: optionalNullableString,
  assigned_doctor_id: z
    .union([z.string(), z.number()])
    .nullable()
    .optional()
    .transform(value => (value == null ? null : String(value))),
  assigned_doctor_name: optionalNullableString,
  status: z.enum(MEDICAL_RECORD_STATUSES),
  instructions: optionalNullableString,
  created_at: z.string(),
  updated_at: optionalNullableString,
  completed_at: optionalNullableString,
});

const paginatedMedicalRecordSummarySchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      limit: obj.limit ?? obj.size ?? obj.page_size ?? 10,
      total_records: obj.total_records ?? obj.total_items ?? 0,
    };
  },
  z.object({
    items: z.array(medicalRecordSummarySchema),
    page: zodStringNumber,
    limit: zodStringNumber,
    total_records: zodStringNumber,
    total_pages: zodStringNumber.optional(),
  }),
);

function parsePaginatedSummary(
  raw: unknown,
): PaginatedResponse<MedicalRecordSummary> {
  const parsed = paginatedMedicalRecordSummarySchema.parse(raw);
  return {
    items: parsed.items,
    page: parsed.page,
    limit: parsed.limit,
    total_records: parsed.total_records,
    total_pages:
      parsed.total_pages ??
      Math.max(1, Math.ceil(parsed.total_records / parsed.limit)),
  };
}

/**
 * `medrec04`: List medical records filtered by status, patient_id, page, and limit.
 */
export async function listDoctorPendingRecords(
  params: MedicalRecordListParams = {},
): Promise<PaginatedResponse<MedicalRecordSummary>> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.floor(params.limit ?? 10));
  const normalizedParams: MedicalRecordListParams = {
    ...params,
    page,
    limit,
  };

  if (isMockEnabled('doctor')) {
    return parsePaginatedSummary(
      listDoctorPendingRecordsMock(normalizedParams),
    );
  }

  const queryParams: Record<string, string | number> = {
    page,
    size: limit,
  };

  if (params.status) {
    queryParams.status = params.status;
  }
  const trimmedPatientId = params.patient_id?.trim();
  if (trimmedPatientId) {
    queryParams.patient_id = trimmedPatientId;
  }
  if (params.assigned_doctor_id) {
    queryParams.assigned_doctor_id = params.assigned_doctor_id;
  }

  const response = await apiClient.get<
    SlideApiEnvelope<PaginatedResponse<MedicalRecordSummary>>
  >('/api/v1/medical-records', {
    params: queryParams,
  });

  return parsePaginatedSummary(response.data.data);
}

/**
 * `medrec06`: Fetch summary card metadata for a medical record.
 */
export async function getDoctorMedicalRecordSummary(
  medicalRecordId: string,
): Promise<MedicalRecordSummary> {
  if (isMockEnabled('doctor')) {
    return medicalRecordSummarySchema.parse(
      getDoctorMedicalRecordSummaryMock(medicalRecordId),
    );
  }

  const response = await apiClient.get<SlideApiEnvelope<MedicalRecordSummary>>(
    `/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}/summary`,
  );

  return medicalRecordSummarySchema.parse(response.data.data);
}

/**
 * `medrec07`: Claim a pending medical record for the current Doctor.
 * Blocked when offline per ADR-0004 (read-only offline mode).
 * Rejects duplicate/concurrent claims with code `1010`.
 */
export async function claimDoctorMedicalRecord(
  medicalRecordId: string,
): Promise<MedicalRecordSummary> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể tiếp nhận ca khám khi mất kết nối mạng.',
      {
        code: 'NETWORK_ERROR',
      },
    );
  }

  if (isMockEnabled('doctor')) {
    return medicalRecordSummarySchema.parse(
      claimDoctorMedicalRecordMock(medicalRecordId),
    );
  }

  const response = await apiClient.post<SlideApiEnvelope<MedicalRecordSummary>>(
    `/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}/claim`,
  );

  return medicalRecordSummarySchema.parse(response.data.data);
}
