import { z } from 'zod';
import type {
  PaginatedResponse,
  SlideApiEnvelope,
} from '../../../contracts/api.contract';
import type { LesionPhoto } from '../../../contracts/lesion.contract';
import {
  MEDICAL_RECORD_STATUSES,
  type MedicalRecordClosePayload,
  type MedicalRecordDetail,
  type MedicalRecordListParams,
  type MedicalRecordSummary,
  type MedicalRecordUpsertAnswersPayload,
} from '../../../contracts/medicalRecord.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { zodStringNumber } from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { useSessionStore } from '../../../core/session/sessionStore';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  mediaAttachmentSchema,
  templateRepository,
  templateSchema,
} from '../../dynamic-form/api/templateRepository';
import {
  listLesionEpisodes,
  listLesionLocationsByEpisode,
  listLesionPhotosByLocation,
} from '../../lesion/api/lesionRepository';
import {
  closeDoctorCaseMock,
  getDoctorCaseDetailMock,
  listPatientMedicalRecordHistoryMock,
  upsertDoctorCaseAnswersMock,
} from './doctorCaseDetailMock';

export const DOCTOR_CASE_QUERY_KEYS = {
  all: ['doctor-case'] as const,
  detail: (medicalRecordId: string) =>
    ['doctor-case', 'detail', medicalRecordId] as const,
  history: (patientId: string, page = 1, limit = 10) =>
    ['doctor-case', 'history', patientId, page, limit] as const,
  lesionPhotos: (medicalRecordId: string) =>
    ['doctor-case', 'lesion-photos', medicalRecordId] as const,
};

const idSchema = z.union([z.string(), z.number()]).transform(String);

const optionalNullableString = z
  .string()
  .nullable()
  .optional()
  .transform(value => (value === undefined ? null : value));

const medicalRecordSummarySchema: z.ZodType<MedicalRecordSummary> =
  z.preprocess(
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
      id: idSchema,
      patient_id: idSchema,
      patient_name: optionalNullableString,
      template_id: z
        .union([z.string(), z.number(), z.null()])
        .optional()
        .transform(v => (v == null ? '' : String(v))),
      template_name: optionalNullableString,
      assigned_doctor_id: idSchema.nullable().optional(),
      assigned_doctor_name: optionalNullableString,
      status: z.enum(MEDICAL_RECORD_STATUSES),
      instructions: optionalNullableString,
      created_at: z.string().default(''),
      updated_at: optionalNullableString,
      completed_at: optionalNullableString,
    }),
  );

const medicalRecordAnswerSchema = z.object({
  id: idSchema.optional(),
  question_id: idSchema,
  question_option_id: idSchema.nullable().optional(),
  answer_text: z.string().nullable().optional(),
  answer_value: z.string().nullable().optional(),
  attachments: z
    .array(mediaAttachmentSchema)
    .nullable()
    .optional()
    .transform(v => v ?? undefined),
  updated_at: z.string().optional(),
});

const medicalRecordDetailSchema: z.ZodType<MedicalRecordDetail> =
  medicalRecordSummarySchema.and(
    z.object({
      template: templateSchema.optional(),
      answers: z.array(medicalRecordAnswerSchema).default([]),
    }),
  );

const paginatedHistorySchema = z.preprocess(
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

function shouldUseDoctorCaseMock(): boolean {
  return isMockEnabled('doctor') || isMockEnabled('medicalRecord');
}

function assertOnlineForCaseWrite(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể lưu thay đổi hoặc chốt/hủy bệnh án khi mất kết nối mạng.',
      {
        code: 'NETWORK_ERROR',
      },
    );
  }
}

/**
 * `medrec05` / `medrec08`: Fetch Medical Record detail for Doctor review & completion.
 * Ensures `template` is hydrated from `templateRepository` when omitted by the payload.
 */
export async function getDoctorCaseDetail(
  medicalRecordId: string,
): Promise<MedicalRecordDetail> {
  let rawDetail: unknown;
  if (shouldUseDoctorCaseMock()) {
    rawDetail = getDoctorCaseDetailMock(medicalRecordId);
  } else {
    const response = await apiClient.get<SlideApiEnvelope<MedicalRecordDetail>>(
      `/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}`,
    );
    rawDetail = response.data.data;
  }

  const parsed = medicalRecordDetailSchema.parse(rawDetail);
  if (!parsed.template && parsed.template_id) {
    const template = await templateRepository.getTemplateById(
      parsed.template_id,
    );
    return {
      ...parsed,
      template,
    };
  }
  return parsed;
}

/**
 * `medrec13`: Fetch patient's medical record history for Doctor context.
 */
export async function getPatientMedicalRecordHistory(
  params: MedicalRecordListParams,
): Promise<PaginatedResponse<MedicalRecordSummary>> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.floor(params.limit ?? 10));

  let rawPage: unknown;
  if (shouldUseDoctorCaseMock()) {
    rawPage = listPatientMedicalRecordHistoryMock({
      ...params,
      page,
      limit,
    });
  } else {
    const response = await apiClient.get<
      SlideApiEnvelope<PaginatedResponse<MedicalRecordSummary>>
    >('/api/v1/medical-records', {
      params: {
        ...params,
        page,
        size: limit,
      },
    });
    rawPage = response.data.data;
  }

  const parsed = paginatedHistorySchema.parse(rawPage);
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
 * Read-only lesion photo aggregation for a Medical Record (EPIC-08 integration).
 */
export async function getCaseLesionPhotos(
  medicalRecordId: string,
): Promise<LesionPhoto[]> {
  const episodesPage = await listLesionEpisodes({
    medical_record_id: medicalRecordId,
    page: 1,
    limit: 50,
  });

  if (episodesPage.items.length === 0) {
    return [];
  }

  const locationsPerEpisode = await Promise.all(
    episodesPage.items.map(episode => listLesionLocationsByEpisode(episode.id)),
  );
  const allLocations = locationsPerEpisode.flat();
  if (allLocations.length === 0) {
    return [];
  }

  const photosPerLocation = await Promise.all(
    allLocations.map(location => listLesionPhotosByLocation(location.id)),
  );
  return photosPerLocation.flat();
}

/**
 * `medrec10`: Upsert answers for `doctor`/`patdoc` sections on an active Medical Record.
 * Blocked when offline per ADR-0004.
 */
export async function upsertDoctorCaseAnswers(
  medicalRecordId: string,
  payload: MedicalRecordUpsertAnswersPayload,
  currentDoctorId?: string | null,
): Promise<MedicalRecordDetail> {
  assertOnlineForCaseWrite();

  const resolvedDoctorId =
    currentDoctorId !== undefined
      ? currentDoctorId
      : useSessionStore.getState().user?.id ?? null;

  let rawDetail: unknown;
  if (shouldUseDoctorCaseMock()) {
    rawDetail = upsertDoctorCaseAnswersMock(
      medicalRecordId,
      payload,
      resolvedDoctorId,
    );
  } else {
    const response = await apiClient.put<SlideApiEnvelope<MedicalRecordDetail>>(
      `/api/v1/medical_records/${encodeURIComponent(medicalRecordId)}/answers`,
      payload,
    );
    rawDetail = response.data.data;
  }

  const parsed = medicalRecordDetailSchema.parse(rawDetail);
  if (!parsed.template && parsed.template_id) {
    const template = await templateRepository.getTemplateById(
      parsed.template_id,
    );
    return {
      ...parsed,
      template,
    };
  }
  return parsed;
}

/**
 * `medrec11`: Close (`completed`) or cancel (`cancelled`) Medical Record with instructions.
 * Only `assigned_doctor_id` is authorized (returns `1003` otherwise).
 * Blocked when offline per ADR-0004.
 */
export async function closeDoctorCase(
  medicalRecordId: string,
  payload: MedicalRecordClosePayload,
  currentDoctorId?: string | null,
): Promise<MedicalRecordDetail> {
  assertOnlineForCaseWrite();

  const resolvedDoctorId =
    currentDoctorId !== undefined
      ? currentDoctorId
      : useSessionStore.getState().user?.id ?? null;

  let rawDetail: unknown;
  if (shouldUseDoctorCaseMock()) {
    rawDetail = closeDoctorCaseMock(medicalRecordId, payload, resolvedDoctorId);
  } else {
    const response = await apiClient.put<SlideApiEnvelope<MedicalRecordDetail>>(
      `/api/v1/medical-records/${encodeURIComponent(medicalRecordId)}`,
      {
        ...payload,
        status: 'completed',
      },
    );
    rawDetail = response.data.data;
  }

  const parsed = medicalRecordDetailSchema.parse(rawDetail);
  if (!parsed.template && parsed.template_id) {
    const template = await templateRepository.getTemplateById(
      parsed.template_id,
    );
    return {
      ...parsed,
      template,
    };
  }
  return parsed;
}

export function getDoctorCaseErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === '1003' || error.status === 403) {
      return `Không có quyền (mã ${
        error.code ?? '1003'
      }): Chỉ bác sĩ phụ trách hồ sơ mới được phép thực hiện thao tác này.`;
    }
    if (error.code === '1005' || error.status === 409) {
      return `Hồ sơ đã hoàn tất hoặc đã hủy (mã ${
        error.code ?? '1005'
      }), không thể chỉnh sửa.`;
    }
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Không thể xử lý hồ sơ bệnh án. Vui lòng thử lại.';
}
