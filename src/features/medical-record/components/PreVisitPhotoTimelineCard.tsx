import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type {
  LesionEpisode,
  LesionPhoto,
} from '../../../contracts/lesion.contract';
import type { MediaAttachment } from '../../../contracts/media.contract';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  FilterChip,
  LargeButton,
  StatusBadge,
  WarmCard,
  formatDisplayDate,
} from '../../../core/ui';
import {
  listLesionEpisodes,
  listLesionLocationsByEpisode,
  listLesionPhotosByLocation,
} from '../../lesion/api/lesionRepository';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';

export const PREVISIT_LESION_TYPES = [
  { value: 'wheal', label: 'Sẩn phù' },
  { value: 'angioedema', label: 'Phù mạch' },
  { value: 'other', label: 'Khác' },
] as const;

export type PreVisitLesionType =
  (typeof PREVISIT_LESION_TYPES)[number]['value'];

export const PREVISIT_PHOTO_TIMELINE_QUERY_KEY = (
  medicalRecordId: string | null | undefined,
  maxEpisodes: number,
) => ['pre-visit-photo-timeline', medicalRecordId ?? 'all', maxEpisodes] as const;

export interface PreVisitTimelinePhoto extends LesionPhoto {
  bodyPart: string;
}

export interface PreVisitEpisodeGroup {
  episode: LesionEpisode;
  photos: PreVisitTimelinePhoto[];
}

export interface PreVisitPhotoTimelineCardProps {
  medicalRecordId?: string | null;
  isOffline?: boolean;
  readOnly?: boolean;
  maxEpisodes?: number;
  onLesionTypeChange?: (type: PreVisitLesionType) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_MAX_EPISODES = 3;

async function fetchEpisodePhotoGroups(
  medicalRecordId: string | null | undefined,
  maxEpisodes: number,
): Promise<PreVisitEpisodeGroup[]> {
  const response = await listLesionEpisodes({
    ...(medicalRecordId ? { medical_record_id: medicalRecordId } : {}),
    page: 1,
    limit: maxEpisodes,
  });

  const recentEpisodes = response.items.slice(0, maxEpisodes);
  if (recentEpisodes.length === 0) {
    return [];
  }

  const groups = await Promise.all(
    recentEpisodes.map(async (episode): Promise<PreVisitEpisodeGroup> => {
      const locations = await listLesionLocationsByEpisode(episode.id);
      const photoLists = await Promise.all(
        locations.map(async location => {
          const photos = await listLesionPhotosByLocation(location.id, {
            episodeId: episode.id,
          });
          return photos.map(photo => ({
            ...photo,
            bodyPart: location.body_part,
          }));
        }),
      );
      const photos = photoLists.reduce<PreVisitTimelinePhoto[]>(
        (acc, list) => acc.concat(list),
        [],
      );
      return { episode, photos };
    }),
  );

  return groups;
}

function getBodyPartLabel(bodyPart: string): string {
  const map: Record<string, string> = {
    left_arm: 'Tay trái',
    right_arm: 'Tay phải',
    left_leg: 'Chân trái',
    right_leg: 'Chân phải',
    face: 'Mặt',
    neck: 'Cổ',
    chest: 'Ngực',
    back: 'Lưng',
    abdomen: 'Bụng',
  };
  return map[bodyPart] ?? bodyPart;
}

/**
 * Slide 15 (B.10): Displays lesion photos grouped by recent episode/visit,
 * allows selecting current lesion type, and adding new visit photos via
 * `MediaPickerStrip` without ever blocking B.9 report submission.
 */
export function PreVisitPhotoTimelineCard({
  medicalRecordId,
  isOffline = false,
  readOnly = false,
  maxEpisodes = DEFAULT_MAX_EPISODES,
  onLesionTypeChange,
  testID = 'previsit-photo-timeline-card',
  style,
}: PreVisitPhotoTimelineCardProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [selectedLesionType, setSelectedLesionType] =
    useState<PreVisitLesionType>('wheal');
  const [showPicker, setShowPicker] = useState(false);
  const [uploadedAttachments, setUploadedAttachments] = useState<
    MediaAttachment[]
  >([]);

  const timelineQuery = useQuery<PreVisitEpisodeGroup[]>({
    queryKey: PREVISIT_PHOTO_TIMELINE_QUERY_KEY(medicalRecordId, maxEpisodes),
    queryFn: () => fetchEpisodePhotoGroups(medicalRecordId, maxEpisodes),
    retry: false,
    enabled: !isOffline,
  });

  const groups = useMemo(() => timelineQuery.data ?? [], [timelineQuery.data]);
  const totalPhotos = useMemo(
    () => groups.reduce((sum, group) => sum + group.photos.length, 0),
    [groups],
  );

  const selectedTypeLabel =
    PREVISIT_LESION_TYPES.find(item => item.value === selectedLesionType)
      ?.label ?? 'Sẩn phù';

  const handleSelectLesionType = (type: PreVisitLesionType) => {
    setSelectedLesionType(type);
    onLesionTypeChange?.(type);
  };

  return (
    <WarmCard testID={testID} style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWithIcon}>
          <AppIcon name="image" size={theme.icon.md} color={theme.colors.primary} />
          <Text style={styles.title}>
            Thư viện ảnh tổn thương (B.10)
          </Text>
        </View>
        <StatusBadge
          testID="previsit-photo-count-badge"
          label={`${totalPhotos} ảnh`}
          tone={totalPhotos > 0 ? 'info' : 'neutral'}
        />
      </View>

      <Text style={styles.subtitle}>
        Ảnh tổn thương theo các đợt gần đây giúp bác sĩ so sánh diễn tiến trước
        buổi tái khám.
      </Text>

      <View style={styles.lesionTypeSection}>
        <Text style={styles.sectionLabel}>Loại tổn thương hiện tại</Text>
        <View style={styles.chipWrap}>
          {PREVISIT_LESION_TYPES.map(option => (
            <FilterChip
              key={option.value}
              testID={`previsit-lesion-type-${option.value}`}
              label={option.label}
              tone="teal"
              selected={selectedLesionType === option.value}
              disabled={readOnly}
              onPress={() => handleSelectLesionType(option.value)}
            />
          ))}
        </View>
      </View>

      {isOffline && groups.length === 0 ? (
        <AlertBox
          testID="previsit-photo-offline-notice"
          tone="info"
          message="Đang ngoại tuyến — không thể tải ảnh tổn thương lúc này. Bạn vẫn có thể tiếp tục hoàn thiện báo cáo B.9."
          style={styles.noticeBox}
        />
      ) : timelineQuery.isLoading ? (
        <View
          testID="previsit-photo-timeline-loading"
          style={styles.loadingWrap}
        >
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Đang tải thư viện ảnh...</Text>
        </View>
      ) : timelineQuery.isError ? (
        <View testID="previsit-photo-timeline-error" style={styles.errorWrap}>
          <AlertBox
            tone="warn"
            message="Không thể tải thư viện ảnh tổn thương lúc này. Lỗi tải ảnh sẽ không chặn việc gửi báo cáo B.9."
          />
          {!isOffline ? (
            <LargeButton
              testID="previsit-photo-retry-btn"
              label="Thử tải lại ảnh"
              variant="outline"
              size="compact"
              onPress={() => {
                timelineQuery.refetch().catch(() => undefined);
              }}
              style={styles.retryButton}
            />
          ) : null}
        </View>
      ) : totalPhotos === 0 ? (
        <View testID="previsit-photo-timeline-empty" style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Chưa có ảnh tổn thương nào trong các lần khám gần đây.
          </Text>
        </View>
      ) : (
        <View
          testID="previsit-photo-timeline-groups"
          style={styles.groupsContainer}
        >
          {groups.map(group => {
            if (group.photos.length === 0) {
              return null;
            }
            const episodeDate = formatDisplayDate(group.episode.occurred_at);
            return (
              <View
                key={group.episode.id}
                testID={`previsit-photo-group-${group.episode.id}`}
                style={styles.groupBlock}
              >
                <View style={styles.groupHeader}>
                  <View style={styles.groupHeaderText}>
                    <Text style={styles.groupTitle} numberOfLines={1}>
                      {group.episode.name}
                    </Text>
                    <Text style={styles.groupDate}>
                      {episodeDate || group.episode.occurred_at}
                    </Text>
                  </View>
                  <StatusBadge
                    tone="neutral"
                    label={`${group.photos.length} ảnh`}
                  />
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.photoRow}
                >
                  {group.photos.map(photo => {
                    const uri =
                      photo.annotated_url ?? photo.attachment?.file_url ?? '';
                    const takenDate = formatDisplayDate(photo.taken_at);
                    return (
                      <View
                        key={photo.id}
                        testID={`previsit-photo-item-${photo.id}`}
                        style={styles.photoCard}
                      >
                        {uri ? (
                          <Image
                            source={{ uri }}
                            style={styles.thumbnail}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.thumbnailPlaceholder}>
                            <AppIcon
                              name="image"
                              size={theme.icon.md}
                              color={theme.colors.textMuted}
                            />
                          </View>
                        )}
                        <Text style={styles.photoLocation} numberOfLines={1}>
                          {getBodyPartLabel(photo.bodyPart)}
                        </Text>
                        <Text style={styles.photoDate} numberOfLines={1}>
                          {takenDate || photo.taken_at}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            );
          })}
        </View>
      )}

      <LargeButton
        testID="previsit-add-photo-btn"
        label={
          showPicker
            ? 'Ẩn khu vực thêm ảnh'
            : '+ Thêm ảnh cho lần khám này'
        }
        variant={showPicker ? 'outline' : 'secondary'}
        size="compact"
        disabled={readOnly || isOffline}
        onPress={() => setShowPicker(prev => !prev)}
        style={styles.addPhotoButton}
      />

      {showPicker ? (
        <View style={styles.pickerWrap}>
          <MediaPickerStrip
            testID="previsit-media-picker-strip"
            label={`Ảnh mới — ${selectedTypeLabel}`}
            uploadParams={{
              ...(medicalRecordId
                ? {
                    record_id: medicalRecordId,
                    medical_record_id: medicalRecordId,
                  }
                : {}),
              category: 'lesion',
              media_type: 'image',
              purpose_category: 'lesion_photo',
            }}
            disabled={readOnly}
            isOffline={isOffline}
            onAttachmentsChange={setUploadedAttachments}
          />
          {uploadedAttachments.length > 0 ? (
            <AlertBox
              testID="previsit-uploaded-notice"
              tone="success"
              message={`Đã tải lên ${uploadedAttachments.length} ảnh mới (${selectedTypeLabel}) cho lần khám này.`}
              style={styles.uploadedNotice}
            />
          ) : null}
        </View>
      ) : null}
    </WarmCard>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    card: {
      marginBottom: theme.spacing.sm,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    titleWithIcon: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flex: 1,
    },
    title: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    subtitle: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
    lesionTypeSection: {
      marginTop: theme.spacing.sm,
    },
    sectionLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
      marginBottom: theme.spacing.xs,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
      paddingTop: 2,
      paddingBottom: 4,
    },
    noticeBox: {
      marginTop: theme.spacing.sm,
    },
    loadingWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
    },
    loadingText: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    errorWrap: {
      marginTop: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    retryButton: {
      alignSelf: 'flex-start',
    },
    emptyBox: {
      marginTop: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.sm,
      backgroundColor: theme.colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
    },
    emptyText: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      fontFamily: theme.typography.fontFamily.regular,
      fontStyle: 'italic',
    },
    groupsContainer: {
      marginTop: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    groupBlock: {
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceSubtle,
      padding: theme.spacing.sm,
    },
    groupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.xs,
    },
    groupHeaderText: {
      flex: 1,
    },
    groupTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption + 2,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      paddingBottom: 1,
    },
    groupDate: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    photoRow: {
      gap: theme.spacing.xs,
      paddingTop: 2,
      paddingBottom: 6,
    },
    photoCard: {
      width: 112,
      borderRadius: theme.radii.sm,
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
      backgroundColor: theme.colors.surface,
      padding: 6,
      paddingBottom: 8,
    },
    thumbnail: {
      width: '100%',
      height: 80,
      borderRadius: theme.radii.sm,
      marginBottom: 4,
    },
    thumbnailPlaceholder: {
      width: '100%',
      height: 80,
      borderRadius: theme.radii.sm,
      backgroundColor: theme.colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    photoLocation: {
      color: theme.colors.text,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    photoDate: {
      color: theme.colors.textMuted,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 2,
      fontFamily: theme.typography.fontFamily.regular,
    },
    addPhotoButton: {
      marginTop: theme.spacing.sm,
    },
    pickerWrap: {
      marginTop: theme.spacing.sm,
    },
    uploadedNotice: {
      marginTop: theme.spacing.xs,
    },
  });
}
