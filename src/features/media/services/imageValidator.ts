import {
  MEDIA_UPLOAD_CONSTRAINTS,
  type AllowedMediaMimeType,
} from '../../../contracts/media.contract';

export interface MediaFileInput {
  localId?: string;
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes?: number;
}

export interface PickerAssetLike {
  uri?: string;
  fileName?: string;
  type?: string;
  fileSize?: number;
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

const MIME_ALIAS_MAP: Readonly<Record<string, string>> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/heif': 'image/heic',
  'image/heic-sequence': 'image/heic',
  'image/heif-sequence': 'image/heic',
};

const EXTENSION_TO_MIME: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heic',
  gif: 'image/gif',
  pdf: 'application/pdf',
};

const MIME_TO_CANONICAL_EXT: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
};

function extractLowerExtension(pathOrName?: string | null): string {
  if (!pathOrName) {
    return '';
  }
  const clean = pathOrName.trim().split(/[?#]/)[0].replace(/\\/g, '/');
  const baseName = clean.split('/').pop() ?? '';
  const dotIdx = baseName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx >= baseName.length - 1) {
    return '';
  }
  return baseName
    .slice(dotIdx + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Ensures bare POSIX local file paths on iOS (e.g. `/var/mobile/...`) carry
 * the `file://` scheme required by React Native `RCTFileRequestHandler`.
 */
export function normalizeLocalMediaUri(uri: string): string {
  const trimmed = uri.trim();
  if (!trimmed) {
    return '';
  }
  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }
  return trimmed;
}

/**
 * Canonicalizes platform-specific MIME variants (notably iOS
 * `react-native-image-picker` returning `image/jpg` and `image/heif`),
 * falling back to filename/URI extension when MIME is absent or generic.
 */
export function normalizeMediaMimeType(
  mimeType?: string | null,
  fileNameOrUri?: string | null,
): string {
  const raw = (mimeType ?? '').split(';')[0].trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream') {
    return MIME_ALIAS_MAP[raw] ?? raw;
  }
  const ext = extractLowerExtension(fileNameOrUri);
  if (ext && EXTENSION_TO_MIME[ext]) {
    return EXTENSION_TO_MIME[ext];
  }
  return raw;
}

export function isAllowedMediaMimeType(
  mimeType: string,
): mimeType is AllowedMediaMimeType {
  return ALLOWED_MIME_SET.has(normalizeMediaMimeType(mimeType));
}

/**
 * Maps an asset from `react-native-image-picker` into a normalized
 * `MediaFileInput` safe for both iOS (`image/jpg`, optional `fileSize`) and Android.
 */
export function mapImagePickerAssetToMediaFile(
  asset: PickerAssetLike,
  fallbackPrefix = 'photo',
  index = 0,
): MediaFileInput {
  const uri = normalizeLocalMediaUri(asset.uri ?? '');
  const cleanUriPath = uri.split(/[?#]/)[0];
  const uriFileName = cleanUriPath.split('/').pop();
  const fileName =
    asset.fileName?.trim() ||
    (uriFileName && uriFileName.includes('.') ? uriFileName : '') ||
    `${fallbackPrefix}-${Date.now()}-${index + 1}.jpg`;
  const normalizedMime =
    normalizeMediaMimeType(asset.type, asset.fileName ?? uri) || 'image/jpeg';

  return {
    uri,
    fileName,
    mimeType: normalizedMime,
    sizeBytes: typeof asset.fileSize === 'number' ? asset.fileSize : undefined,
  };
}

/**
 * Keeps uploaded filename extension and MIME type in lockstep with the actual
 * file format emitted by client-side compression (e.g. iOS compressor
 * transcoding a `.png`/`.heic` source into a `.jpg` output), preventing Backend
 * magic-byte vs extension/MIME rejections.
 */
export function syncCompressedMediaMetadata(
  original: { uri: string; fileName: string; mimeType: string },
  compressedUri: string,
): { uri: string; fileName: string; mimeType: string } {
  const resolvedUri = normalizeLocalMediaUri(compressedUri || original.uri);
  const originalMime =
    normalizeMediaMimeType(
      original.mimeType,
      original.fileName || original.uri,
    ) || 'image/jpeg';

  const outputExt = extractLowerExtension(resolvedUri);
  const outputMime = outputExt ? EXTENSION_TO_MIME[outputExt] : undefined;

  if (!outputMime || !ALLOWED_MIME_SET.has(outputMime)) {
    return {
      uri: resolvedUri,
      fileName: original.fileName,
      mimeType: originalMime,
    };
  }

  if (outputMime === originalMime) {
    return {
      uri: resolvedUri,
      fileName: original.fileName,
      mimeType: outputMime,
    };
  }

  const targetExt = MIME_TO_CANONICAL_EXT[outputMime] ?? outputExt;
  const trimmedName = original.fileName.trim() || `photo.${targetExt}`;
  const dotIdx = trimmedName.lastIndexOf('.');
  const nextFileName =
    dotIdx > 0
      ? `${trimmedName.slice(0, dotIdx)}.${targetExt}`
      : `${trimmedName}.${targetExt}`;

  return {
    uri: resolvedUri,
    fileName: nextFileName,
    mimeType: outputMime,
  };
}

/**
 * Validates a single media file against Slide APIs (SLIDE 8) constraints:
 * - Allowed image MIME types -> code `1003` on violation
 * - File size <= 10MB -> code `1006` on violation
 */
export function validateMediaFile(
  file: MediaFileInput,
): MediaFileValidationResult {
  const normalizedMime = normalizeMediaMimeType(
    file.mimeType,
    file.fileName || file.uri,
  );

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

  if (
    file.sizeBytes !== undefined &&
    (!Number.isFinite(file.sizeBytes) || file.sizeBytes <= 0)
  ) {
    return {
      valid: false,
      error: {
        code: '1003',
        fileName: file.fileName,
        message: `Tệp "${file.fileName}" không có dữ liệu hợp lệ.`,
      },
    };
  }

  if (
    file.sizeBytes !== undefined &&
    file.sizeBytes > MEDIA_UPLOAD_CONSTRAINTS.MAX_FILE_SIZE_BYTES
  ) {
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
