import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import { getAuthErrorMessage, useForgotPasswordMutation } from '../hooks';
import {
  forgotPasswordFormSchema,
  parseAuthIdentifier,
  type ForgotPasswordFormValues,
} from '../utils/authValidation';

type ForgotPasswordScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'ForgotPassword'
>;

export function ForgotPasswordScreen({
  navigation,
}: ForgotPasswordScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const forgotMutation = useForgotPasswordMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: {
      identifier: '',
    },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setSubmitError(null);
    const identifierPayload = parseAuthIdentifier(values.identifier);
    try {
      await forgotMutation.mutateAsync(identifierPayload);
      navigation.navigate('OtpResetPassword', identifierPayload);
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  return (
    <ScreenContainer testID="auth-forgot-password-screen">
      <View style={styles.header}>
        <Text
          style={[
            styles.title,
            { color: theme.colors.text, fontSize: theme.typography.title },
          ]}
        >
          Khôi phục mật khẩu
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
          Nhập số điện thoại hoặc email đã đăng ký để nhận mã OTP đặt lại mật
          khẩu
        </Text>
      </View>

      <ErrorBanner
        testID="forgot-error-banner"
        message={submitError}
        style={{ marginBottom: theme.spacing.md }}
      />

      <Controller
        control={control}
        name="identifier"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            testID="forgot-identifier-input"
            label="Số điện thoại hoặc Email"
            required
            placeholder="0912345678"
            autoCapitalize="none"
            keyboardType="email-address"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.identifier?.message}
            containerStyle={{ marginBottom: theme.spacing.lg }}
          />
        )}
      />

      <LargeButton
        testID="forgot-submit-button"
        label="Gửi mã OTP"
        onPress={handleSubmit(onSubmit)}
        loading={forgotMutation.isPending}
        disabled={isOffline}
      />

      <Pressable
        testID="forgot-go-otp-button"
        accessibilityRole="button"
        onPress={() => navigation.navigate('OtpResetPassword')}
        style={[
          styles.linkButton,
          { minHeight: theme.touchTarget.min, marginTop: theme.spacing.md },
        ]}
      >
        <Text
          style={[
            styles.linkText,
            { color: theme.colors.primary, fontSize: theme.typography.label },
          ]}
        >
          Đã có mã OTP? Đặt lại mật khẩu ngay
        </Text>
      </Pressable>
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
  linkButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: {
    fontWeight: '600',
  },
});
