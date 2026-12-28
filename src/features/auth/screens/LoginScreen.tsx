import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { SuccessBanner } from '../../../core/ui/SuccessBanner';
import { getAuthErrorMessage, useLoginMutation } from '../hooks';
import { usePostLoginDeviceToken } from '../hooks/usePostLoginDeviceToken';
import {
  loginFormSchema,
  parseAuthIdentifier,
  type LoginFormValues,
} from '../utils/authValidation';

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

const LOGIN_SCREEN_EDGES = ['top', 'bottom', 'left', 'right'] as const;

export function LoginScreen({
  navigation,
  route,
}: LoginScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const sessionExpiredMessage = useSessionStore(
    state => state.sessionExpiredMessage,
  );
  const sessionNoticeType = useSessionStore(state => state.sessionNoticeType);
  const loginMutation = useLoginMutation();
  const { registerDeviceTokenAfterLogin } = usePostLoginDeviceToken();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const prefillIdentifier = route?.params?.prefillIdentifier?.trim() ?? '';
  const hisNotice = route?.params?.hisNotice?.trim() || null;

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      identifier: prefillIdentifier,
      password: '',
    },
  });

  useEffect(() => {
    if (prefillIdentifier) {
      setValue('identifier', prefillIdentifier);
    }
  }, [prefillIdentifier, setValue]);

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    const identifierPayload = parseAuthIdentifier(values.identifier);
    try {
      await loginMutation.mutateAsync({
        ...identifierPayload,
        password: values.password,
      });
      registerDeviceTokenAfterLogin().catch(() => {});
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  const successMessage =
    !submitError && sessionNoticeType === 'success'
      ? sessionExpiredMessage
      : !submitError
      ? hisNotice
      : null;
  const errorMessage = successMessage
    ? null
    : submitError ??
      (sessionNoticeType === 'success' ? null : sessionExpiredMessage);

  return (
    <ScreenContainer
      testID="auth-login-screen"
      edges={LOGIN_SCREEN_EDGES}
      contentStyle={styles.screenContent}
    >
      <View style={styles.header}>
        <View
          testID="login-brand-logo"
          accessibilityLabel="Dr Mày Đay"
          style={styles.brandBadge}
        >
          <Text style={styles.brandLogoText}>MĐ</Text>
        </View>
        <Text testID="login-brand-title" style={styles.heading}>
          Dr Mày Đay
        </Text>
        <Text style={styles.subtitle}>
          Ứng dụng hỗ trợ quản lý bệnh án và theo dõi điều trị mày đay dành cho
          bác sĩ và bệnh nhân.
        </Text>
      </View>

      <SuccessBanner
        testID="login-success-banner"
        message={successMessage}
        style={styles.bannerGap}
      />

      <ErrorBanner
        testID="login-error-banner"
        message={errorMessage}
        style={styles.bannerGap}
      />

      <Pressable
        testID="login-red-alert-btn"
        accessibilityRole="button"
        accessibilityLabel="Kiểm tra dấu hiệu nguy hiểm"
        onPress={() =>
          navigation.navigate('RedAlertScreening', { returnTo: 'Login' })
        }
        style={({ pressed }) => [
          styles.redAlertEntry,
          pressed ? styles.redAlertEntryPressed : null,
        ]}
      >
        <View style={styles.redAlertIconWrap}>
          <AppIcon
            name="shield-alert"
            size={theme.icon.md}
            color={theme.colors.danger}
          />
        </View>
        <View style={styles.redAlertCopy}>
          <Text style={styles.redAlertTitle}>Kiểm tra dấu hiệu nguy hiểm</Text>
          <Text style={styles.redAlertSubtitle}>
            Sàng lọc khẩn cấp phản vệ trước khi đăng nhập
          </Text>
        </View>
        <AppIcon
          name="chevron-right"
          size={theme.icon.md}
          color={theme.colors.danger}
        />
      </Pressable>

      <View style={styles.formSection}>
        <Controller
          control={control}
          name="identifier"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="login-identifier-input"
              label="Số điện thoại hoặc Email"
              required
              placeholder="Số điện thoại hoặc email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.identifier?.message}
              containerStyle={styles.fieldGap}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="login-password-input"
              label="Mật khẩu"
              required
              placeholder="Nhập mật khẩu"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.password?.message}
              containerStyle={styles.lastFieldGap}
              rightAccessory={
                <Pressable
                  testID="login-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                  }
                  hitSlop={8}
                  onPress={() => setShowPassword(prev => !prev)}
                  style={styles.eyeButton}
                >
                  <AppIcon
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={theme.icon.md}
                    color={theme.colors.textMuted}
                  />
                </Pressable>
              }
            />
          )}
        />

        <LargeButton
          testID="login-submit-button"
          label="Đăng nhập"
          onPress={handleSubmit(onSubmit)}
          loading={loginMutation.isPending}
          disabled={isOffline}
        />

        <Pressable
          testID="login-forgot-password-button"
          accessibilityRole="button"
          onPress={() => navigation.navigate('ForgotPassword')}
          style={styles.forgotLinkButton}
        >
          <Text style={styles.forgotLinkText}>Quên mật khẩu?</Text>
        </Pressable>
      </View>

      <View testID="login-hospital-note" style={styles.noteBox}>
        <Text style={styles.noteText}>
          <Text style={styles.noteLead}>Lưu ý: </Text>
          Cổng đăng nhập dùng chung cho Bác sĩ và Bệnh nhân. Tài khoản bệnh nhân
          mới có thể đăng ký trực tiếp bên dưới.
        </Text>
      </View>

      <View style={styles.footerLinks}>
        <Pressable
          testID="login-signup-button"
          accessibilityRole="button"
          onPress={() => navigation.navigate('Signup')}
          style={styles.linkButton}
        >
          <Text style={styles.signupPromptText}>
            Chưa có tài khoản?{' '}
            <Text style={styles.signupActionText}>Đăng ký ngay</Text>
          </Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    screenContent: {
      paddingHorizontal: 22,
      paddingTop: 32,
    },
    header: {
      marginBottom: 22,
    },
    brandBadge: {
      width: 62,
      height: 62,
      borderRadius: theme.radii.xl,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      ...theme.shadows.cta,
    },
    brandLogoText: {
      color: theme.colors.onPrimary,
      fontSize: 26,
      lineHeight: 32,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
      letterSpacing: -0.5,
    },
    heading: {
      color: theme.colors.text,
      fontSize: 30,
      lineHeight: 36,
      letterSpacing: -0.6,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
      marginTop: theme.spacing.mlg,
      marginBottom: theme.spacing.sm,
    },
    subtitle: {
      color: theme.colors.textMuted,
      fontSize: 14,
      lineHeight: 22,
      fontFamily: theme.typography.fontFamily.regular,
    },
    bannerGap: {
      marginBottom: theme.spacing.md,
    },
    redAlertEntry: {
      minHeight: theme.touchTarget.button,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.smd,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.smd,
      marginBottom: theme.spacing.md,
      borderRadius: theme.radii.card,
      borderWidth: 1.5,
      borderColor: theme.colors.dangerBorder,
      backgroundColor: theme.colors.dangerSurface,
    },
    redAlertEntryPressed: {
      opacity: 0.9,
    },
    redAlertIconWrap: {
      width: 36,
      height: 36,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    redAlertCopy: {
      flex: 1,
    },
    redAlertTitle: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    redAlertSubtitle: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
    formSection: {
      width: '100%',
    },
    fieldGap: {
      marginBottom: theme.spacing.md,
    },
    lastFieldGap: {
      marginBottom: theme.spacing.lg,
    },
    eyeButton: {
      minWidth: 40,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    forgotLinkButton: {
      minHeight: theme.touchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.smd,
    },
    forgotLinkText: {
      color: theme.colors.primary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    noteBox: {
      marginTop: theme.spacing.sm,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surfaceSubtle,
      borderRadius: theme.radii.md,
      padding: theme.spacing.smd,
    },
    noteText: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.small,
      lineHeight: 18,
      fontFamily: theme.typography.fontFamily.regular,
    },
    noteLead: {
      color: theme.colors.text,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    footerLinks: {
      alignItems: 'center',
      marginTop: theme.spacing.md,
      paddingBottom: theme.spacing.lg,
    },
    linkButton: {
      minHeight: theme.touchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.sm,
    },
    signupPromptText: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.regular,
    },
    signupActionText: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
  });
}
