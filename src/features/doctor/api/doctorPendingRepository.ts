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

const medicalRecordSummarySchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      id: obj.id ?? obj.record_id,
      patient_name: obj.patient_name ?? obj.full_name ?? null,
      template_id: obj.template_id ?? '',
      created_at: obj.created_at ?? obj.exam_date ?? '',
    };
  },
  z.object({
    id: z.union([z.string(), z.number()]).transform(String),
    patient_id: z.union([z.string(), z.number()]).transform(String),
    patient_name: optionalNullableString,
    template_id: z
      .union([z.string(), z.number(), z.null()])
      .optional()
      .transform(v => (v == null ? '' : String(v))),
    template_name: optionalNullableString,
    assigned_doctor_id: z
      .union([z.string(), z.number()])
      .nullable()
      .optional()
      .transform(value => (value == null ? null : String(value))),
    assigned_doctor_name: optionalNullableString,
    status: z.enum(MEDICAL_RECORD_STATUSES),
    instructions: optionalNullableString,
    created_at: z.string().default(''),
    updated_at: optionalNullableString,
    completed_at: optionalNullableString,
  }),
);

const paginatedMedicalRecordSummarySchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    const items = Array.isArray(obj.items)
      ? obj.items
      : Array.isArray(obj.content)
      ? obj.content
      : undefined;
    const rawPage =
      obj.page ??
      (typeof obj.number === 'number' ? obj.number + 1 : undefined) ??
      1;
    return {
      ...obj,
      ...(items !== undefined ? { items } : {}),
      page: rawPage,
      limit: obj.limit ?? obj.size ?? obj.page_size ?? 10,
      total_records:
        obj.total_records ??
        obj.total_items ??
        obj.totalElements ??
        obj.total_elements ??
        (Array.isArray(items) ? items.length : 0),
      total_pages: obj.total_pages ?? obj.totalPages,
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

function isSummaryFallbackEligibleError(error: unknown): boolean {
  if (error instanceof ApiError) {
    const httpStatus = error.status ?? error.normalized?.httpStatus;
    return (
      httpStatus === 500 ||
      httpStatus === 404 ||
      error.code === '1012' ||
      error.code === '1004' ||
      error.normalized?.code === '1012' ||
      error.normalized?.code === '1004'
    );
  }
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  return status === 500 || status === 404;
}

/**
 * `medrec06`: Fetch summary card metadata for a medical record.
 * Falls back to `GET /api/v1/medical-records/{id}` (+ patient detail) when `/summary` returns 500/404.
 */
export async function getDoctorMedicalRecordSummary(
  medicalRecordId: string,
): Promise<MedicalRecordSummary> {
  if (isMockEnabled('doctor')) {
    return medicalRecordSummarySchema.parse(
      getDoctorMedicalRecordSummaryMock(medicalRecordId),
    );
  }

  try {
    const response = await apiClient.get<
      SlideApiEnvelope<MedicalRecordSummary>
    >(`/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}/summary`);

    return medicalRecordSummarySchema.parse(response.data.data);
  } catch (error) {
    if (!isSummaryFallbackEligibleError(error)) {
      throw error;
    }

    const detailResp = await apiClient.get<
      SlideApiEnvelope<Record<string, unknown>>
    >(`/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}`);
    const detail = (detailResp.data?.data ?? {}) as Record<string, unknown>;
    const rawPatientId = detail.patient_id;
    let patientName =
      typeof detail.patient_name === 'string'
        ? detail.patient_name
        : typeof detail.full_name === 'string'
        ? detail.full_name
        : null;

    if (!patientName && rawPatientId !== undefined && rawPatientId !== null) {
      try {
        const patResp = await apiClient.get<
          SlideApiEnvelope<Record<string, unknown>>
        >(
          `/api/v1/doctor/patients/${encodeURIComponent(String(rawPatientId))}`,
        );
        const patData = patResp.data?.data;
        if (patData && typeof patData.full_name === 'string') {
          patientName = patData.full_name;
        }
      } catch {
        // Keep patient_name null if patient detail lookup fails.
      }
    }

    return medicalRecordSummarySchema.parse({
      ...detail,
      id: detail.id ?? detail.record_id ?? medicalRecordId,
      patient_name: patientName,
    });
  }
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
