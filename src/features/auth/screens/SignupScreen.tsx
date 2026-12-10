import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { UserRole } from '../../../contracts/auth.contract';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { SegmentedControl } from '../../../core/ui/SegmentedControl';
import { WarmCard } from '../../../core/ui/WarmCard';
import { getAuthErrorMessage, useSignupMutation } from '../hooks';
import {
  signupFormSchema,
  type SignupFormValues,
} from '../utils/authValidation';

type SignupScreenProps = NativeStackScreenProps<AuthStackParamList, 'Signup'>;

const STACK_SCREEN_EDGES = ['left', 'right', 'bottom'] as const;

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; testID: string }> =
  [
    { value: 'PATIENT', label: 'Bệnh nhân', testID: 'signup-role-patient' },
    { value: 'DOCTOR', label: 'Bác sĩ', testID: 'signup-role-doctor' },
  ];

export function SignupScreen({
  navigation,
}: SignupScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const signupMutation = useSignupMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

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
    <ScreenContainer testID="auth-signup-screen" edges={STACK_SCREEN_EDGES}>
      <View style={styles.header}>
        <Text style={styles.title}>Tạo tài khoản mới</Text>
        <Text style={styles.subtitle}>
          Đăng ký để bắt đầu khai báo y tế và theo dõi bệnh án
        </Text>
      </View>

      <ErrorBanner
        testID="signup-error-banner"
        message={submitError}
        style={styles.bannerGap}
      />

      <WarmCard testID="signup-form-card" style={styles.formCard}>
        <Controller
          control={control}
          name="role"
          render={({ field: { onChange, value } }) => (
            <View style={styles.fieldGap}>
              <Text style={styles.roleLabel}>Vai trò tài khoản *</Text>
              <SegmentedControl
                options={ROLE_OPTIONS}
                value={value}
                onChange={onChange}
                variant="grid"
              />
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
              placeholder="Nhập họ và tên"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.full_name?.message}
              containerStyle={styles.fieldGap}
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
              placeholder="Nhập số điện thoại"
              keyboardType="phone-pad"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.phone?.message}
              containerStyle={styles.fieldGap}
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
              placeholder="Nhập email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={value ?? ''}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.email?.message}
              containerStyle={styles.fieldGap}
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
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.password?.message}
              containerStyle={styles.fieldGap}
              rightAccessory={
                <Pressable
                  testID="signup-password-toggle"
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

        <Controller
          control={control}
          name="confirm_password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="signup-confirm-password-input"
              label="Xác nhận mật khẩu"
              required
              placeholder="Nhập lại mật khẩu"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.confirm_password?.message}
              containerStyle={styles.lastFieldGap}
              rightAccessory={
                <Pressable
                  testID="signup-confirm-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? 'Ẩn xác nhận mật khẩu'
                      : 'Hiện xác nhận mật khẩu'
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
          testID="signup-submit-button"
          label="Đăng ký"
          onPress={handleSubmit(onSubmit)}
          loading={signupMutation.isPending}
          disabled={isOffline}
        />
      </WarmCard>

      <Pressable
        testID="signup-back-to-login-button"
        accessibilityRole="button"
        onPress={() => navigation.navigate('Login')}
        style={styles.backLink}
      >
        <Text style={styles.backLinkPrompt}>
          Đã có tài khoản?{' '}
          <Text style={styles.backLinkText}>Quay lại Đăng nhập</Text>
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
    fieldGap: {
      marginBottom: theme.spacing.md,
    },
    lastFieldGap: {
      marginBottom: theme.spacing.lg,
    },
    roleLabel: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      marginBottom: theme.spacing.sm,
    },
    eyeButton: {
      minWidth: 40,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backLink: {
      minHeight: theme.touchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: theme.spacing.md,
    },
    backLinkPrompt: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.regular,
    },
    backLinkText: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
  });
}
