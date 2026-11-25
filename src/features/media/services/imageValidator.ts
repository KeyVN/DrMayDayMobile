import {
  MEDIA_UPLOAD_CONSTRAINTS,
  type AllowedMediaMimeType,
} from '../../../contracts/media.contract';

export interface MediaFileInput {
  localId?: string;
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export type MediaValidationErrorCode = '1003' | '1006' | '1008';

export interface MediaValidationError {
  code: MediaValidationErrorCode;
  message: string;
  fileName?: string;
}

export type MediaFileValidationResult =
  | { valid: true }
  | { valid: false; error: MediaValidationError };

export interface MediaBatchValidationResult {
  accepted: MediaFileInput[];
  rejected: Array<{ file: MediaFileInput; error: MediaValidationError }>;
  limitError?: MediaValidationError;
}

const ALLOWED_MIME_SET = new Set<string>(
  MEDIA_UPLOAD_CONSTRAINTS.ALLOWED_MIME_TYPES,
);

export function isAllowedMediaMimeType(
  mimeType: string,
): mimeType is AllowedMediaMimeType {
  return ALLOWED_MIME_SET.has(mimeType.trim().toLowerCase());
}

/**
 * Validates a single media file against Slide APIs (SLIDE 8) constraints:
 * - Allowed image MIME types -> code `1003` on violation
 * - File size <= 10MB -> code `1006` on violation
 */
export function validateMediaFile(
  file: MediaFileInput,
): MediaFileValidationResult {
  const normalizedMime = file.mimeType.trim().toLowerCase();

  if (!file.uri || !isAllowedMediaMimeType(normalizedMime)) {
    return {
      valid: false,
      error: {
        code: '1003',
        fileName: file.fileName,
        message: `Định dạng tệp "${file.fileName}" không hợp lệ. Chỉ chấp nhận ảnh JPEG, PNG, WEBP hoặc HEIC.`,
      },
    };
  }

  if (!Number.isFinite(file.sizeBytes) || file.sizeBytes <= 0) {
    return {
      valid: false,
      error: {
        code: '1003',
        fileName: file.fileName,
        message: `Tệp "${file.fileName}" không có dữ liệu hợp lệ.`,
      },
    };
  }

  if (file.sizeBytes > MEDIA_UPLOAD_CONSTRAINTS.MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: {
        code: '1006',
        fileName: file.fileName,
        message: `Tệp "${file.fileName}" vượt quá giới hạn dung lượng 10MB.`,
      },
    };
  }

  return { valid: true };
}

/**
 * Validates a batch of incoming media files against format (`1003`),
 * size (`1006`), and total queue capacity (`1008`, max 10 images).
 */
export function validateMediaBatch(
  files: readonly MediaFileInput[],
  existingCount = 0,
  maxFiles: number = MEDIA_UPLOAD_CONSTRAINTS.MAX_FILES,
): MediaBatchValidationResult {
  const effectiveMax = Math.min(maxFiles, MEDIA_UPLOAD_CONSTRAINTS.MAX_FILES);
  const remainingSlots = Math.max(0, effectiveMax - existingCount);

  const accepted: MediaFileInput[] = [];
  const rejected: Array<{ file: MediaFileInput; error: MediaValidationError }> =
    [];
  let limitError: MediaValidationError | undefined;

  for (const file of files) {
    const fileResult = validateMediaFile(file);
    if (!fileResult.valid) {
      rejected.push({ file, error: fileResult.error });
      continue;
    }

    if (accepted.length >= remainingSlots) {
      const error: MediaValidationError = {
        code: '1008',
        fileName: file.fileName,
        message: `Chỉ được đính kèm tối đa ${effectiveMax} ảnh.`,
      };
      limitError = limitError ?? error;
      rejected.push({ file, error });
      continue;
    }

    accepted.push(file);
  }

  return { accepted, rejected, limitError };
}
