import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppIcon } from './AppIcon';
import { ErrorBanner } from './ErrorBanner';

export type StateViewStatus = 'loading' | 'empty' | 'error';

export interface StateViewProps {
  status: StateViewStatus;
  loadingMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  errorMessage?: string;
  onRetry?: () => void;
  retryLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared V3 loading / empty / error state view for screens and lists.
 */
export function StateView({
  status,
  loadingMessage = 'Đang tải dữ liệu...',
  emptyTitle = 'Chưa có dữ liệu',
  emptyDescription,
  errorMessage = 'Không thể tải dữ liệu. Vui lòng thử lại.',
  onRetry,
  retryLabel,
  testID = 'state-view',
  style,
}: StateViewProps): React.JSX.Element {
  const theme = useTheme();

  if (status === 'loading') {
    return (
      <View
        testID={`${testID}-loading`}
        style={[styles.centered, { padding: theme.spacing.xl }, style]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text
          style={[
            styles.message,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.label,
              lineHeight: theme.typography.lineHeight.label,
              fontFamily: theme.typography.fontFamily.regular,
              marginTop: theme.spacing.md,
            },
          ]}
        >
          {loadingMessage}
        </Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View
        testID={`${testID}-error`}
        style={[{ padding: theme.spacing.md }, style]}
      >
        <ErrorBanner
          message={errorMessage}
          onRetry={onRetry}
          retryLabel={retryLabel}
          testID={`${testID}-error-banner`}
        />
      </View>
    );
  }

  return (
    <View
      testID={`${testID}-empty`}
      style={[styles.centered, { padding: theme.spacing.xl }, style]}
    >
      <View
        style={[
          styles.emptyBadge,
          {
            backgroundColor: theme.colors.primarySoft,
            borderRadius: theme.radii.hero,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <AppIcon
          name="inbox"
          size={theme.icon.lg}
          color={theme.colors.primary}
        />
      </View>
      <Text
        style={[
          styles.emptyTitle,
          {
            color: theme.colors.text,
            fontFamily: theme.typography.fontFamily.bold,
            fontWeight: theme.typography.fontWeight.bold,
          },
        ]}
      >
        {emptyTitle}
      </Text>
      {emptyDescription ? (
        <Text
          style={[
            styles.message,
            styles.emptyDescription,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.label,
              lineHeight: theme.typography.lineHeight.label,
              fontFamily: theme.typography.fontFamily.regular,
              marginTop: theme.spacing.sm,
            },
          ]}
        >
          {emptyDescription}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBadge: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
  },
  emptyDescription: {
    maxWidth: 280,
  },
  message: {
    textAlign: 'center',
  },
});
