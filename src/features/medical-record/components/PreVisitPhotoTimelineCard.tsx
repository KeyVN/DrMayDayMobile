import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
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
import { AppIcon, formatDisplayDate } from '../../../core/ui';
import {
  listLesionEpisodes,
  listLesionLocationsByEpisode,
  listLesionPhotosByLocation,
} from '../../lesion/api/lesionRepository';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideDashedButton,
  SlideNoteCallout,
} from '../../patient-screening/ui';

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
) =>
  ['pre-visit-photo-timeline', medicalRecordId ?? 'all', maxEpisodes] as const;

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

export async function fetchEpisodePhotoGroups(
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

  const groupResults = await Promise.allSettled(
    recentEpisodes.map(async (episode): Promise<PreVisitEpisodeGroup> => {
      const locations = await listLesionLocationsByEpisode(episode.id);
      const photoResults = await Promise.allSettled(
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
      const photos = photoResults.reduce<PreVisitTimelinePhoto[]>(
        (acc, res) =>
          res.status === 'fulfilled' ? acc.concat(res.value) : acc,
        [],
      );
      return { episode, photos };
    }),
  );

  return groupResults.reduce<PreVisitEpisodeGroup[]>(
    (acc, res) => (res.status === 'fulfilled' ? acc.concat(res.value) : acc),
    [],
  );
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
 * Slide 15 (B.10): Flat ink-toned lesion photo timeline grouped by visit/episode,
 * with 3-option lesion type chips (`Sẩn phù | Phù mạch | Khác`) and dashed
 * `+ Thêm ảnh cho lần khám này` trigger reusing `MediaPickerStrip`.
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
  const [selectedLesionType, setSelectedLesionType] =
    useState<PreVisitLesionType>('wheal');
  const [hasExplicitLesionType, setHasExplicitLesionType] = useState(false);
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
  const nonEmptyGroups = useMemo(
    () => groups.filter(group => group.photos.length > 0),
    [groups],
  );
  const totalPhotos = useMemo(
    () => nonEmptyGroups.reduce((sum, group) => sum + group.photos.length, 0),
    [nonEmptyGroups],
  );

  const selectedTypeLabel =
    PREVISIT_LESION_TYPES.find(item => item.value === selectedLesionType)
      ?.label ?? 'Sẩn phù';

  const handleSelectLesionType = (type: PreVisitLesionType) => {
    setSelectedLesionType(type);
    setHasExplicitLesionType(true);
    onLesionTypeChange?.(type);
  };

  const currentVisitIndex = nonEmptyGroups.length + 1;
  const currentVisitSubtitle =
    uploadedAttachments.length > 0
      ? `${selectedTypeLabel} · ${uploadedAttachments.length} ảnh mới`
      : hasExplicitLesionType
      ? `${selectedTypeLabel} · chưa thêm ảnh`
      : 'Chưa chọn loại tổn thương';

  return (
    <View testID={testID} style={[styles.root, style]}>
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>Dòng thời gian theo lần khám</Text>
        <View
          testID="previsit-photo-count-badge"
          style={
            totalPhotos > 0 ? styles.countPillActive : styles.countPillNeutral
          }
        >
          <Text
            style={
              totalPhotos > 0
                ? styles.countPillTextActive
                : styles.countPillTextNeutral
            }
          >
            {`${totalPhotos} ảnh`}
          </Text>
        </View>
      </View>

      {isOffline && nonEmptyGroups.length === 0 ? (
        <SlideNoteCallout
          testID="previsit-photo-offline-notice"
          variant="sand"
          body="Đang ngoại tuyến — không thể tải ảnh tổn thương lúc này. Bạn vẫn có thể tiếp tục hoàn thiện báo cáo B.9."
        />
      ) : timelineQuery.isLoading ? (
        <View
          testID="previsit-photo-timeline-loading"
          style={styles.loadingWrap}
        >
          <ActivityIndicator size="small" color={SLIDE_COLORS.ink} />
          <Text style={styles.loadingText}>Đang tải thư viện ảnh...</Text>
        </View>
      ) : timelineQuery.isError ? (
        <View testID="previsit-photo-timeline-error" style={styles.errorWrap}>
          <SlideNoteCallout
            variant="danger"
            body="Không thể tải thư viện ảnh tổn thương lúc này. Lỗi tải ảnh sẽ không chặn việc gửi báo cáo B.9."
          />
          {!isOffline ? (
            <Pressable
              testID="previsit-photo-retry-btn"
              accessibilityRole="button"
              onPress={() => {
                timelineQuery.refetch().catch(() => undefined);
              }}
              style={({ pressed }) => [
                styles.retryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.retryButtonText}>Thử tải lại ảnh</Text>
            </Pressable>
          ) : null}
        </View>
      ) : totalPhotos === 0 ? (
        <View testID="previsit-photo-timeline-empty" style={styles.emptyBox}>
          <View style={styles.emptyThumb} />
          <View style={styles.emptyTextCol}>
            <Text style={styles.visitTitle}>Lần khám 1 · hôm nay</Text>
            <Text style={styles.emptyText}>
              Chưa có ảnh tổn thương nào trong các lần khám gần đây.
            </Text>
          </View>
        </View>
      ) : (
        <View
          testID="previsit-photo-timeline-groups"
          style={styles.groupsContainer}
        >
          {nonEmptyGroups.map((group, idx) => {
            const episodeDate = formatDisplayDate(group.episode.occurred_at);
            const firstPhoto = group.photos[0];
            const firstUri =
              firstPhoto?.annotated_url ??
              firstPhoto?.attachment?.file_url ??
              '';
            const bodyPartsSummary = Array.from(
              new Set(
                group.photos.map(photo => getBodyPartLabel(photo.bodyPart)),
              ),
            ).join(', ');
            const visitHeading = `Lần khám ${idx + 1}${
              episodeDate ? ` · ${episodeDate}` : ''
            }`;

            return (
              <View
                key={group.episode.id}
                testID={`previsit-photo-group-${group.episode.id}`}
                style={styles.visitCard}
              >
                <View style={styles.visitSummaryRow}>
                  {firstUri ? (
                    <Image
                      source={{ uri: firstUri }}
                      style={styles.visitThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.visitThumbPlaceholder}>
                      <AppIcon
                        name="image"
                        size={18}
                        color={SLIDE_COLORS.textMuted}
                      />
                    </View>
                  )}

                  <View style={styles.visitTextCol}>
                    <Text style={styles.visitTitle} numberOfLines={1}>
                      {visitHeading}
                    </Text>
                    <Text style={styles.visitMeta} numberOfLines={1}>
                      {`${group.episode.name}${
                        bodyPartsSummary ? ` · ${bodyPartsSummary}` : ''
                      }`}
                    </Text>
                  </View>

                  <Text style={styles.visitPhotoCount}>
                    {`${group.photos.length} ảnh`}
                  </Text>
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
                        style={styles.photoChip}
                      >
                        {uri ? (
                          <Image
                            source={{ uri }}
                            style={styles.photoChipThumb}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.photoChipThumbPlaceholder}>
                            <AppIcon
                              name="image"
                              size={14}
                              color={SLIDE_COLORS.textMuted}
                            />
                          </View>
                        )}
                        <View style={styles.photoChipTextCol}>
                          <Text style={styles.photoLocation} numberOfLines={1}>
                            {getBodyPartLabel(photo.bodyPart)}
                          </Text>
                          <Text style={styles.photoDate} numberOfLines={1}>
                            {takenDate || photo.taken_at}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            );
          })}

          <View style={[styles.visitCard, styles.currentVisitCard]}>
            <View style={styles.visitSummaryRow}>
              <View style={styles.visitThumbPlaceholder} />
              <View style={styles.visitTextCol}>
                <Text style={styles.visitTitle}>
                  {`Lần khám ${currentVisitIndex} · hôm nay`}
                </Text>
                <Text style={styles.visitMeta} numberOfLines={1}>
                  {currentVisitSubtitle}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      <View style={styles.lesionTypeRow}>
        {PREVISIT_LESION_TYPES.map(option => {
          const selected = selectedLesionType === option.value;
          return (
            <Pressable
              key={option.value}
              testID={`previsit-lesion-type-${option.value}`}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: readOnly }}
              disabled={readOnly}
              onPress={() => handleSelectLesionType(option.value)}
              style={({ pressed }) => [
                styles.typeChip,
                selected ? styles.typeChipSelected : styles.typeChipUnselected,
                readOnly ? styles.disabled : null,
                pressed && !readOnly ? styles.pressed : null,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.typeChipText,
                  selected
                    ? styles.typeChipTextSelected
                    : styles.typeChipTextUnselected,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SlideDashedButton
        testID="previsit-add-photo-btn"
        tone="ink"
        label={
          showPicker ? 'Ẩn khu vực thêm ảnh' : '+ Thêm ảnh cho lần khám này'
        }
        disabled={readOnly || isOffline}
        onPress={() => setShowPicker(prev => !prev)}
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
              category:
                selectedLesionType === 'angioedema' ? 'phu_mach' : 'lesion',
              media_type: 'image',
              purpose_category:
                selectedLesionType === 'angioedema'
                  ? 'phu_mach'
                  : selectedLesionType === 'wheal'
                  ? 'san_phu'
                  : 'lesion_photo',
              file_description: `previsit:${selectedLesionType}`,
            }}
            disabled={readOnly}
            isOffline={isOffline}
            onAttachmentsChange={setUploadedAttachments}
          />
          {uploadedAttachments.length > 0 ? (
            <View style={styles.uploadedNotice}>
              <SlideNoteCallout
                testID="previsit-uploaded-notice"
                variant="teal"
                body={`Đã tải lên ${uploadedAttachments.length} ảnh mới (${selectedTypeLabel}) cho lần khám này.`}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLabel: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  countPillActive: {
    borderRadius: SLIDE_METRICS.radiusBadge,
    backgroundColor: SLIDE_COLORS.inkSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  countPillNeutral: {
    borderRadius: SLIDE_METRICS.radiusBadge,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  countPillTextActive: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 11,
    lineHeight: 14,
  },
  countPillTextNeutral: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 11,
    lineHeight: 14,
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  loadingText: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  errorWrap: {
    gap: 8,
  },
  retryButton: {
    alignSelf: 'flex-start',
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.inkBorder,
    backgroundColor: SLIDE_COLORS.surface,
    justifyContent: 'center',
  },
  retryButtonText: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 12,
  },
  emptyThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  emptyTextCol: {
    flex: 1,
    gap: 2,
  },
  emptyText: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  groupsContainer: {
    gap: 10,
  },
  visitCard: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 12,
    gap: 10,
  },
  currentVisitCard: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
  },
  visitSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  visitThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  visitThumbPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.sandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visitTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  visitTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  visitMeta: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  visitPhotoCount: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  photoRow: {
    gap: 8,
  },
  photoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  photoChipThumb: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  photoChipThumbPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: SLIDE_COLORS.sandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoChipTextCol: {
    maxWidth: 100,
  },
  photoLocation: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  photoDate: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 11,
    lineHeight: 14,
  },
  lesionTypeRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  typeChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: SLIDE_METRICS.radiusCard,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  typeChipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  typeChipUnselected: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  typeChipText: {
    fontSize: 14,
    lineHeight: 18,
    textAlign: 'center',
  },
  typeChipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  typeChipTextUnselected: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  pickerWrap: {
    gap: 8,
  },
  uploadedNotice: {
    marginTop: 2,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.86,
  },
});
