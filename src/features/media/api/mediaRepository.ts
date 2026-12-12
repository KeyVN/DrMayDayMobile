import type { AxiosProgressEvent } from 'axios';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import {
  MEDIA_UPLOAD_CONSTRAINTS,
  type MediaAttachment,
  type MediaUploadParams,
} from '../../../contracts/media.contract';
import { apiClient } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import {
  normalizeLocalMediaUri,
  normalizeMediaMimeType,
} from '../services/imageValidator';
import {
  deleteMediaAttachmentMock,
  getMediaAttachmentMock,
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
  id?: string;
  attachment_id?: string;
  file_url: string;
  media_type?: string;
  category?: string;
  description?: string | null;
  size_bytes?: number;
  mime_type?: string;
  created_at?: string;
}

function normalizeMediaAttachment(raw: RawMediaAttachment): MediaAttachment {
  const id = raw.id ?? raw.attachment_id;
  if (!id || !raw.file_url) {
    throw new Error(
      'Phản hồi tải ảnh lên không hợp lệ (thiếu id hoặc file_url).',
    );
  }

  return {
    id: String(id),
    file_url: raw.file_url,
    ...(raw.media_type !== undefined ? { media_type: raw.media_type } : {}),
    ...(raw.category !== undefined ? { category: raw.category } : {}),
    ...(raw.description !== undefined ? { description: raw.description } : {}),
    ...(raw.size_bytes !== undefined ? { size_bytes: raw.size_bytes } : {}),
    ...(raw.mime_type !== undefined ? { mime_type: raw.mime_type } : {}),
    ...(raw.created_at !== undefined ? { created_at: raw.created_at } : {}),
  };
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

  const params = input.params;
  if (params?.medical_record_id) {
    formData.append('medical_record_id', params.medical_record_id);
  }
  if (params?.question_id) {
    formData.append('question_id', params.question_id);
  }
  if (params?.media_type) {
    formData.append('media_type', params.media_type);
  }
  if (params?.category) {
    formData.append('category', params.category);
  }
  if (params?.description) {
    formData.append('description', params.description);
  }

  return formData;
}

function calculateUploadPercent(event: AxiosProgressEvent): number {
  if (!event.total || event.total <= 0) {
    return 0;
  }
  const percent = Math.round((event.loaded / event.total) * 100);
  return Math.max(0, Math.min(100, percent));
}

export const mediaRepository = {
  /**
   * SLIDE 8 (`img01`): Upload single image via multipart/form-data.
   */
  async uploadMedia(input: UploadMediaInput): Promise<MediaAttachment> {
    if (isMockEnabled('media')) {
      return uploadMediaMock(input);
    }

    const formData = buildUploadFormData(input);
    const response = await apiClient.post<SlideApiEnvelope<RawMediaAttachment>>(
      '/api/v1/image-attachments/upload',
      formData,
      {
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
   * SLIDE 8 (`img03`): Get Media Attachment metadata by id.
   */
  async getMediaAttachment(attachmentId: string): Promise<MediaAttachment> {
    if (isMockEnabled('media')) {
      return getMediaAttachmentMock(attachmentId);
    }

    const response = await apiClient.get<SlideApiEnvelope<RawMediaAttachment>>(
      `/api/v1/image-attachments/${encodeURIComponent(attachmentId)}`,
    );

    const payload =
      response.data?.data ?? (response.data as unknown as RawMediaAttachment);
    return normalizeMediaAttachment(payload);
  },

  /**
   * SLIDE 8 (`img05`): Delete Media Attachment by id.
   */
  async deleteMediaAttachment(attachmentId: string): Promise<void> {
    if (isMockEnabled('media')) {
      return deleteMediaAttachmentMock(attachmentId);
    }

    await apiClient.delete<SlideApiEnvelope<null>>(
      `/api/v1/image-attachments/${encodeURIComponent(attachmentId)}`,
    );
  },
};
