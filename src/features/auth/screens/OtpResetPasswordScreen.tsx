import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { getAuthErrorMessage, useResetPasswordMutation } from '../hooks';
import {
  otpResetPasswordFormSchema,
  parseAuthIdentifier,
  type OtpResetPasswordFormValues,
} from '../utils/authValidation';

type OtpResetPasswordScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'OtpResetPassword'
>;

const STACK_SCREEN_EDGES = ['left', 'right', 'bottom'] as const;

export function OtpResetPasswordScreen({
  navigation,
  route,
}: OtpResetPasswordScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const resetMutation = useResetPasswordMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const initialIdentifier = route.params?.phone ?? route.params?.email ?? '';

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<OtpResetPasswordFormValues>({
    resolver: zodResolver(otpResetPasswordFormSchema),
    defaultValues: {
      identifier: initialIdentifier,
      otp: '',
      new_password: '',
      confirm_password: '',
    },
  });

  const onSubmit = async (values: OtpResetPasswordFormValues) => {
    setSubmitError(null);
    setSuccessMessage(null);
    const identifierPayload = parseAuthIdentifier(values.identifier);
    try {
      const result = await resetMutation.mutateAsync({
        ...identifierPayload,
        otp: values.otp.trim(),
        new_password: values.new_password,
        confirm_password: values.confirm_password,
      });
      setSuccessMessage(result.message);
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  return (
    <ScreenContainer
      testID="auth-otp-reset-password-screen"
      edges={STACK_SCREEN_EDGES}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Nhập OTP & Đặt lại mật khẩu</Text>
        <Text style={styles.subtitle}>
          Nhập mã xác thực OTP đã gửi và thiết lập mật khẩu mới của bạn
        </Text>
      </View>

      <ErrorBanner
        testID="reset-error-banner"
        message={submitError}
        style={styles.bannerGap}
      />

      {successMessage ? (
        <View testID="reset-success-banner" style={styles.successBanner}>
          <View style={styles.successHeaderRow}>
            <AppIcon
              name="check-circle"
              size={18}
              color={theme.colors.success}
            />
            <Text style={styles.successText}>{successMessage}</Text>
          </View>
          <LargeButton
            testID="reset-back-to-login-button"
            label="Quay lại Đăng nhập"
            variant="secondary"
            onPress={() => navigation.navigate('Login')}
            style={styles.backToLoginButton}
          />
        </View>
      ) : null}

      <View style={styles.formCard}>
        <Controller
          control={control}
          name="identifier"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="reset-identifier-input"
              label="Số điện thoại hoặc Email"
              required
              placeholder="0912345678"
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
          name="otp"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="reset-otp-input"
              label="Mã OTP"
              required
              placeholder="Nhập mã OTP 6 chữ số"
              keyboardType="number-pad"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.otp?.message}
              containerStyle={styles.fieldGap}
            />
          )}
        />

        <Controller
          control={control}
          name="new_password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="reset-new-password-input"
              label="Mật khẩu mới"
              required
              placeholder="Tối thiểu 6 ký tự"
              secureTextEntry={!showNewPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.new_password?.message}
              containerStyle={styles.fieldGap}
              rightAccessory={
                <Pressable
                  testID="reset-new-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'
                  }
                  hitSlop={8}
                  onPress={() => setShowNewPassword(prev => !prev)}
                  style={styles.eyeButton}
                >
                  <AppIcon
                    name={showNewPassword ? 'eye-off' : 'eye'}
                    size={theme.icon.md}
                    color={theme.colors.textMuted}
                  />
                </Pressable>
              }
            />
          )}
        />

        <Controller
          control={control}
          name="confirm_password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="reset-confirm-password-input"
              label="Xác nhận mật khẩu mới"
              required
              placeholder="Nhập lại mật khẩu mới"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.confirm_password?.message}
              containerStyle={styles.lastFieldGap}
              rightAccessory={
                <Pressable
                  testID="reset-confirm-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? 'Ẩn xác nhận mật khẩu mới'
                      : 'Hiện xác nhận mật khẩu mới'
                  }
                  hitSlop={8}
                  onPress={() => setShowConfirmPassword(prev => !prev)}
                  style={styles.eyeButton}
                >
                  <AppIcon
                    name={showConfirmPassword ? 'eye-off' : 'eye'}
                    size={theme.icon.md}
                    color={theme.colors.textMuted}
                  />
                </Pressable>
              }
            />
          )}
        />

        <LargeButton
          testID="reset-submit-button"
          label="Xác nhận đặt lại mật khẩu"
          onPress={handleSubmit(onSubmit)}
          loading={resetMutation.isPending}
          disabled={isOffline}
        />
      </View>
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    header: {
      marginBottom: theme.spacing.mlg,
    },
    title: {
      color: theme.colors.text,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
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
    successBanner: {
      backgroundColor: theme.colors.successSurface,
      borderWidth: 1,
      borderLeftWidth: 4,
      borderColor: theme.colors.successBorder,
      borderLeftColor: theme.colors.success,
      borderRadius: theme.radii.md,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.md,
    },
    successHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    successText: {
      flex: 1,
      color: theme.colors.success,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    backToLoginButton: {
      marginTop: theme.spacing.md,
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
  });
}
