import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { UserRole } from '../../../contracts/auth.contract';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { getAuthErrorMessage, useSignupMutation } from '../hooks';
import {
  signupFormSchema,
  type SignupFormValues,
} from '../utils/authValidation';

type SignupScreenProps = NativeStackScreenProps<AuthStackParamList, 'Signup'>;

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; testID: string }> =
  [
    { value: 'PATIENT', label: 'Bệnh nhân', testID: 'signup-role-patient' },
    { value: 'DOCTOR', label: 'Bác sĩ', testID: 'signup-role-doctor' },
  ];

export function SignupScreen({
  navigation,
}: SignupScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const signupMutation = useSignupMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      email: '',
      password: '',
      confirm_password: '',
      role: 'PATIENT',
    },
  });

  const onSubmit = async (values: SignupFormValues) => {
    setSubmitError(null);
    try {
      await signupMutation.mutateAsync({
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        email: values.email?.trim() || undefined,
        password: values.password,
        confirm_password: values.confirm_password,
        role: values.role,
      });
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  return (
    <ScreenContainer testID="auth-signup-screen">
      <View style={styles.header}>
        <Text
          style={[
            styles.title,
            { color: theme.colors.text, fontSize: theme.typography.title },
          ]}
        >
          Tạo tài khoản mới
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
          Đăng ký để bắt đầu khai báo y tế và theo dõi bệnh án
        </Text>
      </View>

      <ErrorBanner
        testID="signup-error-banner"
        message={submitError}
        style={{ marginBottom: theme.spacing.md }}
      />

      <Controller
        control={control}
        name="role"
        render={({ field: { onChange, value } }) => (
          <View style={{ marginBottom: theme.spacing.md }}>
            <Text
              style={[
                styles.roleLabel,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.label,
                  marginBottom: theme.spacing.xs,
                },
              ]}
            >
              Vai trò tài khoản *
            </Text>
            <View style={styles.roleRow}>
              {ROLE_OPTIONS.map(option => {
                const selected = value === option.value;
                return (
                  <Pressable
                    key={option.value}
                    testID={option.testID}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => onChange(option.value)}
                    style={[
                      styles.roleChip,
                      {
                        minHeight: theme.touchTarget.min,
                        borderRadius: theme.radii.md,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.primary
                          : theme.colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleChipText,
                        {
                          color: selected
                            ? theme.colors.onPrimary
                            : theme.colors.text,
                          fontSize: theme.typography.label,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      />

      <Controller
        control={control}
        name="full_name"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            testID="signup-fullname-input"
            label="Họ và tên"
            required
            placeholder="Nguyễn Văn A"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.full_name?.message}
            containerStyle={{ marginBottom: theme.spacing.md }}
          />
        )}
      />

      <Controller
        control={control}
        name="phone"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            testID="signup-phone-input"
            label="Số điện thoại"
            required
            placeholder="0912345678"
            keyboardType="phone-pad"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.phone?.message}
            containerStyle={{ marginBottom: theme.spacing.md }}
          />
        )}
      />

      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            testID="signup-email-input"
            label="Email (tùy chọn)"
            placeholder="email@domain.vn"
            autoCapitalize="none"
            keyboardType="email-address"
            value={value ?? ''}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.email?.message}
            containerStyle={{ marginBottom: theme.spacing.md }}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            testID="signup-password-input"
            label="Mật khẩu"
            required
            placeholder="Tối thiểu 6 ký tự"
            secureTextEntry
            autoCapitalize="none"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.password?.message}
            containerStyle={{ marginBottom: theme.spacing.md }}
          />
        )}
      />

      <Controller
        control={control}
        name="confirm_password"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            testID="signup-confirm-password-input"
            label="Xác nhận mật khẩu"
            required
            placeholder="Nhập lại mật khẩu"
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
        testID="signup-submit-button"
        label="Đăng ký"
        onPress={handleSubmit(onSubmit)}
        loading={signupMutation.isPending}
        disabled={isOffline}
      />

      <Pressable
        testID="signup-back-to-login-button"
        accessibilityRole="button"
        onPress={() => navigation.navigate('Login')}
        style={[
          styles.backLink,
          { minHeight: theme.touchTarget.min, marginTop: theme.spacing.md },
        ]}
      >
        <Text
          style={[
            styles.backLinkText,
            { color: theme.colors.primary, fontSize: theme.typography.label },
          ]}
        >
          Đã có tài khoản? Quay lại Đăng nhập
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
  roleLabel: {
    fontWeight: '600',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  roleChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    paddingHorizontal: 12,
  },
  roleChipText: {
    fontWeight: '700',
  },
  backLink: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLinkText: {
    fontWeight: '600',
  },
});
