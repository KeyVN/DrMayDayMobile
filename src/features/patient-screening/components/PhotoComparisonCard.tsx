import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { LesionPhoto } from '../../../contracts/lesion.contract';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { AppIcon, StatusBadge, WarmCard } from '../../../core/ui';
import { LesionProgressGallery } from '../../lesion/components/LesionProgressGallery';

export interface PhotoComparisonCardProps {
  previousPhotoUri?: string | null;
  previousCapturedAt?: string | null;
  newPhotoUri?: string | null;
  historyPhotos?: readonly LesionPhoto[];
  isLoadingPrevious?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function formatCapturedAt(isoValue?: string | null): string | null {
  if (!isoValue) {
    return null;
  }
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

/**
 * Side-by-side comparison card displaying the most recent historical lesion photo
 * next to today's newly captured photo, with an optional read-only history gallery.
 */
export function PhotoComparisonCard({
  previousPhotoUri,
  previousCapturedAt,
  newPhotoUri,
  historyPhotos = [],
  isLoadingPrevious = false,
  testID = 'photo-comparison-card',
  style,
}: PhotoComparisonCardProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [showGallery, setShowGallery] = useState(false);

  const formattedPreviousDate = formatCapturedAt(previousCapturedAt);
  const hasHistoryPhotos = historyPhotos.length > 0;

  return (
    <WarmCard testID={testID} style={style}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Đối chiếu hình ảnh tổn thương</Text>
        <StatusBadge
          tone={previousPhotoUri ? 'info' : 'neutral'}
          label={previousPhotoUri ? 'Có ảnh cũ' : 'Lần đầu'}
        />
      </View>

      <View style={styles.columnsRow}>
        <View
          testID="photo-comparison-previous-column"
          style={styles.column}
        >
          <Text style={styles.columnLabel}>Ảnh lần trước</Text>
          <View style={styles.frame}>
            {isLoadingPrevious ? (
              <View
                testID="photo-comparison-previous-loading"
                style={styles.emptyFrame}
              >
                <ActivityIndicator
                  size="small"
                  color={theme.colors.primary}
                />
                <Text style={styles.emptyText}>Đang tải ảnh cũ...</Text>
              </View>
            ) : previousPhotoUri ? (
              <Image
                testID="photo-comparison-previous-image"
                source={{ uri: previousPhotoUri }}
                style={styles.photo}
                resizeMode="cover"
              />
            ) : (
              <View
                testID="photo-comparison-previous-empty"
                style={styles.emptyFrame}
              >
                <AppIcon
                  name="image"
                  size={24}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.emptyText}>
                  Chưa có ảnh lần trước — đây là lần lưu đầu tiên
                </Text>
              </View>
            )}
          </View>
          {formattedPreviousDate ? (
            <Text
              testID="photo-comparison-previous-date"
              style={styles.caption}
            >
              {formattedPreviousDate}
            </Text>
          ) : (
            <Text style={styles.captionMuted}>Lịch sử trống</Text>
          )}
        </View>

        <View testID="photo-comparison-new-column" style={styles.column}>
          <Text style={styles.columnLabel}>Ảnh hôm nay</Text>
          <View style={styles.frame}>
            {newPhotoUri ? (
              <Image
                testID="photo-comparison-new-image"
                source={{ uri: newPhotoUri }}
                style={styles.photo}
                resizeMode="cover"
              />
            ) : (
              <View
                testID="photo-comparison-new-empty"
                style={styles.emptyFrame}
              >
                <AppIcon
                  name="camera"
                  size={24}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.emptyText}>
                  Chưa chụp ảnh mới (có thể bỏ qua)
                </Text>
              </View>
            )}
          </View>
          <Text
            style={newPhotoUri ? styles.captionTeal : styles.captionMuted}
          >
            {newPhotoUri ? 'Đã tải lên hôm nay' : 'Tùy chọn'}
          </Text>
        </View>
      </View>

      {hasHistoryPhotos ? (
        <View style={styles.gallerySection}>
          <Pressable
            testID="photo-comparison-toggle-gallery"
            accessibilityRole="button"
            accessibilityLabel={
              showGallery
                ? 'Ẩn lịch sử ảnh theo mốc'
                : 'Xem tiến triển ảnh theo mốc'
            }
            onPress={() => setShowGallery(prev => !prev)}
            style={({ pressed }) => [
              styles.galleryToggle,
              pressed ? styles.pressed : null,
            ]}
          >
            <AppIcon
              name={showGallery ? 'layers' : 'chevron-right'}
              size={18}
              color={theme.colors.primary}
            />
            <Text style={styles.galleryToggleText}>
              {showGallery
                ? 'Ẩn lịch sử tiến triển ảnh cũ'
                : `Xem tiến triển ảnh cũ (${historyPhotos.length} ảnh)`}
            </Text>
          </Pressable>

          {showGallery ? (
            <LesionProgressGallery
              testID="photo-comparison-history-gallery"
              photos={historyPhotos}
              readOnly
              style={styles.gallery}
            />
          ) : null}
        </View>
      ) : null}
    </WarmCard>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.md,
    },
    title: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    columnsRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    column: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    columnLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    frame: {
      aspectRatio: 1,
      borderRadius: theme.radii.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surfaceSubtle,
      overflow: 'hidden',
    },
    photo: {
      width: '100%',
      height: '100%',
    },
    emptyFrame: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    emptyText: {
      textAlign: 'center',
      color: theme.colors.textMuted,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    caption: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
      fontVariant: ['tabular-nums'],
    },
    captionTeal: {
      color: theme.colors.primary,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    captionMuted: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    gallerySection: {
      marginTop: theme.spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderSubtle,
      paddingTop: theme.spacing.sm,
    },
    galleryToggle: {
      minHeight: theme.touchTarget.min,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xs,
    },
    galleryToggleText: {
      flex: 1,
      color: theme.colors.primary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    gallery: {
      marginTop: theme.spacing.sm,
    },
    pressed: {
      opacity: 0.78,
    },
  });
}
