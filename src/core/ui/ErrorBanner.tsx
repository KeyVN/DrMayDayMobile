import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export interface ErrorBannerProps {
  message?: string | null;
  title?: string;
  onRetry?: () => void;
  retryLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * High-contrast Vietnamese error banner with optional >= 48dp Retry action.
 */
export function ErrorBanner({
  message,
  title = 'Đã xảy ra lỗi',
  onRetry,
  retryLabel = 'Thử lại',
  testID = 'error-banner',
  style,
}: ErrorBannerProps): React.JSX.Element | null {
  const theme = useTheme();

  if (!message) {
    return null;
  }

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.dangerSurface,
          borderColor: theme.colors.danger,
          borderRadius: theme.radii.md,
          padding: theme.spacing.md,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.title,
          {
            color: theme.colors.danger,
            fontSize: theme.typography.label,
            marginBottom: theme.spacing.xs,
          },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.message,
          {
            color: theme.colors.text,
            fontSize: theme.typography.body,
          },
        ]}
      >
        {message}
      </Text>
      {onRetry ? (
        <Pressable
          testID={`${testID}-retry`}
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          style={({ pressed }) => [
            styles.retryButton,
            {
              minHeight: theme.touchTarget.min,
              borderColor: theme.colors.danger,
              borderRadius: theme.radii.sm,
              marginTop: theme.spacing.sm,
              paddingHorizontal: theme.spacing.md,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.retryText,
              {
                color: theme.colors.danger,
                fontSize: theme.typography.label,
              },
            ]}
          >
            {retryLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1.5,
  },
  title: {
    fontWeight: '700',
  },
  message: {
    lineHeight: 22,
  },
  retryButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  retryText: {
    fontWeight: '700',
  },
});
