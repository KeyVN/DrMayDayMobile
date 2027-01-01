import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LESION_MILESTONES,
  type AiPredictPort,
  type LesionMilestone,
} from '../../../contracts/lesion.contract';
import type { MediaUploadParams } from '../../../contracts/media.contract';
import { isMockEnabled } from '../../../core/config/mockConfig';
import type { LesionStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AppIcon,
  DatePickerField,
  ErrorBanner,
  FormField,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StateView,
  WarmCard,
} from '../../../core/ui';
import { AiPredictResultPanel } from '../../ai-predict/components/AiPredictResultPanel';
import { useAiPredict } from '../../ai-predict/hooks/useAiPredict';
import { resolveActiveRecordIdFromServer } from '../../media/api/mediaRepository';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import { useMediaUploadQueue } from '../../media/hooks/useMediaUploadQueue';
import {
  createLesionPhoto,
  deleteLesionPhoto,
  getLesionEpisode,
  LESION_QUERY_KEYS,
  listLesionPhotosByLocation,
} from '../api/lesionRepository';
import { LesionProgressGallery } from '../components/LesionProgressGallery';
import { validateLesionPhotoInput } from '../utils/lesionValidator';

const MILESTONE_LABELS: Record<LesionMilestone, string> = {
  start: 'Khởi phát',
  peak: 'Đỉnh điểm',
  normal: 'Hồi phục',
};

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function formatDisplayDateTime(isoValue: string): string {
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) {
    return isoValue;
  }
  return `${pad2(parsed.getDate())}/${pad2(
    parsed.getMonth() + 1,
  )}/${parsed.getFullYear()} · ${pad2(parsed.getHours())}:${pad2(
    parsed.getMinutes(),
  )}`;
}

export interface LesionPhotoScreenProps
  extends Partial<NativeStackScreenProps<LesionStackParamList, 'LesionPhoto'>> {
  locationId?: string;
  episodeId?: string;
  medicalRecordId?: string;
  readOnly?: boolean;
  /**
   * Seam for Wave 3 `EPIC-09b` to plug in `useAiPredict` without modifying
   * Lesion flow contracts.
   */
  aiPredictPort?: AiPredictPort;
}

export function LesionPhotoScreen({
  route,
  locationId: propLocationId,
  episodeId: propEpisodeId,
  medicalRecordId: propMedicalRecordId,
  readOnly = false,
  aiPredictPort,
}: LesionPhotoScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const locationId = route?.params?.locationId ?? propLocationId ?? 'loc-001';
  const episodeId = route?.params?.episodeId ?? propEpisodeId;
  const explicitRecordId = propMedicalRecordId?.trim() || '';

  const episodeQuery = useQuery({
    queryKey: LESION_QUERY_KEYS.episode(episodeId ?? ''),
    queryFn: () => getLesionEpisode(episodeId!),
    enabled: Boolean(episodeId) && !explicitRecordId,
  });

  const episodeRecordId = episodeQuery.data?.medical_record_id?.trim() || '';
  const shouldResolveLiveRecordId =
    !explicitRecordId && !episodeRecordId && !isMockEnabled('lesion');

  const eligibilityQuery = useQuery({
    queryKey: ['lesion', 'photo-active-record-id'],
    queryFn: () => resolveActiveRecordIdFromServer(),
    enabled: shouldResolveLiveRecordId,
  });

  const resolvedLiveRecordId = eligibilityQuery.data?.trim() ?? '';

  const resolvedRecordId =
    explicitRecordId ||
    episodeRecordId ||
    (isMockEnabled('lesion') ? 'mr-active-001' : resolvedLiveRecordId);

  const uploadParams = useMemo<MediaUploadParams>(
    () => ({
      category: 'lesion',
      media_type: 'image',
      purpose_category: 'lesion_photo',
      ...(resolvedRecordId ? { record_id: resolvedRecordId } : {}),
    }),
    [resolvedRecordId],
  );

  const uploadQueue = useMediaUploadQueue({
    maxFiles: 1,
    uploadParams,
    isOfflineOverride: isOffline,
  });

  const [milestone, setMilestone] = useState<LesionMilestone>('start');
  const [takenAt, setTakenAt] = useState(() => new Date().toISOString());
  const [itchScore, setItchScore] = useState('5');
  const [painScore, setPainScore] = useState('2');
  const [burnScore, setBurnScore] = useState('3');
  const [hivesCount, setHivesCount] = useState('');
  const [localAuas, setLocalAuas] = useState('');
  const [annotatedUrl, setAnnotatedUrl] = useState<string | null>(null);
  const [aiStatusMessage, setAiStatusMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const aiPredict = useAiPredict({ client: aiPredictPort });

  const photosQuery = useQuery({
    queryKey: LESION_QUERY_KEYS.photos(locationId),
    queryFn: () => listLesionPhotosByLocation(locationId),
  });

  const uploadedAttachment = uploadQueue.uploadedAttachments[0];
  const uploadedLocalUri = uploadQueue.items.find(
    item => item.status === 'uploaded',
  )?.uri;

  const handleRunAiPredict = async () => {
    if (!uploadedLocalUri) {
      return;
    }
    setAiStatusMessage(null);
    const predicted = await aiPredict.predict(uploadedLocalUri);
    if (predicted) {
      setHivesCount(String(predicted.hives_count));
      setLocalAuas(String(predicted.local_auas));
      setAnnotatedUrl(predicted.annotated_url ?? null);
      setAiStatusMessage(
        `AI gợi ý: ${predicted.hives_count} nốt sẩn • AUAS cục bộ: ${predicted.local_auas}`,
      );
    } else {
      setAiStatusMessage(
        'Dịch vụ AI tạm thời không phản hồi. Bạn vẫn có thể tự nhập số nốt sẩn và lưu ảnh bình thường.',
      );
    }
  };

  const handleHivesCountChange = (text: string) => {
    setHivesCount(text);
    if (aiPredict.status === 'success' || aiPredict.isManualOverride) {
      const trimmed = text.trim();
      const parsed = trimmed === '' ? null : Number(trimmed);
      aiPredict.setManualOverride({
        hives_count: parsed !== null && Number.isFinite(parsed) ? parsed : null,
      });
    }
  };

  const handleLocalAuasChange = (text: string) => {
    setLocalAuas(text);
    if (aiPredict.status === 'success' || aiPredict.isManualOverride) {
      const trimmed = text.trim();
      const parsed = trimmed === '' ? null : Number(trimmed);
      aiPredict.setManualOverride({
        local_auas: parsed !== null && Number.isFinite(parsed) ? parsed : null,
      });
    }
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const validation = validateLesionPhotoInput({
        location_id: locationId,
        attachment_id: uploadedAttachment?.id ?? '',
        milestone,
        taken_at: takenAt,
        itch_score: itchScore,
        pain_score: painScore,
        burn_score: burnScore,
        hives_count: hivesCount,
        local_auas: localAuas,
        annotated_url: annotatedUrl,
      });

      if (!validation.valid || !validation.data) {
        setFieldErrors(validation.errors);
        throw new Error(
          validation.errors.attachment_id ??
            'Vui lòng kiểm tra lại thông tin ảnh tổn thương.',
        );
      }

      setFieldErrors({});
      return createLesionPhoto({
        ...validation.data,
        ...(episodeId ? { episode_id: episodeId } : {}),
        photo_url: annotatedUrl ?? uploadedAttachment?.file_url ?? null,
      });
    },
    onSuccess: () => {
      setSubmitError(null);
      uploadQueue.clearQueue();
      setHivesCount('');
      setLocalAuas('');
      setAnnotatedUrl(null);
      setAiStatusMessage(null);
      aiPredict.reset();
      queryClient.invalidateQueries({
        queryKey: LESION_QUERY_KEYS.photos(locationId),
      });
    },
    onError: error => {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Không thể lưu ảnh tổn thương. Vui lòng thử lại.',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (photoId: string) => deleteLesionPhoto(photoId),
    onSuccess: () => {
      setSubmitError(null);
      queryClient.invalidateQueries({
        queryKey: LESION_QUERY_KEYS.photos(locationId),
      });
    },
    onError: error => {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Không thể xóa ảnh tổn thương. Vui lòng thử lại.',
      );
    },
  });

  return (
    <ScreenContainer testID="lesion-photo-screen" edges={['left', 'right']}>
      {!readOnly ? (
        <WarmCard style={{ marginBottom: theme.spacing.lg }}>
          <ErrorBanner
            testID="lesion-photo-submit-error"
            message={submitError}
            style={{ marginBottom: theme.spacing.sm }}
          />

          <MediaPickerStrip
            testID="lesion-photo-media-picker"
            label="Ảnh tổn thương (bước 1: tải ảnh lên)"
            maxFiles={1}
            uploadParams={uploadParams}
            queue={uploadQueue}
            isOffline={isOffline}
            style={{ marginBottom: theme.spacing.md }}
          />

          {fieldErrors.attachment_id ? (
            <Text
              testID="lesion-photo-attachment-error"
              accessibilityRole="alert"
              style={{
                color: theme.colors.danger,
                fontSize: theme.typography.caption,
                fontFamily: theme.typography.fontFamily.medium,
                marginBottom: theme.spacing.sm,
              }}
            >
              {fieldErrors.attachment_id}
            </Text>
          ) : null}

          {uploadedLocalUri ? (
            <View
              style={{ marginBottom: theme.spacing.md, gap: theme.spacing.sm }}
            >
              <LargeButton
                testID="lesion-photo-ai-predict-btn"
                label="Phân tích AI (Gợi ý số nốt sẩn)"
                variant="secondary"
                loading={aiPredict.status === 'predicting'}
                disabled={aiPredict.status === 'predicting' || isOffline}
                onPress={handleRunAiPredict}
              />
              <AiPredictResultPanel
                testID="ai-predict-result-panel"
                status={aiPredict.status}
                result={aiPredict.result}
                hivesCount={aiPredict.hivesCount}
                localAuas={aiPredict.localAuas}
                isManualOverride={aiPredict.isManualOverride}
                fallbackMessage={aiPredict.fallbackMessage}
                onRetry={isOffline ? undefined : handleRunAiPredict}
              />
              {aiStatusMessage ? (
                <Text
                  testID="lesion-photo-ai-status"
                  style={{
                    color:
                      aiPredict.status === 'success'
                        ? theme.colors.primary
                        : theme.colors.warningText,
                    fontSize: theme.typography.caption,
                    fontFamily: theme.typography.fontFamily.medium,
                  }}
                >
                  {aiStatusMessage}
                </Text>
              ) : null}
            </View>
          ) : null}

          <Text
            style={[
              styles.sectionLabel,
              {
                color: theme.colors.text,
                fontSize: theme.typography.label,
                fontFamily: theme.typography.fontFamily.semibold,
              },
            ]}
          >
            Mốc tiến triển
          </Text>
          <View style={[styles.milestoneRow, { gap: theme.spacing.xs }]}>
            {LESION_MILESTONES.map(item => {
              const isSelected = milestone === item;
              return (
                <Pressable
                  key={item}
                  testID={`lesion-milestone-chip-${item}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Mốc ${MILESTONE_LABELS[item]}`}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setMilestone(item)}
                  style={({ pressed }) => [
                    styles.milestoneChip,
                    {
                      minHeight: theme.touchTarget.button,
                      borderColor: isSelected
                        ? theme.colors.primary
                        : theme.colors.border,
                      backgroundColor: isSelected
                        ? theme.colors.primarySoft
                        : theme.colors.surface,
                      borderRadius: theme.radii.md,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.milestoneChipText,
                      {
                        color: isSelected
                          ? theme.colors.primary
                          : theme.colors.text,
                        fontSize: theme.typography.caption,
                        fontFamily: isSelected
                          ? theme.typography.fontFamily.bold
                          : theme.typography.fontFamily.medium,
                      },
                    ]}
                  >
                    {MILESTONE_LABELS[item]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <DatePickerField
            testID="lesion-photo-taken-at-input"
            label="Thời điểm chụp"
            required
            valueMode="iso"
            value={takenAt}
            onChange={setTakenAt}
            helperText={`Thời điểm đã lưu: ${formatDisplayDateTime(takenAt)}`}
            errorMessage={fieldErrors.taken_at}
            rightAccessory={
              <Pressable
                testID="lesion-photo-taken-at-now-btn"
                accessibilityRole="button"
                accessibilityLabel="Cập nhật thời điểm chụp hiện tại"
                onPress={() => setTakenAt(new Date().toISOString())}
                style={[
                  styles.nowButton,
                  {
                    backgroundColor: theme.colors.primarySoft,
                    borderRadius: theme.radii.sm,
                    paddingHorizontal: theme.spacing.sm,
                    paddingVertical: theme.spacing.xs,
                  },
                ]}
              >
                <AppIcon
                  name="calendar"
                  size={theme.icon.sm}
                  color={theme.colors.primary}
                />
                <Text
                  style={[
                    styles.nowButtonText,
                    {
                      color: theme.colors.primary,
                      fontSize: theme.typography.caption,
                      fontFamily: theme.typography.fontFamily.bold,
                    },
                  ]}
                >
                  Hiện tại
                </Text>
              </Pressable>
            }
            containerStyle={{ marginBottom: theme.spacing.sm }}
          />

          <View style={[styles.scoreRow, { gap: theme.spacing.sm }]}>
            <FormField
              testID="lesion-photo-itch-input"
              label="Ngứa (0–10)"
              required
              keyboardType="numeric"
              value={itchScore}
              onChangeText={setItchScore}
              errorMessage={fieldErrors.itch_score}
              containerStyle={[
                styles.scoreField,
                { marginBottom: theme.spacing.sm },
              ]}
            />

            <FormField
              testID="lesion-photo-pain-input"
              label="Đau (0–10)"
              required
              keyboardType="numeric"
              value={painScore}
              onChangeText={setPainScore}
              errorMessage={fieldErrors.pain_score}
              containerStyle={[
                styles.scoreField,
                { marginBottom: theme.spacing.sm },
              ]}
            />

            <FormField
              testID="lesion-photo-burn-input"
              label="Rát (0–10)"
              required
              keyboardType="numeric"
              value={burnScore}
              onChangeText={setBurnScore}
              errorMessage={fieldErrors.burn_score}
              containerStyle={[
                styles.scoreField,
                { marginBottom: theme.spacing.sm },
              ]}
            />
          </View>

          <FormField
            testID="lesion-photo-hives-input"
            label="Số nốt sẩn (tùy chọn)"
            keyboardType="numeric"
            value={hivesCount}
            onChangeText={handleHivesCountChange}
            errorMessage={fieldErrors.hives_count}
            containerStyle={{ marginBottom: theme.spacing.sm }}
          />

          <FormField
            testID="lesion-photo-auas-input"
            label="Chỉ số AUAS cục bộ (tùy chọn)"
            keyboardType="numeric"
            value={localAuas}
            onChangeText={handleLocalAuasChange}
            errorMessage={fieldErrors.local_auas}
            containerStyle={{ marginBottom: theme.spacing.md }}
          />

          <LargeButton
            testID="lesion-photo-submit-btn"
            label="Lưu ảnh tổn thương"
            loading={createMutation.isPending}
            disabled={isOffline || createMutation.isPending}
            onPress={() => createMutation.mutate()}
          />
        </WarmCard>
      ) : null}

      <SectionHeader
        title="Tiến triển qua 3 mốc"
        style={{ marginBottom: theme.spacing.sm }}
      />

      {photosQuery.isLoading ? (
        <StateView status="loading" loadingMessage="Đang tải ảnh..." />
      ) : photosQuery.isError ? (
        <StateView
          status="error"
          errorMessage="Không thể tải danh sách ảnh."
          onRetry={() => photosQuery.refetch()}
        />
      ) : (
        <LesionProgressGallery
          photos={photosQuery.data ?? []}
          readOnly={readOnly || isOffline}
          onAddPhotoForMilestone={selectedMilestone => {
            setMilestone(selectedMilestone);
          }}
          onDeletePhoto={photoId => deleteMutation.mutate(photoId)}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontWeight: '600',
    marginBottom: 8,
  },
  milestoneRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  milestoneChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  milestoneChipText: {
    fontWeight: '700',
  },
  nowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  nowButtonText: {
    fontWeight: '700',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  scoreField: {
    flex: 1,
  },
});
