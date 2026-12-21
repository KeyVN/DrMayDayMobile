import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  LESION_MILESTONES,
  type LesionMilestone,
  type LesionPhoto,
} from '../../../contracts/lesion.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { StatusBadge, WarmCard, type StatusBadgeTone } from '../../../core/ui';

const MILESTONE_LABELS: Record<LesionMilestone, string> = {
  start: 'Khởi phát',
  peak: 'Đỉnh điểm',
  normal: 'Hồi phục',
};

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatVietnamDateTime(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return trimmed;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return trimmed;
  }
  const vnDate = new Date(date.getTime() + VIETNAM_OFFSET_MS);
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vnDate.getUTCFullYear();
  const hh = String(vnDate.getUTCHours()).padStart(2, '0');
  const min = String(vnDate.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

const MILESTONE_TONES: Record<LesionMilestone, StatusBadgeTone> = {
  start: 'info',
  peak: 'wait',
  normal: 'ok',
};

export interface LesionProgressGalleryProps {
  photos: readonly LesionPhoto[];
  readOnly?: boolean;
  onAddPhotoForMilestone?: (milestone: LesionMilestone) => void;
  onDeletePhoto?: (photoId: string) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Displays lesion photo progression across `start / peak / normal` milestones,
 * including `attachment.file_url` and AI `annotated_url` when present.
 * Designed with `readOnly` so Wave 3 Doctor (`EPIC-10b2`) can reuse it directly.
 */
export function LesionProgressGallery({
  photos,
  readOnly = false,
  onAddPhotoForMilestone,
  onDeletePhoto,
  testID = 'lesion-progress-gallery',
  style,
}: LesionProgressGalleryProps): React.JSX.Element {
  const theme = useTheme();
  const [showAnnotatedMap, setShowAnnotatedMap] = useState<
    Record<string, boolean>
  >({});

  const toggleAnnotated = (photoId: string) => {
    setShowAnnotatedMap(prev => ({
      ...prev,
      [photoId]: !(prev[photoId] ?? true),
    }));
  };

  return (
    <View testID={testID} style={[styles.container, style]}>
      {LESION_MILESTONES.map(milestone => {
        const milestonePhotos = photos.filter(p => p.milestone === milestone);
        return (
          <WarmCard
            key={milestone}
            testID={`lesion-milestone-section-${milestone}`}
            style={{ marginBottom: theme.spacing.md }}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleGroup}>
                <Text
                  style={[
                    styles.sectionTitle,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.label,
                      fontFamily: theme.typography.fontFamily.bold,
                    },
                  ]}
                >
                  {MILESTONE_LABELS[milestone]}
                </Text>
                <StatusBadge
                  tone={MILESTONE_TONES[milestone]}
                  label={`${milestonePhotos.length} ảnh`}
                />
              </View>

              {!readOnly && onAddPhotoForMilestone ? (
                <Pressable
                  testID={`lesion-add-milestone-${milestone}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Thêm ảnh mốc ${MILESTONE_LABELS[milestone]}`}
                  onPress={() => onAddPhotoForMilestone(milestone)}
                  style={({ pressed }) => [
                    styles.addBadge,
                    {
                      minHeight: theme.touchTarget.min,
                      borderColor: theme.colors.primaryBorder,
                      backgroundColor: theme.colors.primarySoft,
                      borderRadius: theme.radii.sm,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.addBadgeText,
                      {
                        color: theme.colors.primary,
                        fontFamily: theme.typography.fontFamily.bold,
                      },
                    ]}
                  >
                    + Thêm ảnh
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {milestonePhotos.length === 0 ? (
              <Text
                testID={`lesion-milestone-empty-${milestone}`}
                style={[
                  styles.emptyText,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                    fontFamily: theme.typography.fontFamily.regular,
                  },
                ]}
              >
                Chưa có ảnh ở mốc này.
              </Text>
            ) : (
              milestonePhotos.map(photo => {
                const hasAnnotated = Boolean(photo.annotated_url);
                const useAnnotated =
                  hasAnnotated && (showAnnotatedMap[photo.id] ?? true);
                const displayUrl = useAnnotated
                  ? photo.annotated_url!
                  : (photo.attachment?.file_url ?? '');

                return (
                  <WarmCard
                    key={photo.id}
                    variant="subtle"
                    testID={`lesion-photo-card-${photo.id}`}
                    style={[
                      styles.photoCard,
                      {
                        marginTop: theme.spacing.sm,
                      },
                    ]}
                  >
                    {displayUrl ? (
                      <Image
                        testID={`lesion-photo-image-${photo.id}`}
                        source={{ uri: displayUrl }}
                        style={[
                          styles.photoImage,
                          { borderRadius: theme.radii.sm },
                        ]}
                        resizeMode="cover"
                      />
                    ) : null}

                    <View style={styles.metaRow}>
                      <Text
                        style={[
                          styles.metaText,
                          {
                            color: theme.colors.text,
                            fontSize: theme.typography.caption,
                            fontFamily: theme.typography.fontFamily.semibold,
                          },
                        ]}
                      >
                        {`Ngứa: ${photo.itch_score}/10 • Đau: ${photo.pain_score}/10 • Rát: ${photo.burn_score}/10`}
                      </Text>
                    </View>

                    {photo.hives_count !== null &&
                    photo.hives_count !== undefined ? (
                      <Text
                        style={[
                          styles.aiMetaText,
                          {
                            color: theme.colors.primary,
                            fontSize: theme.typography.caption,
                            fontFamily: theme.typography.fontFamily.bold,
                          },
                        ]}
                      >
                        {`Sẩn phù: ${photo.hives_count}${
                          photo.local_auas !== null &&
                          photo.local_auas !== undefined
                            ? ` • AUAS cục bộ: ${photo.local_auas}`
                            : ''
                        }`}
                      </Text>
                    ) : null}

                    <Text
                      style={[
                        styles.dateText,
                        {
                          color: theme.colors.textMuted,
                          fontSize: theme.typography.caption,
                          fontFamily: theme.typography.fontFamily.regular,
                        },
                      ]}
                    >
                      {`Chụp lúc: ${formatVietnamDateTime(photo.taken_at)}`}
                    </Text>

                    <View style={styles.actionsRow}>
                      {hasAnnotated ? (
                        <Pressable
                          testID={`lesion-toggle-annotated-${photo.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={
                            useAnnotated
                              ? 'Xem ảnh gốc'
                              : 'Xem ảnh AI khoanh vùng'
                          }
                          onPress={() => toggleAnnotated(photo.id)}
                          style={({ pressed }) => [
                            styles.actionButton,
                            {
                              minHeight: theme.touchTarget.min,
                              borderColor: theme.colors.primaryBorder,
                              backgroundColor: theme.colors.primarySoft,
                              borderRadius: theme.radii.sm,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionButtonText,
                              {
                                color: theme.colors.primary,
                                fontFamily: theme.typography.fontFamily.bold,
                              },
                            ]}
                          >
                            {useAnnotated ? 'Đang xem: Ảnh AI' : 'Xem ảnh AI'}
                          </Text>
                        </Pressable>
                      ) : null}

                      {!readOnly && onDeletePhoto ? (
                        <Pressable
                          testID={`lesion-delete-photo-${photo.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Xóa ảnh mốc ${MILESTONE_LABELS[milestone]}`}
                          onPress={() => onDeletePhoto(photo.id)}
                          style={({ pressed }) => [
                            styles.actionButton,
                            {
                              minHeight: theme.touchTarget.min,
                              borderColor: theme.colors.dangerBorder,
                              backgroundColor: theme.colors.dangerSurface,
                              borderRadius: theme.radii.sm,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionButtonText,
                              {
                                color: theme.colors.danger,
                                fontFamily: theme.typography.fontFamily.bold,
                              },
                            ]}
                          >
                            Xóa ảnh
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </WarmCard>
                );
              })
            )}
          </WarmCard>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    flex: 1,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  addBadge: {
    borderWidth: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyText: {
    fontStyle: 'italic',
  },
  photoCard: {
    borderRadius: 15,
    padding: 13,
  },
  photoImage: {
    width: '100%',
    height: 150,
    marginBottom: 8,
  },
  metaRow: {
    marginBottom: 4,
  },
  metaText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  aiMetaText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginBottom: 4,
  },
  dateText: {
    marginBottom: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  actionButton: {
    borderWidth: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
