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
import { AppIcon } from './AppIcon';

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
 * Keeps a single Text node inside the banner for accessibility & unit-test compatibility.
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
          borderColor: theme.colors.warningBorder,
          borderRadius: theme.radii.button,
          padding: theme.spacing.md,
          paddingLeft: theme.spacing.md + 3,
          gap: theme.spacing.sm,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.accentBar, { backgroundColor: theme.colors.warning }]}
      />
      <AppIcon name="wifi-off" size={18} color={theme.colors.warning} />
      <Text
        style={[
          styles.text,
          {
            color: theme.colors.warningText,
            fontSize: theme.typography.label,
            lineHeight: theme.typography.lineHeight.label,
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
  container: {
    flexDirection: 'row',
    alignItems: 'center',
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
  text: {
    flex: 1,
  },
});
