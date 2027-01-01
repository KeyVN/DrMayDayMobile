import React, { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import type {
  MediaAttachment,
  MediaQueueItem,
  MediaUploadParams,
} from '../../../contracts/media.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { LargeButton } from '../../../core/ui/LargeButton';
import { OfflineBanner } from '../../../core/ui/OfflineBanner';
import {
  useMediaUploadQueue,
  type UseMediaUploadQueueReturn,
} from '../hooks/useMediaUploadQueue';
import {
  mapImagePickerAssetToMediaFile,
  normalizeLocalMediaUri,
  normalizeMediaMimeType,
  validateMediaBatch,
  type MediaFileInput,
} from '../services/imageValidator';
import { compressImage } from '../services/imageCompressor';
import {
  registerPendingLocalUpload,
  removePendingLocalUpload,
} from '../services/pendingLocalUploads';
import {
  requestCameraAccess,
  requestLibraryAccess,
  showCameraPermissionDenied,
} from '../services/mediaPermissions';

export interface MediaPickerStripProps {
  label?: string;
  maxFiles?: number;
  savedCount?: number;
  uploadParams?: MediaUploadParams;
  disabled?: boolean;
  isOffline?: boolean;
  onAttachmentsChange?: (attachments: MediaAttachment[]) => void;
  queue?: UseMediaUploadQueueReturn;
  /**
   * When true and `uploadParams` has no `record_id` / `medical_record_id`,
   * keeps validated & compressed photos locally and registers them for
   * automatic upload once the record is created (avoids HTTP 400).
   */
  deferUploadWhenNoRecordId?: boolean;
  tone?: 'default' | 'ink';
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

const DEFERRED_LOCAL_LABEL = 'Đã chọn — tự tải lên khi nộp hồ sơ';

interface LocalDeferredItem {
  localId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

function mapPickerAssetsToFiles(assets: readonly Asset[]): MediaFileInput[] {
  return assets
    .filter(asset => Boolean(asset.uri))
    .map((asset, index) =>
      mapImagePickerAssetToMediaFile(asset, 'photo', index),
    );
}

function getStatusLabel(item: MediaQueueItem): string {
  switch (item.status) {
    case 'pending':
      return 'Đang chờ...';
    case 'uploading':
      return `Đang tải ${item.progress}%`;
    case 'uploaded':
      return 'Đã tải lên';
    case 'failed':
      return 'Tải thất bại';
  }
}

/**
 * Reusable 2-step media picker & upload strip for `EPIC-05` (Dynamic Form)
 * and `EPIC-08` (Lesion Photo tracking).
 */
export function MediaPickerStrip({
  label = 'Hình ảnh đính kèm',
  maxFiles,
  savedCount = 0,
  uploadParams,
  disabled = false,
  isOffline,
  onAttachmentsChange,
  queue: externalQueue,
  deferUploadWhenNoRecordId = false,
  tone = 'default',
  testID = 'media-picker-strip',
  style,
}: MediaPickerStripProps): React.JSX.Element {
  const theme = useTheme();
  const isInkTone = tone === 'ink';
  const accentColor = isInkTone ? '#16211F' : theme.colors.primary;
  const accentSoftBg = isInkTone ? '#EAE7E1' : theme.colors.primarySoft;
  const accentBorder = isInkTone ? '#DCD7CE' : theme.colors.primaryBorder;
  const dropzoneBg = isInkTone ? '#F1EEE8' : theme.colors.surfaceSubtle;
  const internalQueue = useMediaUploadQueue({
    maxFiles,
    uploadParams,
    isOfflineOverride: isOffline,
    onAttachmentsChange,
  });

  const activeQueue = externalQueue ?? internalQueue;
  const effectiveOffline = isOffline ?? activeQueue.isOffline;
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [localItems, setLocalItems] = useState<LocalDeferredItem[]>([]);

  const hasRecordId = Boolean(
    uploadParams?.record_id?.trim() || uploadParams?.medical_record_id?.trim(),
  );
  const isDeferredMode =
    deferUploadWhenNoRecordId && !hasRecordId && !externalQueue;

  const displayedItemsCount = isDeferredMode
    ? localItems.length
    : activeQueue.items.length;
  const slotsLeft = Math.max(
    0,
    activeQueue.maxFiles - displayedItemsCount - savedCount,
  );
  const totalCount = displayedItemsCount + savedCount;

  const canAddMore = !disabled && !effectiveOffline && slotsLeft > 0;

  const handleRemoveLocalItem = useCallback((localId: string) => {
    removePendingLocalUpload(localId);
    setLocalItems(prev => prev.filter(item => item.localId !== localId));
  }, []);

  const handlePickerResponse = useCallback(
    (response: ImagePickerResponse) => {
      if (response.didCancel) {
        return;
      }
      if (response.errorCode === 'permission') {
        showCameraPermissionDenied();
        return;
      }
      if (response.errorCode) {
        setPickerError(
          response.errorMessage ??
            'Không thể truy cập máy ảnh hoặc thư viện ảnh.',
        );
        return;
      }
      const assets = response.assets ?? [];
      if (assets.length === 0) {
        return;
      }
      if (slotsLeft <= 0) {
        setPickerError(`Chỉ được đính kèm tối đa ${activeQueue.maxFiles} ảnh.`);
        return;
      }
      const files = mapPickerAssetsToFiles(assets.slice(0, slotsLeft));
      if (isDeferredMode) {
        const validation = validateMediaBatch(
          files,
          localItems.length + savedCount,
          activeQueue.maxFiles,
        );
        const validationMsg =
          validation.limitError?.message ??
          validation.rejected[0]?.error.message ??
          null;
        setPickerError(validationMsg);
        if (validation.accepted.length === 0) {
          return;
        }
        validation.accepted.forEach((file, idx) => {
          const normalizedUri = normalizeLocalMediaUri(file.uri);
          const localId = file.localId ?? `local-deferred-${Date.now()}-${idx}`;
          const mimeType =
            normalizeMediaMimeType(
              file.mimeType,
              file.fileName || normalizedUri,
            ) || 'image/jpeg';
          const initialEntry: LocalDeferredItem = {
            localId,
            uri: normalizedUri,
            fileName: file.fileName,
            mimeType,
            sizeBytes: file.sizeBytes ?? 0,
          };
          registerPendingLocalUpload({
            ...initialEntry,
            params: uploadParams ? { ...uploadParams } : undefined,
          });
          setLocalItems(prev => [...prev, initialEntry]);

          compressImage(normalizedUri)
            .then(compressedUri => {
              if (
                typeof compressedUri === 'string' &&
                compressedUri.trim().length > 0
              ) {
                const normalizedCompressedUri =
                  normalizeLocalMediaUri(compressedUri);
                if (
                  normalizedCompressedUri.length > 0 &&
                  normalizedCompressedUri !== normalizedUri
                ) {
                  const updatedEntry: LocalDeferredItem = {
                    ...initialEntry,
                    uri: normalizedCompressedUri,
                  };
                  registerPendingLocalUpload({
                    ...updatedEntry,
                    params: uploadParams ? { ...uploadParams } : undefined,
                  });
                  setLocalItems(prev =>
                    prev.map(item =>
                      item.localId === localId ? updatedEntry : item,
                    ),
                  );
                }
              }
            })
            .catch(() => {
              // Keep validated original URI if compression fails
            });
        });
        return;
      }
      setPickerError(null);
      activeQueue.enqueueFiles(files, uploadParams);
    },
    [
      activeQueue,
      isDeferredMode,
      localItems.length,
      savedCount,
      slotsLeft,
      uploadParams,
    ],
  );

  const handlePickFromLibrary = useCallback(async () => {
    if (!canAddMore || !(await requestLibraryAccess())) {
      return;
    }
    try {
      const response = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: slotsLeft,
        assetRepresentationMode: 'compatible',
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.8,
      });
      handlePickerResponse(response);
    } catch {
      setPickerError('Không thể mở thư viện ảnh. Vui lòng thử lại.');
    }
  }, [slotsLeft, canAddMore, handlePickerResponse]);

  const handleCaptureFromCamera = useCallback(async () => {
    if (!canAddMore || !(await requestCameraAccess())) {
      return;
    }
    try {
      const response = await launchCamera({
        mediaType: 'photo',
        saveToPhotos: false,
        presentationStyle: 'fullScreen',
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.8,
      });
      handlePickerResponse(response);
    } catch {
      setPickerError('Không thể mở máy ảnh. Vui lòng thử lại.');
    }
  }, [canAddMore, handlePickerResponse]);

  const displayedError = pickerError ?? activeQueue.lastError;

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.label,
            {
              color: theme.colors.text,
              fontSize: theme.typography.label,
            },
          ]}
        >
          {label}
        </Text>
        <Text
          testID="media-picker-counter"
          style={[
            styles.counter,
            styles.tabularNums,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
            },
          ]}
        >
          {`${totalCount}/${activeQueue.maxFiles}`}
        </Text>
      </View>

      <OfflineBanner
        testID="media-picker-offline-banner"
        isOffline={effectiveOffline}
        message="Đang ngoại tuyến — Không thể chọn hoặc tải ảnh lên máy chủ."
        style={{ marginBottom: theme.spacing.sm }}
      />

      <ErrorBanner
        testID="media-picker-error-banner"
        message={displayedError}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {totalCount === 0 ? (
        <View
          testID="media-picker-dropzone"
          style={[
            styles.dropzone,
            {
              backgroundColor: dropzoneBg,
              borderColor: accentBorder,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          <View style={[styles.dropzoneIconsRow, { gap: theme.spacing.sm }]}>
            <View
              style={[
                styles.dropzoneIconBadge,
                {
                  backgroundColor: accentSoftBg,
                  borderRadius: theme.radii.pill,
                },
              ]}
            >
              <AppIcon name="camera" size={theme.icon.md} color={accentColor} />
            </View>
            <View
              style={[
                styles.dropzoneIconBadge,
                {
                  backgroundColor: accentSoftBg,
                  borderRadius: theme.radii.pill,
                },
              ]}
            >
              <AppIcon name="image" size={theme.icon.md} color={accentColor} />
            </View>
          </View>
          <Text
            style={[
              styles.dropzoneTitle,
              {
                color: theme.colors.textSecondary,
                fontSize: theme.typography.label,
              },
            ]}
          >
            Chưa có ảnh nào được chọn
          </Text>
          <Text
            style={[
              styles.dropzoneHint,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            Chọn ảnh từ thư viện hoặc chụp trực tiếp bên dưới
          </Text>
        </View>
      ) : null}

      <View style={[styles.actionsRow, { gap: theme.spacing.sm }]}>
        {isInkTone ? (
          <>
            <Pressable
              testID="media-picker-library-btn"
              accessibilityRole="button"
              accessibilityState={{ disabled: !canAddMore }}
              disabled={!canAddMore}
              onPress={handlePickFromLibrary}
              style={({ pressed }) => [
                styles.actionButton,
                styles.inkActionButtonOutline,
                !canAddMore ? styles.inkActionDisabled : null,
                pressed && canAddMore ? styles.inkActionPressed : null,
              ]}
            >
              <Text style={styles.inkActionTextOutline}>Thư viện</Text>
            </Pressable>
            <Pressable
              testID="media-picker-camera-btn"
              accessibilityRole="button"
              accessibilityState={{ disabled: !canAddMore }}
              disabled={!canAddMore}
              onPress={handleCaptureFromCamera}
              style={({ pressed }) => [
                styles.actionButton,
                styles.inkActionButtonSolid,
                !canAddMore ? styles.inkActionDisabled : null,
                pressed && canAddMore ? styles.inkActionPressed : null,
              ]}
            >
              <Text style={styles.inkActionTextSolid}>Chụp ảnh</Text>
            </Pressable>
          </>
        ) : (
          <>
            <LargeButton
              testID="media-picker-library-btn"
              label="Thư viện"
              variant="outline"
              size="compact"
              disabled={!canAddMore}
              onPress={handlePickFromLibrary}
              style={styles.actionButton}
            />
            <LargeButton
              testID="media-picker-camera-btn"
              label="Chụp ảnh"
              variant="secondary"
              size="compact"
              disabled={!canAddMore}
              onPress={handleCaptureFromCamera}
              style={styles.actionButton}
            />
          </>
        )}
      </View>

      {isDeferredMode && localItems.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.stripContent,
            { gap: theme.spacing.sm, marginTop: theme.spacing.md },
          ]}
        >
          {localItems.map(item => (
            <View
              key={item.localId}
              testID={`media-local-item-${item.localId}`}
              style={[
                styles.card,
                theme.shadows.sm,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.primaryBorder,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.sm,
                },
              ]}
            >
              <Image
                source={{ uri: item.uri }}
                style={[styles.thumbnail, { borderRadius: theme.radii.sm }]}
                resizeMode="cover"
              />
              <Text
                testID={`media-local-status-${item.localId}`}
                style={[
                  styles.statusText,
                  {
                    color: theme.colors.primary,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                {DEFERRED_LOCAL_LABEL}
              </Text>
              <View style={styles.cardActions}>
                <Pressable
                  testID={`media-local-remove-${item.localId}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa ${item.fileName}`}
                  disabled={disabled}
                  onPress={() => handleRemoveLocalItem(item.localId)}
                  style={[
                    styles.itemActionButton,
                    {
                      minHeight: theme.touchTarget.min,
                      borderColor: theme.colors.danger,
                      borderRadius: theme.radii.sm,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.itemActionText,
                      { color: theme.colors.danger },
                    ]}
                  >
                    Xóa
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {!isDeferredMode && activeQueue.items.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.stripContent,
            { gap: theme.spacing.sm, marginTop: theme.spacing.md },
          ]}
        >
          {activeQueue.items.map(item => {
            const isFailed = item.status === 'failed';
            const isUploaded = item.status === 'uploaded';
            const statusColor = isFailed
              ? theme.colors.danger
              : isUploaded
              ? theme.colors.success
              : theme.colors.primary;

            return (
              <View
                key={item.localId}
                testID={`media-item-${item.localId}`}
                style={[
                  styles.card,
                  theme.shadows.sm,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: isFailed
                      ? theme.colors.danger
                      : theme.colors.borderSubtle,
                    borderRadius: theme.radii.md,
                    padding: theme.spacing.sm,
                  },
                ]}
              >
                <Image
                  source={{ uri: item.uri }}
                  style={[styles.thumbnail, { borderRadius: theme.radii.sm }]}
                  resizeMode="cover"
                />

                <View
                  testID={`media-item-progress-${item.localId}`}
                  style={[
                    styles.progressTrack,
                    {
                      backgroundColor: theme.colors.border,
                      borderRadius: theme.radii.sm,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${item.progress}%`,
                        backgroundColor: statusColor,
                      },
                    ]}
                  />
                </View>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.statusText,
                    {
                      color: statusColor,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  {getStatusLabel(item)}
                </Text>

                {isFailed && item.errorMessage ? (
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.itemErrorText,
                      {
                        color: theme.colors.danger,
                        fontSize: theme.typography.caption,
                      },
                    ]}
                  >
                    {item.errorMessage}
                  </Text>
                ) : null}

                <View style={styles.cardActions}>
                  {isFailed ? (
                    <Pressable
                      testID={`media-item-retry-${item.localId}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Thử lại ${item.fileName}`}
                      disabled={disabled || effectiveOffline}
                      onPress={() => activeQueue.retryItem(item.localId)}
                      style={[
                        styles.itemActionButton,
                        {
                          minHeight: theme.touchTarget.min,
                          borderColor: theme.colors.primary,
                          borderRadius: theme.radii.sm,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.itemActionText,
                          { color: theme.colors.primary },
                        ]}
                      >
                        Thử lại
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    testID={`media-item-remove-${item.localId}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ${item.fileName}`}
                    disabled={disabled}
                    onPress={() => activeQueue.removeItem(item.localId)}
                    style={[
                      styles.itemActionButton,
                      {
                        minHeight: theme.touchTarget.min,
                        borderColor: theme.colors.danger,
                        borderRadius: theme.radii.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.itemActionText,
                        { color: theme.colors.danger },
                      ]}
                    >
                      Xóa
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    fontWeight: '700',
  },
  counter: {
    fontWeight: '600',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  dropzone: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropzoneIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  dropzoneIconBadge: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropzoneTitle: {
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
  },
  dropzoneHint: {
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
  },
  actionButton: {
    flex: 1,
  },
  stripContent: {
    paddingBottom: 10,
  },
  card: {
    width: 156,
    borderWidth: 1.5,
  },
  thumbnail: {
    width: '100%',
    height: 96,
    marginBottom: 8,
    backgroundColor: '#F3F4F6',
  },
  progressTrack: {
    height: 6,
    width: '100%',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
  },
  statusText: {
    fontWeight: '700',
    lineHeight: 16,
    marginBottom: 4,
  },
  itemErrorText: {
    marginBottom: 6,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  itemActionButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  itemActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  inkActionButtonOutline: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#16211F',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  inkActionButtonSolid: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#16211F',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  inkActionTextOutline: {
    color: '#16211F',
    fontSize: 14,
    fontWeight: '700',
  },
  inkActionTextSolid: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  inkActionDisabled: {
    opacity: 0.45,
  },
  inkActionPressed: {
    opacity: 0.84,
  },
});
