import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { getMedicalMmkv } from '../../../src/core/storage/mmkvStorage';
import { AuthNavigator } from '../../../src/features/auth/navigation/AuthNavigator';
import { ChangePasswordScreen } from '../../../src/features/auth/screens/ChangePasswordScreen';
import { authRepository } from '../../../src/features/auth/api/authRepository';
import { ApiError } from '../../../src/core/api/apiClient';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function renderWithProviders(element: React.ReactElement) {
  return ReactTestRenderer.create(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <NavigationContainer>{element}</NavigationContainer>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('Recovery & Password Screens (ForgotPassword, OtpResetPassword, ChangePassword)', () => {
  beforeEach(async () => {
    await useSessionStore.getState().clearSessionAndSensitiveCache();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('completes ForgotPassword -> OtpResetPassword flow with prefilled phone and OTP reset', async () => {
    const forgotSpy = jest
      .spyOn(authRepository, 'forgotPassword')
      .mockResolvedValue({ message: 'Đã gửi mã OTP.' });
    const resetSpy = jest
      .spyOn(authRepository, 'resetPassword')
      .mockResolvedValue({ message: 'Đặt lại mật khẩu thành công.' });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderWithProviders(<AuthNavigator initialRouteName="Login" />);
    });

    // Navigate Login -> ForgotPassword
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'login-forgot-password-button' })
        .props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-forgot-password-screen' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'forgot-identifier-input' })
        .props.onChangeText('0912345678');
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'forgot-submit-button' })
        .props.onPress();
    });

    expect(forgotSpy).toHaveBeenCalledWith({ phone: '0912345678' });

    // Should now be on OtpResetPasswordScreen with prefilled phone
    expect(
      tree!.root.findAllByProps({ testID: 'auth-otp-reset-password-screen' })
        .length,
    ).toBeGreaterThan(0);

    const prefilledIdentifier = tree!.root.findByProps({
      testID: 'reset-identifier-input',
    });
    expect(prefilledIdentifier.props.value).toBe('0912345678');

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'reset-otp-input' })
        .props.onChangeText('123456');
      tree!.root
        .findByProps({ testID: 'reset-new-password-input' })
        .props.onChangeText('NewPass@123');
      tree!.root
        .findByProps({ testID: 'reset-confirm-password-input' })
        .props.onChangeText('NewPass@123');
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'reset-submit-button' }).props.onPress();
    });

    expect(resetSpy).toHaveBeenCalledWith({
      phone: '0912345678',
      otp: '123456',
      new_password: 'NewPass@123',
      confirm_password: 'NewPass@123',
    });

    expect(
      tree!.root.findAllByProps({ testID: 'reset-success-banner' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('submits ChangePasswordScreen, calls repository with old_password, and clears session + MMKV cache', async () => {
    await useSessionStore.getState().setSession({
      token: 'active-jwt-token',
      role: 'PATIENT',
      user: {
        id: '2',
        role: 'PATIENT',
        fullName: 'Nguyễn Văn A',
        phone: '0912345678',
      },
    });
    getMedicalMmkv().set('sensitive-record', 'secret');

    const changeSpy = jest
      .spyOn(authRepository, 'changePassword')
      .mockResolvedValue({ message: 'Đổi mật khẩu thành công' });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderWithProviders(<ChangePasswordScreen />);
    });

    expect(
      tree!.root.findAllByProps({ testID: 'change-password-screen' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'change-old-password-input' })
        .props.onChangeText('Patient@123');
      tree!.root
        .findByProps({ testID: 'change-new-password-input' })
        .props.onChangeText('Patient@456');
      tree!.root
        .findByProps({ testID: 'change-confirm-password-input' })
        .props.onChangeText('Patient@456');
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'change-password-submit-button' })
        .props.onPress();
    });

    expect(changeSpy).toHaveBeenCalledWith({
      old_password: 'Patient@123',
      new_password: 'Patient@456',
      confirm_password: 'Patient@456',
    });

    expect(useSessionStore.getState().token).toBeNull();
    expect(useSessionStore.getState().sessionExpiredMessage).toContain(
      'Đổi mật khẩu thành công',
    );
    expect(getMedicalMmkv().getString('sensitive-record')).toBeUndefined();

    await act(async () => {
      tree!.unmount();
    });
  });

  it('renders V3 Warm Paper surface and WarmCard on ForgotPasswordScreen and ChangePasswordScreen', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderWithProviders(<AuthNavigator initialRouteName="Login" />);
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'login-forgot-password-button' })
        .props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'forgot-form-card' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });

    await act(async () => {
      tree = renderWithProviders(<ChangePasswordScreen />);
    });

    expect(
      tree!.root.findAllByProps({ testID: 'change-password-form-card' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('blocks email identifier on ForgotPasswordScreen and OtpResetPasswordScreen', async () => {
    const forgotSpy = jest.spyOn(authRepository, 'forgotPassword');
    const resetSpy = jest.spyOn(authRepository, 'resetPassword');

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderWithProviders(<AuthNavigator initialRouteName="Login" />);
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'login-forgot-password-button' })
        .props.onPress();
    });

    const forgotInput = tree!.root.findByProps({
      testID: 'forgot-identifier-input',
    });
    expect(forgotInput.props.keyboardType).toBe('phone-pad');
    expect(forgotInput.props.placeholder).toBe('Nhập số điện thoại (10 số)');

    await act(async () => {
      forgotInput.props.onChangeText('patient@drmayday.vn');
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'forgot-submit-button' })
        .props.onPress();
    });

    expect(forgotSpy).not.toHaveBeenCalled();
    expect(
      tree!.root.findByProps({ testID: 'forgot-identifier-input-error' }).props
        .children,
    ).toBe('Số điện thoại không hợp lệ (10 chữ số, bắt đầu bằng 0 hoặc +84).');

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'forgot-go-otp-button' })
        .props.onPress();
    });

    const resetInput = tree!.root.findByProps({
      testID: 'reset-identifier-input',
    });
    expect(resetInput.props.keyboardType).toBe('phone-pad');
    expect(resetInput.props.placeholder).toBe('Nhập số điện thoại (10 số)');

    await act(async () => {
      resetInput.props.onChangeText('patient@drmayday.vn');
      tree!.root
        .findByProps({ testID: 'reset-otp-input' })
        .props.onChangeText('123456');
      tree!.root
        .findByProps({ testID: 'reset-new-password-input' })
        .props.onChangeText('NewPass@123');
      tree!.root
        .findByProps({ testID: 'reset-confirm-password-input' })
        .props.onChangeText('NewPass@123');
    });
    await act(async () => {
      tree!.root.findByProps({ testID: 'reset-submit-button' }).props.onPress();
    });

    expect(resetSpy).not.toHaveBeenCalled();
    expect(
      tree!.root.findByProps({ testID: 'reset-identifier-input-error' }).props
        .children,
    ).toBe('Số điện thoại không hợp lệ (10 chữ số, bắt đầu bằng 0 hoặc +84).');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('shows friendly Vietnamese error when ForgotPasswordScreen or OtpResetPasswordScreen receives HTTP 500', async () => {
    jest.spyOn(authRepository, 'forgotPassword').mockRejectedValueOnce(
      new ApiError('Internal Server Error', {
        status: 500,
        code: '1012',
      }),
    );

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderWithProviders(<AuthNavigator initialRouteName="Login" />);
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'login-forgot-password-button' })
        .props.onPress();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'forgot-identifier-input' })
        .props.onChangeText('0912345678');
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'forgot-submit-button' })
        .props.onPress();
    });

    expect(
      tree!.root.findByProps({ testID: 'forgot-error-banner' }).props.message,
    ).toBe('Lỗi hệ thống máy chủ. Vui lòng thử lại sau.');

    // Proceed to OTP reset screen and verify HTTP 500 handling there too
    jest.spyOn(authRepository, 'resetPassword').mockRejectedValueOnce(
      new ApiError('Database crashed', {
        status: 500,
        code: 'UNKNOWN',
      }),
    );

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'forgot-go-otp-button' })
        .props.onPress();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'reset-identifier-input' })
        .props.onChangeText('0912345678');
      tree!.root
        .findByProps({ testID: 'reset-otp-input' })
        .props.onChangeText('123456');
      tree!.root
        .findByProps({ testID: 'reset-new-password-input' })
        .props.onChangeText('NewPass@123');
      tree!.root
        .findByProps({ testID: 'reset-confirm-password-input' })
        .props.onChangeText('NewPass@123');
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'reset-submit-button' }).props.onPress();
    });

    expect(
      tree!.root.findByProps({ testID: 'reset-error-banner' }).props.message,
    ).toBe('Lỗi hệ thống máy chủ. Vui lòng thử lại sau.');

    await act(async () => {
      tree!.unmount();
    });
  });
});
