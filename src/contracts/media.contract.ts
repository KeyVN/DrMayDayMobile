/**
 * Two-step Media Attachment upload contracts (SLIDE 8 & ADR-0006).
 */

export const MEDIA_UPLOAD_CONSTRAINTS = {
  MAX_FILES: 10,
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10MB
  MAX_CONCURRENCY: 3,
  UPLOAD_TIMEOUT_MS: 60_000,
  ALLOWED_MIME_TYPES: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
  ] as const,
} as const;

export type AllowedMediaMimeType =
  (typeof MEDIA_UPLOAD_CONSTRAINTS.ALLOWED_MIME_TYPES)[number];

export type MediaUploadStatus = 'pending' | 'uploading' | 'uploaded' | 'failed';

export interface AttachmentResponse {
  attachment_id: number | string;
  record_id?: number | string | null;
  original_file_name?: string | null;
  file_url: string;
  file_format?: string | null;
  media_type?: string | null;
  file_size_bytes?: number | null;
  purpose_category?: string | null;
  file_description?: string | null;
  created_at?: string | null;
}

export interface MediaAttachment {
  id: string;
  attachment_id?: string;
  record_id?: string | null;
  original_file_name?: string | null;
  file_url: string;
  file_format?: string | null;
  media_type?: string;
  file_size_bytes?: number;
  purpose_category?: string;
  file_description?: string | null;
  category?: string;
  description?: string | null;
  size_bytes?: number;
  mime_type?: string;
  created_at?: string;
}

export interface MediaUploadParams {
  record_id?: string;
  purpose_category?: string;
  file_description?: string;
  medical_record_id?: string;
  question_id?: string;
  media_type?: string;
  category?: string;
  description?: string;
}

export type UploadMediaPayload = MediaUploadParams;

export interface MediaQueueItem {
  localId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: MediaUploadStatus;
  progress: number;
  attachment?: MediaAttachment;
  errorMessage?: string;
  errorCode?: string;
  retryable?: boolean;
  retryCount?: number;
}
