import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme, type ThemeTokens } from '../theme/ThemeProvider';

export type ToastBannerTone = 'ink' | 'success' | 'danger';

export interface ToastBannerProps {
  visible: boolean;
  message?: string | null;
  tone?: ToastBannerTone;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

function getToastBackground(tone: ToastBannerTone, theme: ThemeTokens): string {
  switch (tone) {
    case 'success':
      return theme.colors.success;
    case 'danger':
      return theme.colors.danger;
    case 'ink':
    default:
      return theme.colors.secondary;
  }
}

/**
 * Compact dark-ink V3 status toast banner.
 */
export function ToastBanner({
  visible,
  message,
  tone = 'ink',
  testID = 'toast-banner',
  style,
}: ToastBannerProps): React.JSX.Element | null {
  const theme = useTheme();

  if (!visible || !message) {
    return null;
  }

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        theme.shadows.md,
        {
          backgroundColor: getToastBackground(tone, theme),
        },
        style,
      ]}
    >
      <Text
        numberOfLines={2}
        style={[
          styles.text,
          {
            color: theme.colors.onSecondary,
            fontSize: theme.typography.small,
            lineHeight: theme.typography.lineHeight.small,
            fontFamily: theme.typography.fontFamily.medium,
            fontWeight: theme.typography.fontWeight.medium,
          },
        ]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    alignSelf: 'center',
    maxWidth: '88%',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  text: {
    textAlign: 'center',
  },
});
