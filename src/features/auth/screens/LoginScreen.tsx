import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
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

export function LoginScreen({
  navigation,
}: LoginScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const sessionExpiredMessage = useSessionStore(
    state => state.sessionExpiredMessage,
  );
  const loginMutation = useLoginMutation();
  const { registerDeviceTokenAfterLogin } = usePostLoginDeviceToken();
  const [submitError, setSubmitError] = useState<string | null>(null);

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
    <ScreenContainer testID="auth-login-screen">
      <View style={styles.header}>
        <Text
          style={[
            styles.heading,
            {
              color: theme.colors.primary,
              fontSize: theme.typography.heading,
            },
          ]}
        >
          DrMayDay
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
          Đăng nhập để quản lý hồ sơ bệnh án và theo dõi điều trị
        </Text>
      </View>

      <ErrorBanner
        testID="login-error-banner"
        message={bannerMessage}
        style={{ marginBottom: theme.spacing.md }}
      />

      <View style={styles.form}>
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
              containerStyle={{ marginBottom: theme.spacing.md }}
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
              secureTextEntry
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.password?.message}
              containerStyle={{ marginBottom: theme.spacing.lg }}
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

        <View style={[styles.links, { marginTop: theme.spacing.lg }]}>
          <Pressable
            testID="login-forgot-password-button"
            accessibilityRole="button"
            onPress={() => navigation.navigate('ForgotPassword')}
            style={[styles.linkButton, { minHeight: theme.touchTarget.min }]}
          >
            <Text
              style={[
                styles.linkText,
                {
                  color: theme.colors.primary,
                  fontSize: theme.typography.label,
                },
              ]}
            >
              Quên mật khẩu?
            </Text>
          </Pressable>

          <Pressable
            testID="login-signup-button"
            accessibilityRole="button"
            onPress={() => navigation.navigate('Signup')}
            style={[styles.linkButton, { minHeight: theme.touchTarget.min }]}
          >
            <Text
              style={[
                styles.linkText,
                {
                  color: theme.colors.secondary,
                  fontSize: theme.typography.label,
                },
              ]}
            >
              Chưa có tài khoản? Đăng ký ngay
            </Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: 16,
    marginBottom: 24,
  },
  heading: {
    fontWeight: '800',
  },
  subtitle: {
    lineHeight: 22,
  },
  form: {
    width: '100%',
  },
  links: {
    alignItems: 'center',
    gap: 8,
  },
  linkButton: {
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  linkText: {
    fontWeight: '600',
  },
});
