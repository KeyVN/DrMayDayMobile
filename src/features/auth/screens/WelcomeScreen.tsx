import React, { useMemo } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useSafeAreaInsetsSafe } from '../../../core/ui/useKeyboardAvoidance';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
} from '../../patient-screening/ui';

export type WelcomeScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'Welcome'
>;

export function WelcomeScreen({
  navigation,
}: WelcomeScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsetsSafe();

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        safeContainer: {
          paddingTop: insets.top,
          paddingBottom: Math.max(24, insets.bottom + 16),
        },
      }),
    [insets.bottom, insets.top],
  );

  return (
    <View
      testID="auth-welcome-screen"
      style={[styles.root, dynamicStyles.safeContainer]}
    >
      <StatusBar barStyle="dark-content" />

      <View style={styles.heroCenter}>
        <View
          testID="welcome-brand-mark"
          accessible
          accessibilityLabel="Biểu tượng Mày đay & Phù mạch"
          style={styles.brandMark}
        />

        <Text testID="welcome-title" style={styles.title}>
          Mày đay &amp; Phù mạch
        </Text>

        <Text testID="welcome-subtitle" style={styles.subtitle}>
          Trước khi bắt đầu, chúng tôi cần kiểm tra nhanh vài dấu hiệu nguy
          hiểm. Mất khoảng 30 giây.
        </Text>
      </View>

      <View style={styles.footer}>
        <Pressable
          testID="welcome-red-alert-btn"
          accessibilityRole="button"
          accessibilityLabel="Kiểm tra dấu hiệu nguy hiểm"
          onPress={() =>
            navigation.navigate('RedAlertScreening', { returnTo: 'Signup' })
          }
          style={({ pressed }) => [
            styles.primaryButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text numberOfLines={1} style={styles.primaryLabel}>
            Kiểm tra dấu hiệu nguy hiểm
          </Text>
        </Pressable>

        <Pressable
          testID="welcome-login-btn"
          accessibilityRole="button"
          accessibilityLabel="Tôi đã có tài khoản"
          onPress={() => navigation.navigate('Login')}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text numberOfLines={1} style={styles.secondaryLabel}>
            Tôi đã có tài khoản
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SLIDE_COLORS.background,
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    justifyContent: 'space-between',
  },
  heroCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  brandMark: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: SLIDE_COLORS.teal,
    marginBottom: 24,
  },
  title: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 25,
    lineHeight: 33,
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 290,
  },
  footer: {
    gap: 10,
    paddingTop: 12,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryLabel: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  secondaryButton: {
    minHeight: 54,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryLabel: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  pressed: {
    opacity: 0.88,
  },
});
