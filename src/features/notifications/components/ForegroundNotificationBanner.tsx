import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ForegroundPushMessage } from '../../../contracts/notification.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { StatusBadge } from '../../../core/ui/V3Badges';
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
            backgroundColor: theme.colors.secondary,
            borderColor: theme.colors.primary,
            borderRadius: theme.radii.card,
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
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <View
            style={[
              styles.iconBadge,
              {
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radii.md,
              },
            ]}
          >
            <AppIcon name="bell" size={20} color={theme.colors.onPrimary} />
          </View>
          <View style={styles.textColumn}>
            <View style={styles.titleRow}>
              <Text
                numberOfLines={1}
                style={[
                  styles.titleText,
                  {
                    color: theme.colors.onSecondary,
                    fontSize: theme.typography.label,
                    lineHeight: theme.typography.lineHeight.label,
                    fontFamily: theme.typography.fontFamily.bold,
                    fontWeight: theme.typography.fontWeight.bold,
                  },
                ]}
              >
                {titleText}
              </Text>
              <StatusBadge
                label={
                  message.type === 'appointment'
                    ? 'Lịch khám'
                    : message.type === 'lab_result'
                    ? 'Xét nghiệm'
                    : 'Thông báo'
                }
                tone="teal"
                style={styles.typePill}
              />
            </View>
            {message.body ? (
              <Text
                numberOfLines={2}
                style={{
                  color: theme.colors.primarySoft,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontFamily: theme.typography.fontFamily.regular,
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
              paddingHorizontal: theme.spacing.smd,
              borderRadius: theme.radii.sm,
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text
            style={{
              color: theme.colors.onSecondary,
              fontSize: theme.typography.caption,
              fontFamily: theme.typography.fontFamily.semibold,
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
  },
  contentPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textColumn: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleText: {
    flex: 1,
  },
  typePill: {
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  dismissButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
