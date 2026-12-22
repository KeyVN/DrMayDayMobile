import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MEDIA_UPLOAD_CONSTRAINTS,
  type MediaAttachment,
  type MediaQueueItem,
  type MediaUploadParams,
} from '../../../contracts/media.contract';
import {
  isOfflineReadOnlyMode,
  useNetworkStatus,
} from '../../../core/storage/QueryPersistProvider';
import type { UploadMediaInput } from '../api/mediaRepository';
import type { ImageCompressorFn } from '../services/imageCompressor';
import type { MediaFileInput } from '../services/imageValidator';
import {
  MediaUploadQueue,
  type EnqueueResult,
} from '../services/mediaUploadQueue';

export interface UseMediaUploadQueueOptions {
  maxFiles?: number;
  maxConcurrency?: number;
  uploadParams?: MediaUploadParams;
  compressor?: ImageCompressorFn;
  uploader?: (input: UploadMediaInput) => Promise<MediaAttachment>;
  isOfflineOverride?: boolean;
  onAttachmentsChange?: (attachments: MediaAttachment[]) => void;
}

export interface UseMediaUploadQueueReturn {
  items: MediaQueueItem[];
  uploadedAttachments: MediaAttachment[];
  isUploading: boolean;
  hasFailedItems: boolean;
  isOffline: boolean;
  remainingSlots: number;
  maxFiles: number;
  lastError: string | null;
  clearError: () => void;
  enqueueFiles: (
    files: readonly MediaFileInput[],
    paramsOverride?: MediaUploadParams,
  ) => EnqueueResult;
  retryItem: (localId: string) => boolean;
  retryAllFailed: () => number;
  removeItem: (localId: string) => boolean;
  clearQueue: () => void;
  waitForIdle: () => Promise<MediaQueueItem[]>;
}

/**
 * React hook wrapping pure `MediaUploadQueue` with ADR-0004 offline blocking.
 * Reusable across `EPIC-05` (Dynamic Form) and `EPIC-08` (Lesion Photo tracking).
 */
export function useMediaUploadQueue(
  options: UseMediaUploadQueueOptions = {},
): UseMediaUploadQueueReturn {
  const networkStatus = useNetworkStatus();
  const isOffline = options.isOfflineOverride ?? networkStatus.isOffline;
  const effectiveMaxFiles = Math.max(
    1,
    Math.min(
      options.maxFiles ?? MEDIA_UPLOAD_CONSTRAINTS.MAX_FILES,
      MEDIA_UPLOAD_CONSTRAINTS.MAX_FILES,
    ),
  );

  const isOfflineRef = useRef<boolean>(isOffline);
  isOfflineRef.current = isOffline;

  const onAttachmentsChangeRef = useRef(options.onAttachmentsChange);
  onAttachmentsChangeRef.current = options.onAttachmentsChange;

  const lastAttachmentKeyRef = useRef<string>('');

  const queueRef = useRef<MediaUploadQueue | null>(null);
  if (queueRef.current === null) {
    queueRef.current = new MediaUploadQueue({
      maxFiles: effectiveMaxFiles,
      maxConcurrency: options.maxConcurrency,
      uploadParams: options.uploadParams,
      compressor: options.compressor,
      uploader: options.uploader,
      isOffline: () => isOfflineRef.current || isOfflineReadOnlyMode(),
    });
  }

  const [items, setItems] = useState<MediaQueueItem[]>(() =>
    queueRef.current ? queueRef.current.getItems() : [],
  );
  const [lastError, setLastError] = useState<string | null>(null);

  const uploadParamsRecordId = options.uploadParams?.record_id;
  const uploadParamsMedicalRecordId = options.uploadParams?.medical_record_id;
  const uploadParamsPurposeCategory = options.uploadParams?.purpose_category;
  const uploadParamsCategory = options.uploadParams?.category;
  const uploadParamsFileDescription = options.uploadParams?.file_description;
  const uploadParamsDescription = options.uploadParams?.description;
  const uploadParamsQuestionId = options.uploadParams?.question_id;
  const uploadParamsMediaType = options.uploadParams?.media_type;

  useEffect(() => {
    const hasAny =
      uploadParamsRecordId !== undefined ||
      uploadParamsMedicalRecordId !== undefined ||
      uploadParamsPurposeCategory !== undefined ||
      uploadParamsCategory !== undefined ||
      uploadParamsFileDescription !== undefined ||
      uploadParamsDescription !== undefined ||
      uploadParamsQuestionId !== undefined ||
      uploadParamsMediaType !== undefined;
    queueRef.current?.updateDefaultParams(
      hasAny
        ? {
            ...(uploadParamsRecordId !== undefined
              ? { record_id: uploadParamsRecordId }
              : {}),
            ...(uploadParamsMedicalRecordId !== undefined
              ? { medical_record_id: uploadParamsMedicalRecordId }
              : {}),
            ...(uploadParamsPurposeCategory !== undefined
              ? { purpose_category: uploadParamsPurposeCategory }
              : {}),
            ...(uploadParamsCategory !== undefined
              ? { category: uploadParamsCategory }
              : {}),
            ...(uploadParamsFileDescription !== undefined
              ? { file_description: uploadParamsFileDescription }
              : {}),
            ...(uploadParamsDescription !== undefined
              ? { description: uploadParamsDescription }
              : {}),
            ...(uploadParamsQuestionId !== undefined
              ? { question_id: uploadParamsQuestionId }
              : {}),
            ...(uploadParamsMediaType !== undefined
              ? { media_type: uploadParamsMediaType }
              : {}),
          }
        : undefined,
    );
  }, [
    uploadParamsCategory,
    uploadParamsDescription,
    uploadParamsFileDescription,
    uploadParamsMediaType,
    uploadParamsMedicalRecordId,
    uploadParamsPurposeCategory,
    uploadParamsQuestionId,
    uploadParamsRecordId,
  ]);

  useEffect(() => {
    const queue = queueRef.current;
    if (!queue) {
      return;
    }

    return queue.subscribe(nextItems => {
      setItems(nextItems);

      const attachments = nextItems
        .filter(
          item => item.status === 'uploaded' && item.attachment !== undefined,
        )
        .map(item => item.attachment!);
      const nextKey = attachments.map(att => att.id).join(',');
      if (nextKey !== lastAttachmentKeyRef.current) {
        lastAttachmentKeyRef.current = nextKey;
        onAttachmentsChangeRef.current?.(attachments);
      }
    });
  }, []);

  const uploadedAttachments = useMemo(
    () =>
      items
        .filter(
          item => item.status === 'uploaded' && item.attachment !== undefined,
        )
        .map(item => item.attachment!),
    [items],
  );

  const isUploading = useMemo(
    () =>
      items.some(
        item => item.status === 'pending' || item.status === 'uploading',
      ),
    [items],
  );

  const hasFailedItems = useMemo(
    () => items.some(item => item.status === 'failed'),
    [items],
  );

  const remainingSlots = Math.max(0, effectiveMaxFiles - items.length);

  const clearError = useCallback(() => {
    setLastError(null);
  }, []);

  const enqueueFiles = useCallback(
    (
      files: readonly MediaFileInput[],
      paramsOverride?: MediaUploadParams,
    ): EnqueueResult => {
      const result = queueRef.current!.enqueue(files, paramsOverride);
      if (result.errorMessage) {
        setLastError(result.errorMessage);
      } else {
        setLastError(null);
      }
      return result;
    },
    [],
  );

  const retryItem = useCallback((localId: string): boolean => {
    const ok = queueRef.current!.retryFailedItem(localId);
    if (!ok && (isOfflineRef.current || isOfflineReadOnlyMode())) {
      setLastError(
        'Đang ngoại tuyến — Không thể tải lại ảnh. Vui lòng kết nối mạng.',
      );
    }
    return ok;
  }, []);

  const retryAllFailed = useCallback((): number => {
    if (isOfflineRef.current || isOfflineReadOnlyMode()) {
      setLastError(
        'Đang ngoại tuyến — Không thể tải lại ảnh. Vui lòng kết nối mạng.',
      );
      return 0;
    }
    return queueRef.current!.retryAllFailed();
  }, []);

  const removeItem = useCallback((localId: string): boolean => {
    return queueRef.current!.removeItem(localId);
  }, []);

  const clearQueue = useCallback(() => {
    queueRef.current!.clear();
    setLastError(null);
  }, []);

  const waitForIdle = useCallback((): Promise<MediaQueueItem[]> => {
    return queueRef.current!.waitForIdle();
  }, []);

  return {
    items,
    uploadedAttachments,
    isUploading,
    hasFailedItems,
    isOffline,
    remainingSlots,
    maxFiles: effectiveMaxFiles,
    lastError,
    clearError,
    enqueueFiles,
    retryItem,
    retryAllFailed,
    removeItem,
    clearQueue,
    waitForIdle,
  };
}
