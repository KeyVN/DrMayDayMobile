import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { LesionPhoto } from '../../../contracts/lesion.contract';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  PhotoComparisonDraft,
  PhotoComparisonOutcome,
} from '../../../contracts/patientScreening.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { ErrorBanner } from '../../../core/ui';
import { useSafeAreaInsetsSafe } from '../../../core/ui/useKeyboardAvoidance';
import {
  launchCamera,
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import {
  listLesionEpisodes,
  listLesionLocationsByEpisode,
  listLesionPhotosByLocation,
} from '../../lesion/api/lesionRepository';
import { resolveActiveRecordIdFromServer } from '../../media/api/mediaRepository';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import {
  requestCameraAccess,
  requestLibraryAccess,
  showCameraPermissionDenied,
} from '../../media/services/mediaPermissions';
import { registerPendingLocalUpload } from '../../media/services/pendingLocalUploads';
import { PhotoComparisonCard } from '../components/PhotoComparisonCard';
import {
  loadScreeningDraft,
  patchScreeningDraft,
} from '../storage/screeningDraftStore';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideNoteCallout,
  SlideOptionCard,
  SlidePillBadge,
} from '../ui';

export type PhotoComparisonScreeningScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'PhotoComparisonScreening'
>;

interface OutcomeOptionMeta {
  value: PhotoComparisonOutcome;
  label: string;
  dangerHighlight?: boolean;
}

const OUTCOME_OPTIONS: ReadonlyArray<OutcomeOptionMeta> = [
  {
    value: 'better',
    label: 'Đỡ hơn',
  },
  {
    value: 'unchanged',
    label: 'Không thay đổi',
  },
  {
    value: 'worsening_rapidly',
    label: 'Lan rộng / nặng lên nhanh',
    dangerHighlight: true,
  },
];

const UPLOAD_PARAMS = {
  category: 'lesion',
  media_type: 'image',
  purpose_category: 'lesion_photo',
} as const;

function parseTimestamp(isoValue?: string | null): number {
  if (!isoValue) {
    return 0;
  }
  const time = new Date(isoValue).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function getPhotoUri(photo: LesionPhoto): string | null {
  return photo.annotated_url ?? photo.attachment?.file_url ?? null;
}

export function PhotoComparisonScreeningScreen({
  navigation,
  route,
}: PhotoComparisonScreeningScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsetsSafe();
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);
  const userId = sessionUser?.id?.trim() ?? '';
  const modalSheetSafeStyle = useMemo(
    () => ({ paddingBottom: Math.max(28, insets.bottom + 20) }),
    [insets.bottom],
  );

  const initialDraft = useMemo(() => {
    if (!userId) {
      return null;
    }
    return loadScreeningDraft(userId)?.photoComparison ?? null;
  }, [userId]);

  const [previousPhotoUri, setPreviousPhotoUri] = useState<string | null>(
    initialDraft?.previousPhotoUri ?? null,
  );
  const [previousAttachmentId, setPreviousAttachmentId] = useState<
    string | null
  >(initialDraft?.previousAttachmentId ?? null);
  const [previousCapturedAt, setPreviousCapturedAt] = useState<string | null>(
    initialDraft?.previousCapturedAt ?? null,
  );
  const [historyPhotos, setHistoryPhotos] = useState<LesionPhoto[]>([]);
  const [isLoadingPrevious, setIsLoadingPrevious] = useState(false);
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);

  const [newPhotoUri, setNewPhotoUri] = useState<string | null>(
    initialDraft?.newPhotoUri ?? null,
  );
  const [newAttachmentId, setNewAttachmentId] = useState<string | null>(
    initialDraft?.newAttachmentId ?? null,
  );
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [localPickerError, setLocalPickerError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<PhotoComparisonOutcome | null>(
    initialDraft?.outcome ?? null,
  );
  const [note, setNote] = useState<string>(initialDraft?.note ?? '');
  const [showNoteInput, setShowNoteInput] = useState<boolean>(
    Boolean(initialDraft?.note?.trim()),
  );
  const [pickerModalVisible, setPickerModalVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOffline) {
      return;
    }
    let active = true;

    async function fetchActiveRecordId() {
      try {
        const resolved = await resolveActiveRecordIdFromServer();
        if (!active) {
          return;
        }
        setActiveRecordId(
          resolved != null && String(resolved).trim() !== ''
            ? String(resolved).trim()
            : null,
        );
      } catch {
        if (active) {
          setActiveRecordId(null);
        }
      }
    }

    fetchActiveRecordId();

    return () => {
      active = false;
    };
  }, [isOffline]);

  const draftLesionType = useMemo(() => {
    if (!userId) {
      return null;
    }
    return loadScreeningDraft(userId)?.lesionType ?? null;
  }, [userId]);

  const effectiveUploadParams = useMemo(
    () => ({
      ...UPLOAD_PARAMS,
      category: draftLesionType === 'angioedema' ? 'phu_mach' : 'lesion',
      purpose_category:
        draftLesionType === 'angioedema' ? 'phu_mach' : 'lesion_photo',
    }),
    [draftLesionType],
  );

  const uploadParams = useMemo(
    () => ({
      ...effectiveUploadParams,
      ...(activeRecordId ? { record_id: activeRecordId } : {}),
    }),
    [activeRecordId, effectiveUploadParams],
  );

  useEffect(() => {
    let active = true;

    async function fetchLatestLesionPhoto() {
      setIsLoadingPrevious(true);
      setHistoryNotice(null);
      try {
        const episodesRes = await listLesionEpisodes({ page: 1, limit: 5 });
        const episodes = episodesRes.items ?? [];
        if (!active) {
          return;
        }
        if (episodes.length === 0) {
          setHistoryPhotos([]);
          return;
        }

        const latestEpisode = [...episodes].sort(
          (a, b) =>
            parseTimestamp(b.occurred_at || b.created_at) -
            parseTimestamp(a.occurred_at || a.created_at),
        )[0];

        const locations = await listLesionLocationsByEpisode(latestEpisode.id);
        if (!active) {
          return;
        }
        if (locations.length === 0) {
          setHistoryPhotos([]);
          return;
        }

        const latestLocation = [...locations].sort(
          (a, b) => parseTimestamp(b.created_at) - parseTimestamp(a.created_at),
        )[0];

        const photos = await listLesionPhotosByLocation(latestLocation.id, {
          episodeId: latestEpisode.id,
        });
        if (!active) {
          return;
        }

        const sortedPhotos = [...photos].sort(
          (a, b) =>
            parseTimestamp(b.taken_at || b.created_at) -
            parseTimestamp(a.taken_at || a.created_at),
        );
        setHistoryPhotos(sortedPhotos);

        if (sortedPhotos.length > 0) {
          const latestPhoto = sortedPhotos[0];
          setPreviousPhotoUri(getPhotoUri(latestPhoto));
          setPreviousAttachmentId(latestPhoto.attachment_id);
          setPreviousCapturedAt(
            latestPhoto.taken_at || latestPhoto.created_at || null,
          );
        }
      } catch {
        if (!active) {
          return;
        }
        setHistoryNotice(
          isOffline
            ? 'Đang ngoại tuyến nên chưa thể tải ảnh tổn thương cũ. Bạn vẫn có thể tiếp tục sàng lọc.'
            : 'Chưa tải được ảnh tổn thương lần trước. Bạn vẫn có thể chụp ảnh mới hoặc tiếp tục.',
        );
      } finally {
        if (active) {
          setIsLoadingPrevious(false);
        }
      }
    }

    fetchLatestLesionPhoto();

    return () => {
      active = false;
    };
  }, [isOffline]);

  const handleAttachmentsChange = useCallback(
    (attachments: MediaAttachment[]) => {
      const latest = attachments[0];
      if (!latest) {
        return;
      }
      setNewPhotoUri(latest.file_url);
      setNewAttachmentId(latest.id);
      setFormError(null);
    },
    [],
  );

  const handleLocalPickerResponse = useCallback(
    (response: ImagePickerResponse) => {
      if (response.didCancel) {
        return;
      }
      if (response.errorCode === 'permission') {
        showCameraPermissionDenied();
        return;
      }
      if (response.errorCode) {
        setLocalPickerError(
          response.errorMessage ??
            'Không thể truy cập máy ảnh hoặc thư viện ảnh.',
        );
        return;
      }
      const asset = response.assets?.[0];
      if (!asset?.uri) {
        return;
      }
      setLocalPickerError(null);
      setNewPhotoUri(asset.uri);
      setNewAttachmentId(null);
      setFormError(null);
      registerPendingLocalUpload({
        localId: 'photo-comparison-screening-local',
        uri: asset.uri,
        fileName: asset.fileName ?? `lesion-${Date.now()}.jpg`,
        mimeType: asset.type ?? 'image/jpeg',
        sizeBytes: asset.fileSize ?? 0,
        params: { ...effectiveUploadParams },
      });
    },
    [effectiveUploadParams],
  );

  const handleLocalCameraPick = useCallback(async () => {
    if (!(await requestCameraAccess())) {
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
      handleLocalPickerResponse(response);
    } catch {
      setLocalPickerError('Không thể mở máy ảnh. Vui lòng thử lại.');
    }
  }, [handleLocalPickerResponse]);

  const handleLocalLibraryPick = useCallback(async () => {
    if (!(await requestLibraryAccess())) {
      return;
    }
    try {
      const response = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        assetRepresentationMode: 'compatible',
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.8,
      });
      handleLocalPickerResponse(response);
    } catch {
      setLocalPickerError('Không thể mở thư viện ảnh. Vui lòng thử lại.');
    }
  }, [handleLocalPickerResponse]);

  const handleSelectOutcome = (value: PhotoComparisonOutcome) => {
    setOutcome(value);
    setFormError(null);
  };

  const handleContinue = () => {
    const hasPrevious = Boolean(previousPhotoUri);
    const resolvedOutcome: PhotoComparisonOutcome | null =
      outcome ?? (hasPrevious ? null : 'unchanged');

    if (!resolvedOutcome) {
      setFormError(
        'Vui lòng chọn mức độ thay đổi của tổn thương hôm nay so với ảnh lần trước.',
      );
      return;
    }

    const templateId = route.params?.templateId?.trim() || undefined;
    const branchType = route.params?.branchType;
    const trimmedNote = note.trim();

    const photoComparison: PhotoComparisonDraft = {
      previousPhotoUri: previousPhotoUri ?? null,
      previousAttachmentId: previousAttachmentId ?? null,
      previousCapturedAt: previousCapturedAt ?? null,
      newPhotoUri: newPhotoUri ?? null,
      newAttachmentId: newAttachmentId ?? null,
      outcome: resolvedOutcome,
      ...(trimmedNote ? { note: trimmedNote } : {}),
      comparedAt: new Date().toISOString(),
    };

    try {
      if (userId) {
        patchScreeningDraft(userId, {
          photoComparison,
          branchType,
          templateId,
        });
      }
      setFormError(null);
    } catch {
      setFormError(
        'Không thể lưu tạm thông tin so sánh ảnh trên thiết bị. Vui lòng thử lại.',
      );
      return;
    }

    navigation.navigate('AllergyTriggerScreening', {
      templateId,
      branchType,
    });
  };

  const footerButton = (
    <Pressable
      testID="photo-comparison-continue-btn"
      accessibilityRole="button"
      onPress={handleContinue}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text style={styles.primaryButtonLabel}>Tiếp tục</Text>
    </Pressable>
  );

  return (
    <SlideFlowShell
      testID="photo-comparison-screening-screen"
      tone="teal"
      progress={0.75}
      eyebrow="ĐỐI CHIẾU ẢNH"
      badges={<SlidePillBadge label="MỚI" variant="new" />}
      title="So sánh với ảnh lần trước của bạn"
      footerExtra={footerButton}
    >
      <View style={styles.contentStack}>
        {isOffline ? (
          <SlideNoteCallout
            testID="photo-comparison-offline-notice"
            variant="sand"
            body="Đang ngoại tuyến. Bạn vẫn có thể chọn ảnh từ máy và tiếp tục sàng lọc."
          />
        ) : null}

        {historyNotice ? (
          <SlideNoteCallout
            testID="photo-comparison-history-notice"
            variant="sand"
            body={historyNotice}
          />
        ) : null}

        <PhotoComparisonCard
          previousPhotoUri={previousPhotoUri}
          previousCapturedAt={previousCapturedAt}
          newPhotoUri={newPhotoUri}
          historyPhotos={historyPhotos}
          isLoadingPrevious={isLoadingPrevious}
          onPressNewPhoto={() => setPickerModalVisible(true)}
        />

        <View testID="photo-comparison-outcome-card" style={styles.outcomeWrap}>
          <SlideNoteCallout
            variant="teal"
            body="Bạn thấy tổn thương hôm nay so với ảnh cũ thế nào?"
          />

          <View style={styles.optionsStack}>
            {OUTCOME_OPTIONS.map(option => (
              <SlideOptionCard
                key={option.value}
                testID={`photo-outcome-${option.value}`}
                label={option.label}
                selected={outcome === option.value}
                mode="single"
                tone="teal"
                hideIndicator
                dangerHighlight={option.dangerHighlight}
                onPress={() => handleSelectOutcome(option.value)}
              />
            ))}
          </View>

          {outcome === 'worsening_rapidly' ? (
            <SlideNoteCallout
              testID="photo-comparison-worsening-alert"
              variant="danger"
              body="Triệu chứng lan rộng hoặc nặng lên nhanh sẽ được ghi nhận để bước đánh giá nguy cơ cảnh báo sớm cho bạn."
            />
          ) : null}

          {showNoteInput ? (
            <View style={styles.noteWrap}>
              <Text style={styles.inputLabel}>GHI CHÚ THÊM (TÙY CHỌN)</Text>
              <TextInput
                testID="photo-comparison-note-input"
                value={note}
                onChangeText={setNote}
                placeholder="Ví dụ: Nốt sẩn nổi nhiều hơn ở cánh tay trái"
                placeholderTextColor={SLIDE_COLORS.textDisabled}
                multiline
                numberOfLines={3}
                style={styles.noteInput}
              />
            </View>
          ) : (
            <Pressable
              testID="photo-comparison-add-note-btn"
              accessibilityRole="button"
              onPress={() => setShowNoteInput(true)}
              style={({ pressed }) => [
                styles.addNoteLink,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.addNoteLinkText}>
                + Thêm ghi chú (tùy chọn)
              </Text>
            </Pressable>
          )}
        </View>

        {formError ? (
          <ErrorBanner
            testID="photo-comparison-form-error"
            message={formError}
          />
        ) : null}
      </View>

      <Modal
        visible={pickerModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalDismissArea}
            onPress={() => setPickerModalVisible(false)}
          />
          <View
            testID="photo-comparison-picker-card"
            style={[styles.modalSheet, modalSheetSafeStyle]}
          >
            <Text style={styles.modalTitle}>Chụp hoặc chọn ảnh hôm nay</Text>
            {activeRecordId ? (
              <MediaPickerStrip
                testID="photo-comparison-media-picker"
                label="Chụp hoặc chọn ảnh tổn thương hôm nay"
                maxFiles={1}
                uploadParams={uploadParams}
                isOffline={isOffline}
                onAttachmentsChange={atts => {
                  handleAttachmentsChange(atts);
                  setPickerModalVisible(false);
                }}
              />
            ) : (
              <View
                testID="photo-comparison-local-picker"
                style={styles.localPickerWrap}
              >
                {localPickerError ? (
                  <ErrorBanner
                    testID="photo-comparison-local-picker-error"
                    message={localPickerError}
                  />
                ) : null}
                <View style={styles.localPickerActions}>
                  <Pressable
                    testID="photo-comparison-local-camera-btn"
                    accessibilityRole="button"
                    onPress={() => {
                      handleLocalCameraPick();
                      setPickerModalVisible(false);
                    }}
                    style={({ pressed }) => [
                      styles.secondaryActionBtn,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.secondaryActionLabel}>Chụp ảnh</Text>
                  </Pressable>
                  <Pressable
                    testID="photo-comparison-local-library-btn"
                    accessibilityRole="button"
                    onPress={() => {
                      handleLocalLibraryPick();
                      setPickerModalVisible(false);
                    }}
                    style={({ pressed }) => [
                      styles.secondaryActionBtn,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.secondaryActionLabel}>
                      Chọn từ thư viện
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
            <Pressable
              testID="photo-comparison-picker-close-btn"
              accessibilityRole="button"
              onPress={() => setPickerModalVisible(false)}
              style={styles.modalCloseBtn}
            >
              <Text style={styles.modalCloseText}>Đóng</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  contentStack: {
    gap: 16,
    paddingBottom: 8,
  },
  pickerWrap: {
    gap: 10,
  },
  localPickerWrap: {
    gap: 10,
  },
  localPickerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.tealBorder,
    backgroundColor: SLIDE_COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryActionLabel: {
    color: SLIDE_COLORS.tealDark,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  outcomeWrap: {
    gap: 12,
  },
  optionsStack: {
    gap: 10,
  },
  noteWrap: {
    gap: 6,
    marginTop: 4,
  },
  inputLabel: {
    color: SLIDE_COLORS.textMuted,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    textTransform: 'uppercase',
  },
  noteInput: {
    minHeight: 84,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.text,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    textAlignVertical: 'top',
  },
  primaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonLabel: {
    color: SLIDE_COLORS.onSolid,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  pressed: {
    opacity: 0.85,
  },
  addNoteLink: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    paddingHorizontal: 12,
  },
  addNoteLinkText: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(22, 33, 31, 0.36)',
    justifyContent: 'flex-end',
  },
  modalDismissArea: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: SLIDE_COLORS.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 14,
  },
  modalTitle: {
    color: SLIDE_COLORS.text,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  modalCloseBtn: {
    minHeight: 44,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.sand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: SLIDE_COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
});
