import React, { useState } from 'react';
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
import { AppIcon } from '../../../core/ui';
import { LesionProgressGallery } from '../../lesion/components/LesionProgressGallery';
import { SLIDE_COLORS, SLIDE_METRICS, SLIDE_TYPOGRAPHY } from '../ui';

export interface PhotoComparisonCardProps {
  previousPhotoUri?: string | null;
  previousCapturedAt?: string | null;
  newPhotoUri?: string | null;
  historyPhotos?: readonly LesionPhoto[];
  isLoadingPrevious?: boolean;
  onPressNewPhoto?: () => void;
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
  return `${pad2(parsed.getDate())}.${pad2(
    parsed.getMonth() + 1,
  )}.${parsed.getFullYear()}`;
}

/**
 * Slide 6 (3.1) flat side-by-side comparison frames:
 * saved previous photo on the left and today's new photo with Teal border on the right.
 */
export function PhotoComparisonCard({
  previousPhotoUri,
  previousCapturedAt,
  newPhotoUri,
  historyPhotos = [],
  isLoadingPrevious = false,
  onPressNewPhoto,
  testID = 'photo-comparison-card',
  style,
}: PhotoComparisonCardProps): React.JSX.Element {
  const [showGallery, setShowGallery] = useState(false);

  const formattedPreviousDate = formatCapturedAt(previousCapturedAt);
  const hasHistoryPhotos = historyPhotos.length > 0;

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.columnsRow}>
        <View testID="photo-comparison-previous-column" style={styles.column}>
          {formattedPreviousDate ? (
            <Text
              testID="photo-comparison-previous-date"
              style={styles.previousDateLabel}
              numberOfLines={1}
            >
              {formattedPreviousDate}
            </Text>
          ) : (
            <Text style={styles.previousDateLabel} numberOfLines={1}>
              Ảnh lần trước
            </Text>
          )}
          <View style={styles.previousFrame}>
            {isLoadingPrevious ? (
              <View
                testID="photo-comparison-previous-loading"
                style={styles.emptyFrame}
              >
                <ActivityIndicator size="small" color={SLIDE_COLORS.teal} />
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
                <Text style={styles.placeholderCaption}>ảnh đã lưu</Text>
                <Text style={styles.emptySubText}>Chưa có ảnh lần trước</Text>
              </View>
            )}
          </View>
        </View>

        <View testID="photo-comparison-new-column" style={styles.column}>
          <Text style={styles.todayLabel} numberOfLines={1}>
            Hôm nay
          </Text>
          {onPressNewPhoto ? (
            <Pressable
              testID="photo-comparison-new-frame-btn"
              accessibilityRole="button"
              accessibilityLabel="Chạm để chụp hoặc chọn ảnh hôm nay"
              onPress={onPressNewPhoto}
              style={({ pressed }) => [
                styles.newFrame,
                pressed ? styles.pressed : null,
              ]}
            >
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
                  <Text style={styles.placeholderCaption}>ảnh mới chụp</Text>
                </View>
              )}
            </Pressable>
          ) : (
            <View style={styles.newFrame}>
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
                  <Text style={styles.placeholderCaption}>ảnh mới chụp</Text>
                </View>
              )}
            </View>
          )}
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
              size={16}
              color={SLIDE_COLORS.teal}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: SLIDE_COLORS.background,
  },
  columnsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  column: {
    flex: 1,
    gap: 6,
  },
  previousDateLabel: {
    color: SLIDE_COLORS.textMuted,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.meta.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontVariant: ['tabular-nums'],
  },
  todayLabel: {
    color: SLIDE_COLORS.teal,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.meta.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  previousFrame: {
    aspectRatio: 0.88,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: '#DDDAD2',
    overflow: 'hidden',
  },
  newFrame: {
    aspectRatio: 0.88,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.teal,
    backgroundColor: '#DDDAD2',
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
    paddingHorizontal: 10,
    gap: 4,
  },
  placeholderCaption: {
    textAlign: 'center',
    color: SLIDE_COLORS.textSecondary,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.meta.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  emptyText: {
    textAlign: 'center',
    color: SLIDE_COLORS.textMuted,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.meta.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  emptySubText: {
    textAlign: 'center',
    color: SLIDE_COLORS.textMuted,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  gallerySection: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: SLIDE_COLORS.divider,
    paddingTop: 8,
  },
  galleryToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  galleryToggleText: {
    flex: 1,
    color: SLIDE_COLORS.teal,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  gallery: {
    marginTop: 8,
  },
  pressed: {
    opacity: 0.78,
  },
});
