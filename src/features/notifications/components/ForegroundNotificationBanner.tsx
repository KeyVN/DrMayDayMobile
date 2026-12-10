import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ForegroundPushMessage } from '../../../contracts/notification.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { deepLinkRouter } from '../services/deepLinkRouter';

export interface ForegroundNotificationBannerProps {
  message: ForegroundPushMessage | null;
  onPress?: (message: ForegroundPushMessage) => void;
  onDismiss: () => void;
  testID?: string;
}

/**
 * Floating in-app notification banner shown when an FCM push arrives in foreground.
 * Tapping routes via `deepLinkRouter.open()` and dismisses the banner.
 */
export function ForegroundNotificationBanner({
  message,
  onPress,
  onDismiss,
  testID = 'foreground-notification-banner',
}: ForegroundNotificationBannerProps): React.JSX.Element | null {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  if (!message) {
    return null;
  }

  const handlePress = () => {
    if (onPress) {
      onPress(message);
    } else {
      deepLinkRouter.open({
        type: message.type,
        referenceId: message.referenceId,
      });
    }
    onDismiss();
  };

  const titleText = message.title || 'Thông báo mới';

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, theme.spacing.sm) + theme.spacing.xs,
          left: theme.spacing.md,
          right: theme.spacing.md,
        },
      ]}
    >
      <View
        testID={testID}
        accessibilityRole="alert"
        style={[
          styles.banner,
          theme.shadows.md,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.primaryBorder,
            borderLeftColor: theme.colors.primary,
            borderRadius: theme.radii.lg,
            paddingVertical: theme.spacing.smd,
            paddingHorizontal: theme.spacing.md,
            gap: theme.spacing.smd,
          },
        ]}
      >
        <Pressable
          testID={`${testID}-press`}
          accessibilityRole="button"
          accessibilityLabel={
            message.body ? `${titleText}. ${message.body}` : titleText
          }
          onPress={handlePress}
          style={({ pressed }) => [
            styles.contentPressable,
            { opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <View
            style={[
              styles.iconBadge,
              {
                backgroundColor: theme.colors.primarySoft,
                borderRadius: theme.radii.md,
              },
            ]}
          >
            <AppIcon name="bell" size={20} color={theme.colors.primary} />
          </View>
          <View style={styles.textColumn}>
            <Text
              numberOfLines={1}
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.label,
                lineHeight: theme.typography.lineHeight.label,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              {titleText}
            </Text>
            {message.body ? (
              <Text
                numberOfLines={2}
                style={{
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  marginTop: theme.spacing.xxs,
                }}
              >
                {message.body}
              </Text>
            ) : null}
          </View>
        </Pressable>

        <Pressable
          testID={`${testID}-dismiss`}
          accessibilityRole="button"
          accessibilityLabel="Đóng thông báo"
          hitSlop={8}
          onPress={onDismiss}
          style={({ pressed }) => [
            styles.dismissButton,
            {
              minHeight: 36,
              paddingHorizontal: theme.spacing.sm,
              borderRadius: theme.radii.sm,
              backgroundColor: theme.colors.surfaceSubtle,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text
            style={{
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            Đóng
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    zIndex: 1000,
    elevation: 6,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  contentPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textColumn: {
    flex: 1,
  },
  dismissButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
