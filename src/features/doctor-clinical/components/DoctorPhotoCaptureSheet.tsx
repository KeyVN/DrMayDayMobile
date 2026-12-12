import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import type { RecordAttachmentItem } from '../../../contracts/doctorClinicalV3.contract';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  BottomSheetModal,
  ErrorBanner,
  FilterChip,
  FormField,
  LargeButton,
  OfflineBanner,
} from '../../../core/ui';
import { compressImage } from '../../media/services/imageCompressor';
import {
  mapImagePickerAssetToMediaFile,
  syncCompressedMediaMetadata,
  validateMediaFile,
  type MediaFileInput,
} from '../../media/services/imageValidator';
import {
  requestCameraAccess,
  requestLibraryAccess,
  showCameraPermissionDenied,
} from '../../media/services/mediaPermissions';
import { uploadRecordAttachment } from '../api/clinicalCatalogRepository';
import { getDoctorClinicalErrorMessage } from '../api/examRepository';

export interface DoctorPhotoCaptureSheetProps {
  visible: boolean;
  onClose: () => void;
  medicalRecordId: string;
  isOffline?: boolean;
  isReadOnly?: boolean;
  onUploaded?: (attachment: RecordAttachmentItem) => void;
  onError?: (message: string) => void;
}

interface PurposeOption {
  value: string;
  label: string;
  testID: string;
}

const PURPOSE_OPTIONS: ReadonlyArray<PurposeOption> = [
  { value: 'Sẩn phù', label: 'Sẩn phù', testID: 'photo-sheet-purpose-san-phu' },
  {
    value: 'Phù mạch',
    label: 'Phù mạch',
    testID: 'photo-sheet-purpose-phu-mach',
  },
  {
    value: 'Da vẽ nổi',
    label: 'Da vẽ nổi',
    testID: 'photo-sheet-purpose-da-ve-noi',
  },
  { value: 'Khác', label: 'Khác', testID: 'photo-sheet-purpose-khac' },
];

function mapAssetToMediaFile(asset: Asset): MediaFileInput {
  return mapImagePickerAssetToMediaFile(asset, 'lesion', 0);
}

/**
 * Bottom sheet modal (`photoSheet` in V3 mockup) for capturing or picking
 * clinical lesion photos, validating/compressing via shared media services,
 * and uploading to `/api/v1/attachments`.
 */
export function DoctorPhotoCaptureSheet({
  visible,
  onClose,
  medicalRecordId,
  isOffline = false,
  isReadOnly = false,
  onUploaded,
  onError,
}: DoctorPhotoCaptureSheetProps): React.JSX.Element | null {
  const theme = useTheme();
  const [purposeCategory, setPurposeCategory] = useState<string>('Sẩn phù');
  const [description, setDescription] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [showFallbackInput, setShowFallbackInput] = useState<boolean>(false);
  const [fallbackUri, setFallbackUri] = useState<string>('');

  const effectiveOffline = isOffline || isOfflineReadOnlyMode();
  const isBlocked = effectiveOffline || isReadOnly || isUploading;

  const reportError = (msg: string) => {
    setErrorMessage(msg);
    onError?.(msg);
  };

  const processAndUpload = async (file: MediaFileInput) => {
    if (effectiveOffline) {
      reportError(
        'Đang ngoại tuyến — không thể tải ảnh lên máy chủ khi mất kết nối mạng.',
      );
      return;
    }

    const validation = validateMediaFile(file);
    if (!validation.valid) {
      reportError(validation.error.message);
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);
    try {
      let compressedUri = file.uri;
      try {
        const candidateUri = await compressImage(file.uri);
        if (
          typeof candidateUri === 'string' &&
          candidateUri.trim().length > 0
        ) {
          compressedUri = candidateUri;
        }
      } catch {
        compressedUri = file.uri;
      }
      const uploadTarget = syncCompressedMediaMetadata(file, compressedUri);
      const uploaded = await uploadRecordAttachment({
        record_id: medicalRecordId,
        uri: uploadTarget.uri,
        file_name: uploadTarget.fileName,
        mime_type: uploadTarget.mimeType,
        purpose_category: purposeCategory,
        file_description: description.trim() || undefined,
      });
      setDescription('');
      setFallbackUri('');
      setShowFallbackInput(false);
      onUploaded?.(uploaded);
      onClose();
    } catch (err) {
      reportError(getDoctorClinicalErrorMessage(err));
    } finally {
      setIsUploading(false);
    }
  };

  const handlePickerResponse = async (response: ImagePickerResponse) => {
    if (response.didCancel) {
      return;
    }
    if (response.errorCode === 'permission') {
      showCameraPermissionDenied();
      return;
    }
    if (response.errorCode) {
      reportError(
        response.errorMessage ??
          'Không thể truy cập máy ảnh hoặc thư viện ảnh.',
      );
      return;
    }
    const asset = response.assets?.[0];
    if (!asset?.uri) {
      return;
    }
    await processAndUpload(mapAssetToMediaFile(asset));
  };

  const handleCaptureCamera = async () => {
    if (isBlocked || !(await requestCameraAccess())) {
      return;
    }
    try {
      if (typeof launchCamera !== 'function') {
        throw new Error('Camera module unavailable');
      }
      const response = await launchCamera({
        mediaType: 'photo',
        saveToPhotos: false,
        presentationStyle: 'fullScreen',
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.8,
      });
      await handlePickerResponse(response);
    } catch {
      setShowFallbackInput(true);
      setErrorMessage(
        'Thiết bị chưa hỗ trợ mở camera trực tiếp. Có thể nhập URI ảnh để đính kèm thay thế.',
      );
    }
  };

  const handlePickLibrary = async () => {
    if (isBlocked || !(await requestLibraryAccess())) {
      return;
    }
    try {
      if (typeof launchImageLibrary !== 'function') {
        throw new Error('Image library module unavailable');
      }
      const response = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        assetRepresentationMode: 'compatible',
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.8,
      });
      await handlePickerResponse(response);
    } catch {
      setShowFallbackInput(true);
      setErrorMessage(
        'Thiết bị chưa hỗ trợ mở thư viện ảnh. Có thể nhập URI ảnh để đính kèm thay thế.',
      );
    }
  };

  const handleSubmitFallbackUri = async () => {
    const trimmed = fallbackUri.trim();
    if (!trimmed || !/^(file|content|https?):\/\/\S+$/i.test(trimmed)) {
      reportError(
        'URI ảnh không hợp lệ (cần bắt đầu bằng file://, content:// hoặc https://).',
      );
      return;
    }
    const cleanPath = trimmed.split(/[?#]/)[0];
    const fileName = cleanPath.split('/').pop() || '';
    const extMatch = fileName.match(/\.(jpe?g|png|webp|heic|heif)$/i);
    if (!extMatch) {
      reportError(
        'Định dạng ảnh không hợp lệ — chỉ hỗ trợ .jpg, .jpeg, .png, .webp hoặc .heic.',
      );
      return;
    }
    const ext = extMatch[1].toLowerCase();
    const mimeType =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
        ? 'image/webp'
        : ext === 'heic' || ext === 'heif'
        ? 'image/heic'
        : 'image/jpeg';
    await processAndUpload({
      uri: trimmed,
      fileName,
      mimeType,
      sizeBytes: 102400,
    });
  };

  return (
    <BottomSheetModal
      testID="doctor-photo-capture-sheet"
      visible={visible}
      onClose={onClose}
      title="Thêm ảnh tổn thương"
      subtitle="Ảnh được gắn vào lần khám hiện tại."
    >
      <OfflineBanner
        testID="photo-sheet-offline-banner"
        isOffline={effectiveOffline}
        message="Đang ngoại tuyến — không thể tải ảnh mới lên máy chủ."
        style={{ marginBottom: theme.spacing.sm }}
      />

      <ErrorBanner
        testID="photo-sheet-error-banner"
        message={errorMessage}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <Text
        style={[
          styles.sectionLabel,
          {
            color: theme.colors.text,
            fontFamily: theme.typography.fontFamily.semibold,
            fontWeight: theme.typography.fontWeight.semibold,
          },
        ]}
      >
        Phân loại mục đích
      </Text>

      <View style={styles.chipRow}>
        {PURPOSE_OPTIONS.map(option => (
          <FilterChip
            key={option.value}
            testID={option.testID}
            label={option.label}
            tone="teal"
            selected={purposeCategory === option.value}
            disabled={isUploading}
            onPress={() => setPurposeCategory(option.value)}
          />
        ))}
      </View>

      <FormField
        testID="photo-sheet-description-input"
        label="Mô tả tổn thương (tùy chọn)"
        value={description}
        onChangeText={setDescription}
        editable={!isUploading && !isReadOnly}
        containerStyle={{ marginBottom: theme.spacing.md }}
      />

      {showFallbackInput ? (
        <View style={{ marginBottom: theme.spacing.md }}>
          <AlertBox
            tone="warn"
            message="Chế độ nhập URI dự phòng khi module camera/thư viện không khả dụng."
            style={{ marginBottom: theme.spacing.sm }}
          />
          <FormField
            testID="photo-sheet-fallback-uri-input"
            label="URI ảnh đính kèm"
            placeholder="Nhập đường dẫn URI ảnh"
            value={fallbackUri}
            onChangeText={setFallbackUri}
            editable={!isBlocked}
            containerStyle={{ marginBottom: theme.spacing.sm }}
          />
          <LargeButton
            testID="photo-sheet-fallback-submit-button"
            label="Tải ảnh từ URI"
            variant="primary"
            size="compact"
            loading={isUploading}
            disabled={isBlocked}
            onPress={() => {
              handleSubmitFallbackUri().catch(() => {});
            }}
          />
        </View>
      ) : null}

      <LargeButton
        testID="photo-sheet-camera-button"
        label="Chụp ảnh"
        variant="primary"
        loading={isUploading}
        disabled={isBlocked}
        onPress={() => {
          handleCaptureCamera().catch(() => {});
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <LargeButton
        testID="photo-sheet-library-button"
        label="Chọn từ thư viện"
        variant="surface"
        disabled={isBlocked}
        onPress={() => {
          handlePickLibrary().catch(() => {});
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <LargeButton
        testID="photo-sheet-close-button"
        label="Đóng"
        variant="surface"
        size="compact"
        disabled={isUploading}
        onPress={onClose}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 13,
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
});
