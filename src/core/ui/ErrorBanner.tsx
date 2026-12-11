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
import { AppIcon } from './AppIcon';

export interface ErrorBannerProps {
  message?: string | null;
  title?: string;
  onRetry?: () => void;
  retryLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * High-contrast V3 clinical error banner with left status stripe and >= 48dp Retry action.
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
          borderColor: theme.colors.dangerBorder,
          borderRadius: theme.radii.button,
          padding: theme.spacing.md,
          paddingLeft: theme.spacing.md + 3,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.accentBar, { backgroundColor: theme.colors.danger }]}
      />
      <View style={[styles.titleRow, { marginBottom: theme.spacing.xs }]}>
        <AppIcon name="alert-circle" size={18} color={theme.colors.danger} />
        <Text
          style={[
            styles.titleText,
            {
              color: theme.colors.danger,
              fontSize: theme.typography.label,
              lineHeight: theme.typography.lineHeight.label,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          {title}
        </Text>
      </View>

      <Text
        style={{
          color: theme.colors.dangerText,
          fontSize: theme.typography.body,
          lineHeight: theme.typography.lineHeight.body,
          fontFamily: theme.typography.fontFamily.regular,
        }}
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
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.dangerBorder,
              borderRadius: theme.radii.sm,
              marginTop: theme.spacing.smd,
              paddingHorizontal: theme.spacing.md,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={{
              color: theme.colors.danger,
              fontSize: theme.typography.label,
              lineHeight: theme.typography.lineHeight.label,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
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
    borderWidth: 1,
    overflow: 'hidden',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    flex: 1,
  },
  retryButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
