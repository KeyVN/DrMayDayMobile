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
 * Shared loading / empty / error state view for screens and lists.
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
              fontSize: theme.typography.body,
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
      <Text
        style={[
          styles.emptyTitle,
          {
            color: theme.colors.text,
            fontSize: theme.typography.title,
          },
        ]}
      >
        {emptyTitle}
      </Text>
      {emptyDescription ? (
        <Text
          style={[
            styles.message,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.body,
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
  emptyTitle: {
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    lineHeight: 22,
  },
});
