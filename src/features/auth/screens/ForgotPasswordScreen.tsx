import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { WarmCard } from '../../../core/ui/WarmCard';
import { useForgotPasswordMutation } from '../hooks';
import {
  forgotPasswordFormSchema,
  getAuthRecoveryErrorMessage,
  parseAuthIdentifier,
  type ForgotPasswordFormValues,
} from '../utils/authValidation';

type ForgotPasswordScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'ForgotPassword'
>;

const STACK_SCREEN_EDGES = ['left', 'right', 'bottom'] as const;

export function ForgotPasswordScreen({
  navigation,
}: ForgotPasswordScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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
      setSubmitError(getAuthRecoveryErrorMessage(error));
    }
  };

  return (
    <ScreenContainer
      testID="auth-forgot-password-screen"
      edges={STACK_SCREEN_EDGES}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Khôi phục mật khẩu</Text>
        <Text style={styles.subtitle}>
          Nhập số điện thoại hoặc email đã đăng ký để nhận mã OTP đặt lại mật
          khẩu
        </Text>
      </View>

      <ErrorBanner
        testID="forgot-error-banner"
        message={submitError}
        style={styles.bannerGap}
      />

      <WarmCard testID="forgot-form-card" style={styles.formCard}>
        <Controller
          control={control}
          name="identifier"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="forgot-identifier-input"
              label="Số điện thoại hoặc Email"
              required
              placeholder="Nhập số điện thoại hoặc email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.identifier?.message}
              containerStyle={styles.lastFieldGap}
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
      </WarmCard>

      <Pressable
        testID="forgot-go-otp-button"
        accessibilityRole="button"
        onPress={() => navigation.navigate('OtpResetPassword')}
        style={styles.linkButton}
      >
        <Text style={styles.linkPrompt}>
          Đã có mã OTP?{' '}
          <Text style={styles.linkText}>Đặt lại mật khẩu ngay</Text>
        </Text>
      </Pressable>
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
      fontSize: 22,
      lineHeight: 28,
      letterSpacing: -0.3,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
    },
    subtitle: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.label,
      lineHeight: 22,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xs,
    },
    bannerGap: {
      marginBottom: theme.spacing.md,
    },
    formCard: {
      width: '100%',
      padding: theme.spacing.mlg,
    },
    lastFieldGap: {
      marginBottom: theme.spacing.lg,
    },
    linkButton: {
      minHeight: theme.touchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: theme.spacing.md,
    },
    linkPrompt: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.regular,
    },
    linkText: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
  });
}
