import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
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

export function OtpResetPasswordScreen({
  navigation,
  route,
}: OtpResetPasswordScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const resetMutation = useResetPasswordMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
    <ScreenContainer testID="auth-otp-reset-password-screen">
      <View style={styles.header}>
        <Text
          style={[
            styles.title,
            { color: theme.colors.text, fontSize: theme.typography.title },
          ]}
        >
          Nhập OTP & Đặt lại mật khẩu
        </Text>
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.body,
              marginTop: theme.spacing.xs,
            },
          ]}
        >
          Nhập mã xác thực OTP đã gửi và thiết lập mật khẩu mới của bạn
        </Text>
      </View>

      <ErrorBanner
        testID="reset-error-banner"
        message={submitError}
        style={{ marginBottom: theme.spacing.md }}
      />

      {successMessage ? (
        <View
          testID="reset-success-banner"
          style={[
            styles.successBanner,
            {
              backgroundColor: theme.colors.successSurface,
              borderColor: theme.colors.success,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.successText,
              {
                color: theme.colors.success,
                fontSize: theme.typography.body,
              },
            ]}
          >
            {successMessage}
          </Text>
          <LargeButton
            testID="reset-back-to-login-button"
            label="Quay lại Đăng nhập"
            variant="secondary"
            onPress={() => navigation.navigate('Login')}
            style={{ marginTop: theme.spacing.md }}
          />
        </View>
      ) : null}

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
            containerStyle={{ marginBottom: theme.spacing.md }}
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
            containerStyle={{ marginBottom: theme.spacing.md }}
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
            secureTextEntry
            autoCapitalize="none"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.new_password?.message}
            containerStyle={{ marginBottom: theme.spacing.md }}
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
            secureTextEntry
            autoCapitalize="none"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.confirm_password?.message}
            containerStyle={{ marginBottom: theme.spacing.lg }}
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
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 20,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    lineHeight: 22,
  },
  successBanner: {
    borderWidth: 1.5,
  },
  successText: {
    fontWeight: '700',
  },
});
