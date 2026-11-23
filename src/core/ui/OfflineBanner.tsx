import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useNetworkStatus } from '../storage/QueryPersistProvider';
import { useTheme } from '../theme/ThemeProvider';

export interface OfflineBannerProps {
  isOffline?: boolean;
  message?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_OFFLINE_MESSAGE =
  'Đang ngoại tuyến — Chế độ chỉ đọc. Bạn có thể xem lại dữ liệu đã lưu nhưng không thể gửi thay đổi.';

/**
 * Read-only offline status banner per ADR-0004.
 * Uses explicit `isOffline` prop when provided, otherwise falls back to `useNetworkStatus()`.
 */
export function OfflineBanner({
  isOffline,
  message = DEFAULT_OFFLINE_MESSAGE,
  testID = 'offline-banner',
  style,
}: OfflineBannerProps): React.JSX.Element | null {
  const theme = useTheme();
  const networkStatus = useNetworkStatus();
  const effectiveOffline = isOffline ?? networkStatus.isOffline;

  if (!effectiveOffline) {
    return null;
  }

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.warningSurface,
          borderColor: theme.colors.warning,
          borderRadius: theme.radii.md,
          padding: theme.spacing.md,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: theme.colors.warning,
            fontSize: theme.typography.label,
          },
        ]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1.5,
  },
  text: {
    fontWeight: '600',
    lineHeight: 20,
  },
});
