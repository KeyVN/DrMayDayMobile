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

const MILESTONE_LABELS: Record<LesionMilestone, string> = {
  start: 'Khởi phát (start)',
  peak: 'Đỉnh điểm (peak)',
  normal: 'Hồi phục (normal)',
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
          <View
            key={milestone}
            testID={`lesion-milestone-section-${milestone}`}
            style={[
              styles.sectionCard,
              theme.shadows.sm,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.borderSubtle,
                borderRadius: theme.radii.md,
                padding: theme.spacing.md,
                marginBottom: theme.spacing.md,
              },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                  },
                ]}
              >
                {MILESTONE_LABELS[milestone]}
              </Text>

              {!readOnly && onAddPhotoForMilestone ? (
                <Pressable
                  testID={`lesion-add-milestone-${milestone}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Thêm ảnh mốc ${milestone}`}
                  onPress={() => onAddPhotoForMilestone(milestone)}
                  style={[
                    styles.addBadge,
                    {
                      borderColor: theme.colors.primary,
                      borderRadius: theme.radii.sm,
                    },
                  ]}
                >
                  <Text
                    style={[styles.addBadgeText, { color: theme.colors.primary }]}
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
                  <View
                    key={photo.id}
                    testID={`lesion-photo-card-${photo.id}`}
                    style={[
                      styles.photoCard,
                      {
                        borderColor: theme.colors.border,
                        borderRadius: theme.radii.sm,
                        padding: theme.spacing.sm,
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
                        },
                      ]}
                    >
                      {`Chụp lúc: ${photo.taken_at}`}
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
                          style={[
                            styles.actionButton,
                            {
                              borderColor: theme.colors.primary,
                              borderRadius: theme.radii.sm,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionButtonText,
                              { color: theme.colors.primary },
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
                          accessibilityLabel={`Xóa ảnh mốc ${milestone}`}
                          onPress={() => onDeletePhoto(photo.id)}
                          style={[
                            styles.actionButton,
                            {
                              borderColor: theme.colors.danger,
                              borderRadius: theme.radii.sm,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionButtonText,
                              { color: theme.colors.danger },
                            ]}
                          >
                            Xóa ảnh
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  sectionCard: {
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  addBadge: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  addBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyText: {
    fontStyle: 'italic',
  },
  photoCard: {
    borderWidth: 1,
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
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
