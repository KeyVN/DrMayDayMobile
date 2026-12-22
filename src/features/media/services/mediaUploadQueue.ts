import {
  MEDIA_UPLOAD_CONSTRAINTS,
  type MediaAttachment,
  type MediaQueueItem,
  type MediaUploadParams,
} from '../../../contracts/media.contract';
import { mediaRepository, type UploadMediaInput } from '../api/mediaRepository';
import { compressImage, type ImageCompressorFn } from './imageCompressor';
import {
  normalizeLocalMediaUri,
  normalizeMediaMimeType,
  syncCompressedMediaMetadata,
  validateMediaBatch,
  type MediaFileInput,
  type MediaValidationError,
} from './imageValidator';

export type MediaQueueListener = (items: MediaQueueItem[]) => void;

export interface MediaUploadQueueOptions {
  maxFiles?: number;
  maxConcurrency?: number;
  uploadParams?: MediaUploadParams;
  compressor?: ImageCompressorFn;
  uploader?: (input: UploadMediaInput) => Promise<MediaAttachment>;
  isOffline?: () => boolean;
  idGenerator?: () => string;
}

export interface EnqueueResult {
  accepted: MediaQueueItem[];
  rejected: Array<{ file: MediaFileInput; error: MediaValidationError }>;
  limitError?: MediaValidationError;
  offlineBlocked: boolean;
  errorMessage?: string;
}

interface InternalQueueRecord {
  item: MediaQueueItem;
  params?: MediaUploadParams;
}

const OFFLINE_UPLOAD_BLOCKED_MESSAGE =
  'Đang ngoại tuyến — Không thể tải ảnh lên. Vui lòng kết nối mạng và thử lại.';

let fallbackIdCounter = 0;

function defaultIdGenerator(): string {
  fallbackIdCounter += 1;
  return `media-local-${Date.now()}-${fallbackIdCounter}`;
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Tải ảnh lên thất bại. Vui lòng thử lại.';
}

const NON_RETRYABLE_UPLOAD_ERROR_CODES = new Set(['1009', '1010']);

function extractErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }
  const err = error as {
    code?: unknown;
    status?: unknown;
    httpStatus?: unknown;
    normalized?: { code?: unknown; rawCode?: unknown; httpStatus?: unknown };
    response?: { status?: unknown; data?: { code?: unknown } };
  };
  const code =
    err.normalized?.code ??
    err.code ??
    err.normalized?.rawCode ??
    err.response?.data?.code;
  if (code !== undefined && code !== null && String(code).trim().length > 0) {
    return String(code).trim();
  }
  const status =
    err.normalized?.httpStatus ??
    err.httpStatus ??
    err.status ??
    err.response?.status;
  if (status === 413) {
    return '1009';
  }
  if (status === 415) {
    return '1010';
  }
  return undefined;
}

function classifyUploadError(error: unknown): {
  code?: string;
  message: string;
  retryable: boolean;
} {
  const code = extractErrorCode(error);
  const message = extractErrorMessage(error);
  if (code && NON_RETRYABLE_UPLOAD_ERROR_CODES.has(code)) {
    const fallbackMessage =
      code === '1009'
        ? 'Kích thước tệp vượt quá giới hạn cho phép.'
        : 'Định dạng tệp tin không được hỗ trợ.';
    return {
      code,
      message:
        message === 'Tải ảnh lên thất bại. Vui lòng thử lại.'
          ? fallbackMessage
          : message,
      retryable: false,
    };
  }
  return {
    ...(code ? { code } : {}),
    message,
    retryable: true,
  };
}

/**
 * Pure TypeScript 2-step media upload queue engine (ADR-0006 & /api/v1/attachments).
 * - Validates format (`1003`), size <= 10MB (`1006` client validator), and max 10 images (`1008`).
 * - Treats server errors `1009` (413 file too large) and `1010` (415 unsupported media type) as non-retryable.
 * - Compresses each image before upload.
 * - Limits simultaneous uploads to at most `maxConcurrency` (default 3).
 * - Supports retrying only retryable failed items without re-uploading completed ones.
 */
export class MediaUploadQueue {
  private readonly maxFiles: number;
  private readonly maxConcurrency: number;
  private defaultParams?: MediaUploadParams;
  private readonly compressor: ImageCompressorFn;
  private readonly uploader: (
    input: UploadMediaInput,
  ) => Promise<MediaAttachment>;
  private readonly isOffline: () => boolean;
  private readonly idGenerator: () => string;

  private readonly records: InternalQueueRecord[] = [];
  private readonly listeners = new Set<MediaQueueListener>();
  private readonly idleResolvers: Array<(items: MediaQueueItem[]) => void> = [];
  private activeCount = 0;

  constructor(options: MediaUploadQueueOptions = {}) {
    this.maxFiles = Math.max(
      1,
      Math.min(
        options.maxFiles ?? MEDIA_UPLOAD_CONSTRAINTS.MAX_FILES,
        MEDIA_UPLOAD_CONSTRAINTS.MAX_FILES,
      ),
    );
    this.maxConcurrency = Math.max(
      1,
      Math.min(
        options.maxConcurrency ?? MEDIA_UPLOAD_CONSTRAINTS.MAX_CONCURRENCY,
        MEDIA_UPLOAD_CONSTRAINTS.MAX_CONCURRENCY,
      ),
    );
    this.defaultParams = options.uploadParams
      ? { ...options.uploadParams }
      : undefined;
    this.compressor = options.compressor ?? compressImage;
    this.uploader =
      options.uploader ?? (input => mediaRepository.uploadMedia(input));
    this.isOffline = options.isOffline ?? (() => false);
    this.idGenerator = options.idGenerator ?? defaultIdGenerator;
  }

  updateDefaultParams(params?: MediaUploadParams): void {
    this.defaultParams = params ? { ...params } : undefined;
    if (!this.defaultParams) {
      return;
    }
    for (const record of this.records) {
      if (record.item.status === 'pending' || record.item.status === 'failed') {
        record.params = { ...record.params, ...this.defaultParams };
      }
    }
  }

  getItems(): MediaQueueItem[] {
    return this.records.map(record => ({ ...record.item }));
  }

  getUploadedAttachments(): MediaAttachment[] {
    return this.records
      .filter(
        record =>
          record.item.status === 'uploaded' &&
          record.item.attachment !== undefined,
      )
      .map(record => record.item.attachment!);
  }

  getRemainingSlots(): number {
    return Math.max(0, this.maxFiles - this.records.length);
  }

  subscribe(listener: MediaQueueListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  enqueue(
    files: readonly MediaFileInput[],
    paramsOverride?: MediaUploadParams,
  ): EnqueueResult {
    if (this.isOffline()) {
      return {
        accepted: [],
        rejected: [],
        offlineBlocked: true,
        errorMessage: OFFLINE_UPLOAD_BLOCKED_MESSAGE,
      };
    }

    const validation = validateMediaBatch(
      files,
      this.records.length,
      this.maxFiles,
    );

    const acceptedItems: MediaQueueItem[] = [];
    const mergedParams =
      this.defaultParams || paramsOverride
        ? { ...this.defaultParams, ...paramsOverride }
        : undefined;

    for (const file of validation.accepted) {
      const normalizedUri = normalizeLocalMediaUri(file.uri);
      const item: MediaQueueItem = {
        localId: file.localId ?? this.idGenerator(),
        uri: normalizedUri,
        fileName: file.fileName,
        mimeType:
          normalizeMediaMimeType(
            file.mimeType,
            file.fileName || normalizedUri,
          ) || 'image/jpeg',
        sizeBytes: file.sizeBytes ?? 0,
        status: 'pending',
        progress: 0,
        retryCount: 0,
      };
      this.records.push({ item, params: mergedParams });
      acceptedItems.push({ ...item });
    }

    if (acceptedItems.length > 0) {
      this.notify();
      this.pump();
    }

    return {
      accepted: acceptedItems,
      rejected: validation.rejected,
      limitError: validation.limitError,
      offlineBlocked: false,
      errorMessage:
        validation.limitError?.message ?? validation.rejected[0]?.error.message,
    };
  }

  retryFailedItem(localId: string): boolean {
    const record = this.records.find(r => r.item.localId === localId);
    if (
      !record ||
      record.item.status !== 'failed' ||
      record.item.retryable === false
    ) {
      return false;
    }

    if (this.isOffline()) {
      record.item = {
        ...record.item,
        errorMessage: OFFLINE_UPLOAD_BLOCKED_MESSAGE,
      };
      this.notify();
      return false;
    }

    record.item = {
      ...record.item,
      status: 'pending',
      progress: 0,
      errorMessage: undefined,
      errorCode: undefined,
      retryable: undefined,
      retryCount: (record.item.retryCount ?? 0) + 1,
    };
    if (this.defaultParams) {
      record.params = { ...record.params, ...this.defaultParams };
    }

    this.notify();
    this.pump();
    return true;
  }

  retryAllFailed(): number {
    if (this.isOffline()) {
      return 0;
    }

    let retried = 0;
    for (const record of this.records) {
      if (record.item.status === 'failed' && record.item.retryable !== false) {
        if (this.defaultParams) {
          record.params = { ...record.params, ...this.defaultParams };
        }
        record.item = {
          ...record.item,
          status: 'pending',
          progress: 0,
          errorMessage: undefined,
          errorCode: undefined,
          retryable: undefined,
          retryCount: (record.item.retryCount ?? 0) + 1,
        };
        retried += 1;
      }
    }

    if (retried > 0) {
      this.notify();
      this.pump();
    }

    return retried;
  }

  removeItem(localId: string): boolean {
    const index = this.records.findIndex(r => r.item.localId === localId);
    if (index === -1) {
      return false;
    }
    this.records.splice(index, 1);
    this.notify();
    this.checkIdle();
    return true;
  }

  clear(): void {
    if (this.records.length === 0) {
      return;
    }
    this.records.length = 0;
    this.notify();
    this.checkIdle();
  }

  waitForIdle(): Promise<MediaQueueItem[]> {
    const hasPending = this.records.some(r => r.item.status === 'pending');
    if (this.activeCount === 0 && !hasPending) {
      return Promise.resolve(this.getItems());
    }

    return new Promise(resolve => {
      this.idleResolvers.push(resolve);
    });
  }

  private pump(): void {
    while (this.activeCount < this.maxConcurrency) {
      const next = this.records.find(r => r.item.status === 'pending');
      if (!next) {
        break;
      }
      this.startUpload(next);
    }
    this.checkIdle();
  }

  private startUpload(record: InternalQueueRecord): void {
    this.activeCount += 1;
    const localId = record.item.localId;

    record.item = {
      ...record.item,
      status: 'uploading',
      progress: 0,
      errorMessage: undefined,
    };
    this.notify();

    this.runUploadPipeline(record, localId);
  }

  private async runUploadPipeline(
    record: InternalQueueRecord,
    localId: string,
  ): Promise<void> {
    try {
      let compressedUri = record.item.uri;
      try {
        const candidateUri = await this.compressor(record.item.uri);
        if (
          typeof candidateUri === 'string' &&
          candidateUri.trim().length > 0
        ) {
          compressedUri = candidateUri;
        }
      } catch {
        // Fallback to original resized URI if native compressor fails on an edge-case image
        compressedUri = record.item.uri;
      }

      if (!this.hasRecord(localId)) {
        return;
      }

      const uploadTarget = syncCompressedMediaMetadata(
        record.item,
        compressedUri,
      );

      const attachment = await this.uploader({
        uri: uploadTarget.uri,
        fileName: uploadTarget.fileName,
        mimeType: uploadTarget.mimeType,
        sizeBytes: record.item.sizeBytes,
        params: record.params,
        onProgress: progressPercent => {
          const current = this.findRecord(localId);
          if (!current || current.item.status !== 'uploading') {
            return;
          }
          const clamped = Math.max(
            0,
            Math.min(100, Math.round(progressPercent)),
          );
          if (current.item.progress !== clamped) {
            current.item = {
              ...current.item,
              progress: clamped,
            };
            this.notify();
          }
        },
      });

      const current = this.findRecord(localId);
      if (current) {
        current.item = {
          ...current.item,
          status: 'uploaded',
          progress: 100,
          attachment,
          errorMessage: undefined,
        };
        this.notify();
      }
    } catch (error: unknown) {
      const current = this.findRecord(localId);
      if (current) {
        const classified = classifyUploadError(error);
        current.item = {
          ...current.item,
          status: 'failed',
          progress: 0,
          errorMessage: classified.message,
          errorCode: classified.code,
          retryable: classified.retryable,
        };
        this.notify();
      }
    } finally {
      this.activeCount -= 1;
      this.pump();
    }
  }

  private findRecord(localId: string): InternalQueueRecord | undefined {
    return this.records.find(r => r.item.localId === localId);
  }

  private hasRecord(localId: string): boolean {
    return this.records.some(r => r.item.localId === localId);
  }

  private notify(): void {
    const snapshot = this.getItems();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private checkIdle(): void {
    const hasPending = this.records.some(r => r.item.status === 'pending');
    if (
      this.activeCount === 0 &&
      !hasPending &&
      this.idleResolvers.length > 0
    ) {
      const snapshot = this.getItems();
      const resolvers = this.idleResolvers.splice(0, this.idleResolvers.length);
      for (const resolve of resolvers) {
        resolve(snapshot);
      }
    }
  }
}
