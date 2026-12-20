import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui';

export interface RedAlertBannerProps {
  onPress: () => void;
  title?: string;
  description?: string;
  ctaLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Warm Paper V3 danger callout banner for quick access to anaphylaxis
 * red-alert screening without decorative emoji.
 */
export function RedAlertBanner({
  onPress,
  title = 'Sàng lọc dấu hiệu báo động đỏ',
  description = 'Kiểm tra khó thở, sưng môi/họng, chóng mặt hoặc đau bụng trước khi khai báo.',
  ctaLabel = 'Kiểm tra ngay',
  testID = 'red-alert-banner',
  style,
}: RedAlertBannerProps): React.JSX.Element {
  const theme = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${ctaLabel}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          minHeight: theme.touchTarget.button,
          backgroundColor: theme.colors.dangerSurface,
          borderColor: theme.colors.dangerBorder,
          borderRadius: theme.radii.card,
          padding: theme.spacing.md,
          gap: theme.spacing.smd,
          opacity: pressed ? 0.92 : 1,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.iconBadge,
          {
            backgroundColor: theme.colors.danger,
            borderRadius: theme.radii.md,
          },
        ]}
      >
        <AppIcon
          name="shield-alert"
          size={theme.icon.md}
          color={theme.colors.onDanger}
        />
      </View>

      <View style={styles.content}>
        <Text
          style={{
            color: theme.colors.dangerText,
            fontSize: theme.typography.label,
            lineHeight: theme.typography.lineHeight.label,
            fontFamily: theme.typography.fontFamily.bold,
            fontWeight: theme.typography.fontWeight.bold,
          }}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.description,
            {
              color: theme.colors.dangerText,
              fontSize: theme.typography.caption,
              lineHeight: theme.typography.lineHeight.caption,
              fontFamily: theme.typography.fontFamily.regular,
              marginTop: theme.spacing.xxs,
            },
          ]}
        >
          {description}
        </Text>
        <Text
          style={{
            color: theme.colors.danger,
            fontSize: theme.typography.caption,
            lineHeight: theme.typography.lineHeight.caption,
            fontFamily: theme.typography.fontFamily.bold,
            fontWeight: theme.typography.fontWeight.bold,
            marginTop: theme.spacing.xs,
          }}
        >
          {ctaLabel}
        </Text>
      </View>

      <AppIcon
        name="chevron-right"
        size={theme.icon.md}
        color={theme.colors.danger}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  iconBadge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  description: {
    opacity: 0.9,
  },
});
