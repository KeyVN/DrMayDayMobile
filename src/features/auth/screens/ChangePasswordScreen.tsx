import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { getAuthErrorMessage, useChangePasswordMutation } from '../hooks';
import {
  changePasswordFormSchema,
  type ChangePasswordFormValues,
} from '../utils/authValidation';

export function ChangePasswordScreen(): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const changePasswordMutation = useChangePasswordMutation();
  const [submitError, setSubmitError] = useState<string | null>(null);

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
    <ScreenContainer testID="change-password-screen">
      <View style={styles.header}>
        <Text
          style={[
            styles.title,
            { color: theme.colors.text, fontSize: theme.typography.title },
          ]}
        >
          Đổi mật khẩu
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
          Sau khi đổi mật khẩu thành công, phiên hiện tại sẽ được đăng xuất để
          bảo mật tài khoản
        </Text>
      </View>

      <ErrorBanner
        testID="change-password-error-banner"
        message={submitError}
        style={{ marginBottom: theme.spacing.md }}
      />

      <Controller
        control={control}
        name="old_password"
        render={({ field: { onChange, onBlur, value } }) => (
          <FormField
            testID="change-old-password-input"
            label="Mật khẩu hiện tại"
            required
            placeholder="Nhập mật khẩu hiện tại"
            secureTextEntry
            autoCapitalize="none"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            errorMessage={errors.old_password?.message}
            containerStyle={{ marginBottom: theme.spacing.md }}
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
            testID="change-confirm-password-input"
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
        testID="change-password-submit-button"
        label="Cập nhật mật khẩu"
        onPress={handleSubmit(onSubmit)}
        loading={changePasswordMutation.isPending}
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
});
