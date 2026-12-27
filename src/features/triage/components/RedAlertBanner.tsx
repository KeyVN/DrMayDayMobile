import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { AppIcon } from '../../../core/ui';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
} from '../../patient-screening/ui';

export interface RedAlertBannerProps {
  onPress: () => void;
  title?: string;
  description?: string;
  ctaLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Flat Slide-exact danger callout banner (#FDF2F0 / #C8402F, 0 shadows)
 * for quick access to anaphylaxis red-alert screening.
 */
export function RedAlertBanner({
  onPress,
  title = 'Sàng lọc dấu hiệu báo động đỏ',
  description = 'Kiểm tra khó thở, sưng môi/họng, chóng mặt hoặc đau bụng trước khi khai báo.',
  ctaLabel = 'Kiểm tra ngay',
  testID = 'red-alert-banner',
  style,
}: RedAlertBannerProps): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${ctaLabel}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        pressed ? styles.pressed : null,
        style,
      ]}
    >
      <View style={styles.iconBadge}>
        <Text style={styles.iconText}>!</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        <Text style={styles.ctaLabel}>{ctaLabel}</Text>
      </View>

      <AppIcon name="chevron-right" size={18} color={SLIDE_COLORS.danger} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SLIDE_METRICS.touchMin,
    backgroundColor: SLIDE_COLORS.dangerSoft,
    borderColor: SLIDE_COLORS.dangerBorder,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderRadius: SLIDE_METRICS.radiusCard,
    padding: 14,
    gap: 12,
  },
  pressed: {
    opacity: 0.9,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 18,
    lineHeight: 20,
  },
  content: {
    flex: 1,
  },
  title: {
    color: SLIDE_COLORS.dangerText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.optionLabel.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionLabel.lineHeight,
  },
  description: {
    color: SLIDE_COLORS.dangerText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize + 1,
    lineHeight: 18,
    marginTop: 2,
    opacity: 0.9,
  },
  ctaLabel: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize + 1,
    lineHeight: 18,
    marginTop: 6,
  },
});
