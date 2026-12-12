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

export interface MediaAttachment {
  id: string;
  file_url: string;
  media_type?: string;
  category?: string;
  description?: string | null;
  size_bytes?: number;
  mime_type?: string;
  created_at?: string;
}

export interface MediaUploadParams {
  medical_record_id?: string;
  question_id?: string;
  media_type?: string;
  category?: string;
  description?: string;
}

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
  retryCount?: number;
}
