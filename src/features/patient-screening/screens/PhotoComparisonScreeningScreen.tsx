import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  ErrorBanner,
  FormField,
  LargeButton,
  ScreenContainer,
  StatusBadge,
  WarmCard,
  type AppIconName,
} from '../../../core/ui';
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

export type PhotoComparisonScreeningScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'PhotoComparisonScreening'
>;

interface OutcomeOptionMeta {
  value: PhotoComparisonOutcome;
  label: string;
  description: string;
  icon: AppIconName;
}

const OUTCOME_OPTIONS: ReadonlyArray<OutcomeOptionMeta> = [
  {
    value: 'better',
    label: 'Đỡ hơn',
    description: 'Ít nốt hơn, bớt đỏ hoặc giảm ngứa rõ rệt',
    icon: 'check-circle',
  },
  {
    value: 'unchanged',
    label: 'Không thay đổi',
    description: 'Tình trạng tương tự ảnh lần trước',
    icon: 'clock',
  },
  {
    value: 'worsening_rapidly',
    label: 'Lan rộng / nặng lên nhanh',
    description: 'Nổi lan rộng, sưng nhiều hoặc tăng nặng nhanh',
    icon: 'alert-circle',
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
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);
  const userId = sessionUser?.id?.trim() ?? '';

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

  const uploadParams = useMemo(
    () => ({
      ...UPLOAD_PARAMS,
      ...(activeRecordId ? { record_id: activeRecordId } : {}),
    }),
    [activeRecordId],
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
        params: { ...UPLOAD_PARAMS },
      });
    },
    [],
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

  return (
    <ScreenContainer
      testID="photo-comparison-screening-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      <View style={styles.contentStack}>
        <WarmCard variant="summary" testID="photo-comparison-intro-card">
          <View style={styles.introHeaderRow}>
            <Text style={styles.eyebrow}>SÀNG LỌC BƯỚC 3.1</Text>
            <StatusBadge
              tone={newPhotoUri ? 'ok' : 'info'}
              label={newPhotoUri ? 'Đã có ảnh mới' : 'Tùy chọn ảnh'}
            />
          </View>
          <Text style={styles.title}>Chụp ảnh & so sánh diễn tiến</Text>
          <Text style={styles.subtitle}>
            Chụp nhanh tổn thương hôm nay để đối chiếu với ảnh lần trước và hỗ
            trợ bác sĩ đánh giá sớm.
          </Text>
        </WarmCard>

        {historyNotice ? (
          <AlertBox
            testID="photo-comparison-history-notice"
            tone={isOffline ? 'info' : 'warn'}
            message={historyNotice}
          />
        ) : null}

        <PhotoComparisonCard
          previousPhotoUri={previousPhotoUri}
          previousCapturedAt={previousCapturedAt}
          newPhotoUri={newPhotoUri}
          historyPhotos={historyPhotos}
          isLoadingPrevious={isLoadingPrevious}
        />

        <WarmCard testID="photo-comparison-picker-card">
          {activeRecordId ? (
            <MediaPickerStrip
              testID="photo-comparison-media-picker"
              label="Chụp hoặc chọn ảnh tổn thương hôm nay"
              maxFiles={1}
              uploadParams={uploadParams}
              isOffline={isOffline}
              onAttachmentsChange={handleAttachmentsChange}
            />
          ) : (
            <View
              testID="photo-comparison-local-picker"
              style={styles.localPickerWrap}
            >
              <Text style={styles.questionTitle}>
                Chụp hoặc chọn ảnh tổn thương hôm nay
              </Text>
              <AlertBox
                testID="photo-comparison-local-notice"
                tone="info"
                message={
                  newPhotoUri
                    ? 'Đã chọn — tự tải lên khi nộp hồ sơ.'
                    : 'Chưa có hồ sơ bệnh án hoạt động — ảnh sẽ được lưu tạm trên thiết bị để so sánh và tự tải lên khi nộp hồ sơ.'
                }
              />
              {localPickerError ? (
                <ErrorBanner
                  testID="photo-comparison-local-picker-error"
                  message={localPickerError}
                />
              ) : null}
              <View style={styles.localPickerActions}>
                <LargeButton
                  testID="photo-comparison-local-camera-btn"
                  label="Chụp ảnh"
                  variant="secondary"
                  onPress={handleLocalCameraPick}
                  style={styles.localPickerBtn}
                />
                <LargeButton
                  testID="photo-comparison-local-library-btn"
                  label="Chọn từ thư viện"
                  variant="secondary"
                  onPress={handleLocalLibraryPick}
                  style={styles.localPickerBtn}
                />
              </View>
            </View>
          )}
        </WarmCard>

        <WarmCard testID="photo-comparison-outcome-card">
          <Text style={styles.questionTitle}>
            Bạn thấy tổn thương hôm nay so với ảnh cũ thế nào?
          </Text>
          <Text style={styles.questionHint}>
            {previousPhotoUri
              ? 'Chọn 1 trong 3 mức độ phù hợp nhất hiện tại.'
              : 'Nếu đây là lần đầu lưu ảnh, bạn có thể để mặc định "Không thay đổi" và tiếp tục.'}
          </Text>

          <View style={styles.optionsStack}>
            {OUTCOME_OPTIONS.map(option => {
              const selected = outcome === option.value;
              const isDanger = option.value === 'worsening_rapidly';
              const isSuccess = option.value === 'better';

              const optionStyle = [
                styles.optionRow,
                selected && isDanger ? styles.optionSelectedDanger : null,
                selected && isSuccess ? styles.optionSelectedSuccess : null,
                selected && !isDanger && !isSuccess
                  ? styles.optionSelectedNeutral
                  : null,
              ];

              const iconColor = selected
                ? isDanger
                  ? theme.colors.danger
                  : isSuccess
                  ? theme.colors.success
                  : theme.colors.primary
                : theme.colors.textMuted;

              const labelStyle = [
                styles.optionLabel,
                selected && isDanger ? styles.optionLabelDanger : null,
                selected && isSuccess ? styles.optionLabelSuccess : null,
                selected && !isDanger && !isSuccess
                  ? styles.optionLabelNeutral
                  : null,
              ];

              return (
                <Pressable
                  key={option.value}
                  testID={`photo-outcome-${option.value}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => handleSelectOutcome(option.value)}
                  style={({ pressed }) => [
                    ...optionStyle,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <AppIcon name={option.icon} size={20} color={iconColor} />
                  <View style={styles.optionTextWrap}>
                    <Text style={labelStyle}>{option.label}</Text>
                    <Text style={styles.optionDescription}>
                      {option.description}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {outcome === 'worsening_rapidly' ? (
            <AlertBox
              testID="photo-comparison-worsening-alert"
              tone="warn"
              message="Triệu chứng lan rộng hoặc nặng lên nhanh sẽ được ghi nhận để bước đánh giá nguy cơ cảnh báo sớm cho bạn."
              style={styles.worseningAlert}
            />
          ) : null}

          <View style={styles.noteWrapper}>
            <FormField
              testID="photo-comparison-note-input"
              label="Ghi chú thêm (tùy chọn)"
              value={note}
              onChangeText={setNote}
              placeholder="Ví dụ: Nốt sẩn nổi nhiều hơn ở cánh tay trái"
              multiline
              numberOfLines={3}
            />
          </View>
        </WarmCard>

        <ErrorBanner testID="photo-comparison-form-error" message={formError} />

        <LargeButton
          testID="photo-comparison-continue-btn"
          label="Tiếp tục"
          onPress={handleContinue}
        />
      </View>
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    contentStack: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
    },
    introHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
    },
    eyebrow: {
      color: theme.colors.primary,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      letterSpacing: 0.6,
    },
    title: {
      color: theme.colors.text,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.xs,
    },
    subtitle: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    questionTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.xxs,
    },
    questionHint: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
      marginBottom: theme.spacing.md,
    },
    optionsStack: {
      gap: theme.spacing.sm,
    },
    optionRow: {
      minHeight: theme.touchTarget.button,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    optionSelectedSuccess: {
      borderColor: theme.colors.successBorder,
      backgroundColor: theme.colors.successSurface,
    },
    optionSelectedNeutral: {
      borderColor: theme.colors.primaryBorder,
      backgroundColor: theme.colors.primarySoft,
    },
    optionSelectedDanger: {
      borderColor: theme.colors.dangerBorder,
      backgroundColor: theme.colors.dangerSurface,
    },
    optionTextWrap: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    optionLabel: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    optionLabelSuccess: {
      color: theme.colors.success,
    },
    optionLabelNeutral: {
      color: theme.colors.primary,
    },
    optionLabelDanger: {
      color: theme.colors.danger,
    },
    optionDescription: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    worseningAlert: {
      marginTop: theme.spacing.md,
    },
    noteWrapper: {
      marginTop: theme.spacing.md,
    },
    pressed: {
      opacity: 0.85,
    },
    localPickerWrap: {
      gap: theme.spacing.sm,
    },
    localPickerActions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    localPickerBtn: {
      flex: 1,
    },
  });
}
