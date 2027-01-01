import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { WarmCard } from '../../../core/ui/WarmCard';
import { getAuthErrorMessage, useChangePasswordMutation } from '../hooks';
import {
  changePasswordFormSchema,
  PASSWORD_RULE_HINT,
  type ChangePasswordFormValues,
} from '../utils/authValidation';

const STACK_SCREEN_EDGES = ['left', 'right', 'bottom'] as const;

export function ChangePasswordScreen(): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const changePasswordMutation = useChangePasswordMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      old_password: '',
      new_password: '',
      confirm_password: '',
    },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setSubmitError(null);
    try {
      await changePasswordMutation.mutateAsync({
        old_password: values.old_password,
        new_password: values.new_password,
        confirm_password: values.confirm_password,
      });
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  return (
    <ScreenContainer testID="change-password-screen" edges={STACK_SCREEN_EDGES}>
      <View style={styles.header}>
        <Text style={styles.title}>Đổi mật khẩu</Text>
        <Text style={styles.subtitle}>
          Sau khi đổi mật khẩu thành công, phiên hiện tại sẽ được đăng xuất để
          bảo mật tài khoản
        </Text>
      </View>

      <ErrorBanner
        testID="change-password-error-banner"
        message={submitError}
        style={styles.bannerGap}
      />

      <WarmCard testID="change-password-form-card" style={styles.formCard}>
        <Controller
          control={control}
          name="old_password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="change-old-password-input"
              label="Mật khẩu hiện tại"
              required
              placeholder="Nhập mật khẩu hiện tại"
              secureTextEntry={!showOldPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.old_password?.message}
              containerStyle={styles.fieldGap}
              rightAccessory={
                <Pressable
                  testID="change-old-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showOldPassword
                      ? 'Ẩn mật khẩu hiện tại'
                      : 'Hiện mật khẩu hiện tại'
                  }
                  hitSlop={8}
                  onPress={() => setShowOldPassword(prev => !prev)}
                  style={styles.eyeButton}
                >
                  <AppIcon
                    name={showOldPassword ? 'eye-off' : 'eye'}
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
          name="new_password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              testID="change-new-password-input"
              label="Mật khẩu mới"
              required
              placeholder="Từ 8 đến 72 ký tự"
              helperText={PASSWORD_RULE_HINT}
              secureTextEntry={!showNewPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              errorMessage={errors.new_password?.message}
              containerStyle={styles.fieldGap}
              rightAccessory={
                <Pressable
                  testID="change-new-password-toggle"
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
              testID="change-confirm-password-input"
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
                  testID="change-confirm-password-toggle"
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
          testID="change-password-submit-button"
          label="Cập nhật mật khẩu"
          onPress={handleSubmit(onSubmit)}
          loading={changePasswordMutation.isPending}
          disabled={isOffline}
        />
      </WarmCard>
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
    eyeButton: {
      minWidth: 40,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
