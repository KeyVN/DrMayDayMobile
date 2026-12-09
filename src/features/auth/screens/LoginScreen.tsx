import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Svg, { Path } from 'react-native-svg';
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
}: LoginScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const sessionExpiredMessage = useSessionStore(
    state => state.sessionExpiredMessage,
  );
  const loginMutation = useLoginMutation();
  const { registerDeviceTokenAfterLogin } = usePostLoginDeviceToken();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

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

  const bannerMessage = submitError ?? sessionExpiredMessage;

  return (
    <ScreenContainer testID="auth-login-screen" edges={LOGIN_SCREEN_EDGES}>
      <View style={styles.header}>
        <View style={styles.brandBadge}>
          <Svg
            width={28}
            height={28}
            viewBox="0 0 24 24"
            fill="none"
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            <Path
              d="M12 2.5L4.5 5.75V11.5C4.5 16.35 7.7 20.65 12 21.75C16.3 20.65 19.5 16.35 19.5 11.5V5.75L12 2.5Z"
              stroke={theme.colors.primary}
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
            <Path
              d="M12 8.25V14.75M8.75 11.5H15.25"
              stroke={theme.colors.primary}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
        </View>
        <Text style={styles.heading}>DrMayDay</Text>
        <Text style={styles.subtitle}>
          Đăng nhập để quản lý hồ sơ bệnh án và theo dõi điều trị
        </Text>
      </View>

      <ErrorBanner
        testID="login-error-banner"
        message={bannerMessage}
        style={styles.bannerGap}
      />

      <View style={styles.formCard}>
        <Controller
          control={control}
          name="identifier"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="login-identifier-input"
              label="Số điện thoại hoặc Email"
              required
              placeholder="Ví dụ: 0912345678 hoặc email@domain.vn"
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
    header: {
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.lg,
    },
    brandBadge: {
      width: 56,
      height: 56,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.primarySoft,
      borderWidth: 1,
      borderColor: theme.colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.md,
    },
    heading: {
      color: theme.colors.primary,
      fontSize: theme.typography.heading,
      lineHeight: theme.typography.lineHeight.heading,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    subtitle: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      marginTop: theme.spacing.xs,
    },
    bannerGap: {
      marginBottom: theme.spacing.md,
    },
    formCard: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.lg,
      ...theme.shadows.sm,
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
      fontWeight: theme.typography.fontWeight.semibold,
    },
    footerLinks: {
      alignItems: 'center',
      marginTop: theme.spacing.lg,
    },
    linkButton: {
      minHeight: theme.touchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.smd,
    },
    signupPromptText: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
    },
    signupActionText: {
      color: theme.colors.primary,
      fontWeight: theme.typography.fontWeight.semibold,
    },
  });
}
