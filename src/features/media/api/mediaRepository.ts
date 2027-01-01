import type { AxiosProgressEvent } from 'axios';
import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import {
  MEDIA_UPLOAD_CONSTRAINTS,
  type MediaAttachment,
  type MediaUploadParams,
} from '../../../contracts/media.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { zodOptionalStringNumber } from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import {
  normalizeLocalMediaUri,
  normalizeMediaMimeType,
} from '../services/imageValidator';
import {
  deleteMediaAttachmentMock,
  getMediaAttachmentMock,
  listAttachmentsMock,
  uploadMediaMock,
} from './mediaMock';

export interface UploadMediaInput {
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  params?: MediaUploadParams;
  onProgress?: (progressPercent: number) => void;
}

interface RawMediaAttachment {
  id?: string | number;
  attachment_id?: string | number;
  record_id?: string | number | null;
  original_file_name?: string | null;
  file_url: string;
  file_format?: string | null;
  media_type?: string | null;
  file_size_bytes?: number | null;
  purpose_category?: string | null;
  file_description?: string | null;
  category?: string;
  description?: string | null;
  size_bytes?: number;
  mime_type?: string;
  created_at?: string | null;
}

const rawMediaAttachmentSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  attachment_id: z.union([z.string(), z.number()]).optional(),
  record_id: z.union([z.string(), z.number()]).nullable().optional(),
  original_file_name: z.string().nullable().optional(),
  file_url: z.string().min(1),
  file_format: z.string().nullable().optional(),
  media_type: z.string().nullable().optional(),
  file_size_bytes: zodOptionalStringNumber.nullable().optional(),
  purpose_category: z.string().nullable().optional(),
  file_description: z.string().nullable().optional(),
  category: z.string().optional(),
  description: z.string().nullable().optional(),
  size_bytes: zodOptionalStringNumber.optional(),
  mime_type: z.string().optional(),
  created_at: z.string().nullable().optional(),
});

function normalizeMediaAttachment(input: unknown): MediaAttachment {
  const parsed = rawMediaAttachmentSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(
      'Phản hồi tải ảnh lên không hợp lệ (thiếu id hoặc file_url).',
    );
  }
  const raw = parsed.data;
  const id = raw.attachment_id ?? raw.id;
  if (id === undefined || id === null || id === '' || !raw.file_url) {
    throw new Error(
      'Phản hồi tải ảnh lên không hợp lệ (thiếu id hoặc file_url).',
    );
  }

  const normalizedId = String(id);
  const category = raw.purpose_category ?? raw.category ?? undefined;
  const description =
    raw.file_description !== undefined ? raw.file_description : raw.description;
  const sizeBytes =
    raw.file_size_bytes !== undefined && raw.file_size_bytes !== null
      ? Number(raw.file_size_bytes)
      : raw.size_bytes;

  return {
    id: normalizedId,
    attachment_id: normalizedId,
    ...(raw.record_id !== undefined
      ? {
          record_id: raw.record_id === null ? null : String(raw.record_id),
        }
      : {}),
    ...(raw.original_file_name !== undefined
      ? { original_file_name: raw.original_file_name }
      : {}),
    file_url: raw.file_url,
    ...(raw.file_format !== undefined ? { file_format: raw.file_format } : {}),
    ...(raw.media_type !== undefined && raw.media_type !== null
      ? { media_type: raw.media_type }
      : {}),
    ...(category !== undefined ? { purpose_category: category, category } : {}),
    ...(description !== undefined
      ? { file_description: description, description }
      : {}),
    ...(sizeBytes !== undefined
      ? { file_size_bytes: sizeBytes, size_bytes: sizeBytes }
      : {}),
    ...(raw.mime_type !== undefined ? { mime_type: raw.mime_type } : {}),
    ...(raw.created_at !== undefined && raw.created_at !== null
      ? { created_at: raw.created_at }
      : {}),
  };
}

function buildUploadQueryParams(
  params?: MediaUploadParams,
): Record<string, string> | undefined {
  if (!params) {
    return undefined;
  }
  const query: Record<string, string> = {};
  const recordId = params.record_id ?? params.medical_record_id;
  const purposeCategory = params.purpose_category ?? params.category;
  const fileDescription = params.file_description ?? params.description;

  if (recordId) {
    query.record_id = recordId;
  }
  if (purposeCategory) {
    query.purpose_category = purposeCategory;
  }
  if (fileDescription) {
    query.file_description = fileDescription;
  }

  return Object.keys(query).length > 0 ? query : undefined;
}

function buildUploadFormData(input: UploadMediaInput): FormData {
  const formData = new FormData();
  const normalizedUri = normalizeLocalMediaUri(input.uri);
  const normalizedMime =
    normalizeMediaMimeType(input.mimeType, input.fileName || normalizedUri) ||
    'image/jpeg';
  formData.append('file', {
    uri: normalizedUri,
    name: input.fileName,
    type: normalizedMime,
  } as unknown as Blob);

  return formData;
}

function calculateUploadPercent(event: AxiosProgressEvent): number {
  if (!event.total || event.total <= 0) {
    return 0;
  }
  const percent = Math.round((event.loaded / event.total) * 100);
  return Math.max(0, Math.min(100, percent));
}

const ACTIVE_RECORD_STATUSES = new Set([
  'draft',
  'pending',
  'in_progress',
  'active',
  'open',
  'ongoing',
  'waiting',
  'submitted',
  'new',
]);

function getCurrentPatientId(): string | undefined {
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
  const candidate =
    user.patient_id ?? user.person_id ?? user.personId ?? user.id;
  if (candidate === undefined || candidate === null) {
    return undefined;
  }
  const trimmed = String(candidate).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Resolves the current patient's active `record_id` on live runtime by checking
 * `GET /api/v1/medical-records?page=1&size=10` (covers both CAP and MAN records)
 * and falling back to `GET /api/v1/uas7/eligibility`.
 */
export async function resolveActiveRecordIdFromServer(): Promise<
  string | undefined
> {
  if (isMockEnabled('media')) {
    return undefined;
  }
  const session = getSessionState();
  const isOwnPatientQuery = session.role === 'PATIENT';
  const patientId = getCurrentPatientId();
  try {
    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      '/api/v1/medical-records',
      { params: { page: 1, size: 10 } },
    );
    const rawData = response.data?.data;
    const rawList = Array.isArray(rawData)
      ? rawData
      : rawData &&
        typeof rawData === 'object' &&
        Array.isArray((rawData as Record<string, unknown>).content)
      ? ((rawData as Record<string, unknown>).content as unknown[])
      : rawData &&
        typeof rawData === 'object' &&
        Array.isArray((rawData as Record<string, unknown>).items)
      ? ((rawData as Record<string, unknown>).items as unknown[])
      : [];

    for (const item of rawList) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const obj = item as Record<string, unknown>;
      const recordPatientId =
        obj.patient_id !== undefined && obj.patient_id !== null
          ? String(obj.patient_id).trim()
          : '';
      if (
        !isOwnPatientQuery &&
        patientId &&
        recordPatientId &&
        recordPatientId !== patientId
      ) {
        continue;
      }
      const rawStatus =
        typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : '';
      if (rawStatus && !ACTIVE_RECORD_STATUSES.has(rawStatus)) {
        continue;
      }
      const rawId = obj.record_id ?? obj.medical_record_id ?? obj.id;
      if (rawId !== undefined && rawId !== null && String(rawId).trim()) {
        return String(rawId).trim();
      }
    }
  } catch {
    // Fall through to UAS7 eligibility endpoint
  }

  try {
    const eligibilityRes = await apiClient.get<
      SlideApiEnvelope<{ active_record_id?: string | number | null }>
    >('/api/v1/uas7-scores/eligibility');
    const resolved = eligibilityRes.data?.data?.active_record_id;
    if (resolved !== undefined && resolved !== null) {
      const trimmed = String(resolved).trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  } catch {
    // No active record available
  }

  return undefined;
}

export const mediaRepository = {
  /**
   * POST /api/v1/attachments: Upload single file via multipart/form-data
   * with optional query params (`record_id`, `purpose_category`, `file_description`).
   * Automatically resolves active `record_id` from server when omitted on live runtime.
   */
  async uploadMedia(input: UploadMediaInput): Promise<MediaAttachment> {
    if (isMockEnabled('media')) {
      return uploadMediaMock(input);
    }

    const formData = buildUploadFormData(input);
    let effectiveParams = input.params;
    const hasRecordId = Boolean(
      effectiveParams?.record_id?.trim() ||
        effectiveParams?.medical_record_id?.trim(),
    );
    if (!hasRecordId) {
      const resolvedRecordId = await resolveActiveRecordIdFromServer();
      if (resolvedRecordId) {
        effectiveParams = {
          ...effectiveParams,
          record_id: resolvedRecordId,
        };
      }
    }

    const queryParams = buildUploadQueryParams(effectiveParams);
    const response = await apiClient.post<SlideApiEnvelope<RawMediaAttachment>>(
      '/api/v1/attachments',
      formData,
      {
        params: queryParams,
        timeout: MEDIA_UPLOAD_CONSTRAINTS.UPLOAD_TIMEOUT_MS,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: event => {
          input.onProgress?.(calculateUploadPercent(event));
        },
      },
    );

    const payload =
      response.data?.data ?? (response.data as unknown as RawMediaAttachment);
    input.onProgress?.(100);
    return normalizeMediaAttachment(payload);
  },

  /**
   * GET /api/v1/attachments?record_id=: List attachments.
   */
  async listAttachments(recordId?: string): Promise<MediaAttachment[]> {
    if (isMockEnabled('media')) {
      return listAttachmentsMock(recordId);
    }

    const response = await apiClient.get<
      SlideApiEnvelope<RawMediaAttachment[]>
    >('/api/v1/attachments', {
      params: recordId ? { record_id: recordId } : undefined,
    });

    const payload = response.data?.data ?? response.data;
    const list = Array.isArray(payload) ? payload : [];
    return list.map(item => normalizeMediaAttachment(item));
  },

  /**
   * GET /api/v1/attachments/{attachment_id}: Get Attachment metadata by id.
   * When `recordId` is provided, prefers `GET /api/v1/attachments?record_id=`
   * because the team backend returns HTTP 405 on single-item `GET /attachments/{id}`.
   */
  async getMediaAttachment(
    attachmentId: string,
    options?: { recordId?: string },
  ): Promise<MediaAttachment> {
    if (isMockEnabled('media')) {
      return getMediaAttachmentMock(attachmentId);
    }

    if (options?.recordId) {
      const attachments = await mediaRepository.listAttachments(
        options.recordId,
      );
      const matched = attachments.find(
        item =>
          item.id === String(attachmentId) ||
          item.attachment_id === String(attachmentId),
      );
      if (matched) {
        return matched;
      }
      throw new ApiError('Không tìm thấy tệp đính kèm trong hồ sơ.', {
        code: '1004',
        status: 404,
      });
    }

    try {
      const response = await apiClient.get<
        SlideApiEnvelope<RawMediaAttachment>
      >(`/api/v1/attachments/${encodeURIComponent(attachmentId)}`);

      const payload =
        response.data?.data ?? (response.data as unknown as RawMediaAttachment);
      return normalizeMediaAttachment(payload);
    } catch (error) {
      const status =
        error instanceof ApiError
          ? error.status ?? error.normalized?.httpStatus
          : (error as { response?: { status?: number } })?.response?.status;
      if (status === 405) {
        throw new ApiError(
          'Máy chủ không hỗ trợ GET /api/v1/attachments/{id} (HTTP 405); vui lòng dùng listAttachments(recordId).',
          {
            code: '1001',
            status: 405,
            raw: error,
          },
        );
      }
      throw error;
    }
  },

  /**
   * DELETE /api/v1/attachments/{attachment_id}: Delete Attachment by id.
   */
  async deleteMediaAttachment(attachmentId: string): Promise<void> {
    if (isMockEnabled('media')) {
      return deleteMediaAttachmentMock(attachmentId);
    }

    await apiClient.delete<SlideApiEnvelope<null>>(
      `/api/v1/attachments/${encodeURIComponent(attachmentId)}`,
    );
  },

  /**
   * Alias aligned with OpenAPI naming.
   */
  async deleteAttachment(attachmentId: string): Promise<void> {
    return mediaRepository.deleteMediaAttachment(attachmentId);
  },
};
