import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { AuthNavigator } from '../../../src/features/auth/navigation/AuthNavigator';
import { authRepository } from '../../../src/features/auth/api/authRepository';
import { resetAuthMockState } from '../../../src/features/auth/api/authMock';
import { loadPatientLocalBiometrics } from '../../../src/features/profile/storage/patientLocalBiometricsStore';
import {
  clearHisAccountHints,
  saveHisAccountHint,
} from '../../../src/features/auth/storage/hisAccountHintStore';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function renderAuthNavigator() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  return ReactTestRenderer.create(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <NavigationContainer>
            <AuthNavigator initialRouteName="Login" />
          </NavigationContainer>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('SignupScreen', () => {
  beforeEach(async () => {
    const mmkv = require('react-native-mmkv') as {
      __resetMockMmkv?: () => void;
    };
    mmkv.__resetMockMmkv?.();
    clearMedicalCache();
    resetAuthMockState();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('navigates from LoginScreen through Slide 4 steps 1.1 -> 1.2 and registers a new Patient via Mock adapter', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-signup-button' }).props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-signup-screen' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-visit-returning' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-visit-first-time' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-visit-first-time' })
        .props.onPress();
    });

    // HIS code input hidden when first-time visit is chosen
    expect(
      tree!.root.findAllByProps({ testID: 'signup-his-code-input' }).length,
    ).toBe(0);

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-step1-next-button' })
        .props.onPress();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-fullname-input' })
        .props.onChangeText('Lê Thị Mới');
      tree!.root
        .findByProps({ testID: 'signup-phone-input' })
        .props.onChangeText('0933445566');
      tree!.root
        .findByProps({ testID: 'signup-password-input' })
        .props.onChangeText('Password@123');
      tree!.root
        .findByProps({ testID: 'signup-confirm-password-input' })
        .props.onChangeText('Password@123');
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-submit-button' })
        .props.onPress();
    });

    expect(useSessionStore.getState().token).toBeTruthy();
    expect(useSessionStore.getState().role).toBe('PATIENT');
    expect(useSessionStore.getState().user?.fullName).toBe('Lê Thị Mới');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('submits his_code, date_of_birth, gender, and PATIENT role, and saves local biometrics in encrypted MMKV', async () => {
    const signupSpy = jest.spyOn(authRepository, 'signup').mockResolvedValue({
      token: 'jwt-patient-signup',
      role: 'PATIENT',
      user: {
        id: '99',
        role: 'PATIENT',
        fullName: 'Trần Thị Hoa',
        phone: '0955667788',
      },
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-signup-button' }).props.onPress();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-his-code-input' })
        .props.onChangeText('DL-2026-0123');
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-step1-next-button' })
        .props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'signup-role-doctor' }).length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-role-patient' }).length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-email-input' }).length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-his-note' }).length,
    ).toBeGreaterThan(0);

    // Open career dropdown and verify 5 options
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-career-selector' })
        .props.onPress();
    });
    expect(
      tree!.root.findAllByProps({ testID: 'signup-career-option-4' }).length,
    ).toBeGreaterThan(0);
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-career-option-1' })
        .props.onPress();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-fullname-input' })
        .props.onChangeText('Trần Thị Hoa');
      tree!.root
        .findByProps({ testID: 'signup-phone-input' })
        .props.onChangeText('0955667788');
      tree!.root
        .findByProps({ testID: 'signup-dob-input' })
        .props.onChangeText('1995-08-20');
      tree!.root
        .findByProps({ testID: 'signup-gender-female' })
        .props.onPress();
      tree!.root
        .findByProps({ testID: 'signup-height-input' })
        .props.onChangeText('158');
      tree!.root
        .findByProps({ testID: 'signup-weight-input' })
        .props.onChangeText('52');
      tree!.root
        .findByProps({ testID: 'signup-password-input' })
        .props.onChangeText('Password@123');
      tree!.root
        .findByProps({ testID: 'signup-confirm-password-input' })
        .props.onChangeText('Password@123');
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-submit-button' })
        .props.onPress();
    });

    expect(signupSpy).toHaveBeenCalledWith({
      full_name: 'Trần Thị Hoa',
      phone: '0955667788',
      date_of_birth: '1995-08-20',
      gender: 'Nữ',
      his_code: 'DL-2026-0123',
      password: 'Password@123',
      confirm_password: 'Password@123',
      role: 'PATIENT',
    });
    expect(signupSpy.mock.calls[0][0]).not.toHaveProperty('email');

    expect(loadPatientLocalBiometrics('99')).toEqual(
      expect.objectContaining({
        visitType: 'returning',
        hisCode: 'DL-2026-0123',
        heightCm: 158,
        weightKg: 52,
      }),
    );

    await act(async () => {
      tree!.unmount();
    });
  });

  it('blocks submit when height or weight is negative/invalid and omits his_code when first-time', async () => {
    const signupSpy = jest.spyOn(authRepository, 'signup').mockResolvedValue({
      token: 'jwt-patient-first',
      role: 'PATIENT',
      user: {
        id: '100',
        role: 'PATIENT',
        fullName: 'Phạm Văn An',
        phone: '0966778899',
      },
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-signup-button' }).props.onPress();
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-visit-first-time' })
        .props.onPress();
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-step1-next-button' })
        .props.onPress();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-fullname-input' })
        .props.onChangeText('Phạm Văn An');
      tree!.root
        .findByProps({ testID: 'signup-phone-input' })
        .props.onChangeText('0966778899');
      tree!.root
        .findByProps({ testID: 'signup-height-input' })
        .props.onChangeText('-150');
      tree!.root
        .findByProps({ testID: 'signup-weight-input' })
        .props.onChangeText('abc');
      tree!.root
        .findByProps({ testID: 'signup-password-input' })
        .props.onChangeText('Password@123');
      tree!.root
        .findByProps({ testID: 'signup-confirm-password-input' })
        .props.onChangeText('Password@123');
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-submit-button' })
        .props.onPress();
    });

    expect(signupSpy).not.toHaveBeenCalled();
    expect(
      tree!.root.findAllByProps({ testID: 'signup-height-error' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-weight-error' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-height-input' })
        .props.onChangeText('');
      tree!.root
        .findByProps({ testID: 'signup-weight-input' })
        .props.onChangeText('');
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-submit-button' })
        .props.onPress();
    });

    expect(signupSpy).toHaveBeenCalledTimes(1);
    expect(signupSpy.mock.calls[0][0]).not.toHaveProperty('his_code');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('routes returning patient directly to Login prefilled when HIS code matches a previously registered account on this device (Bug 1)', async () => {
    clearHisAccountHints();
    saveHisAccountHint({
      hisCode: 'DL-2026-9999',
      identifier: '0911223344',
      fullName: 'Phạm Văn B',
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-signup-button' }).props.onPress();
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-his-code-input' })
        .props.onChangeText('dl-2026-9999');
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-step1-next-button' })
        .props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root
        .findAllByProps({ testID: 'login-identifier-input' })
        .some(node => node.props.value === '0911223344'),
    ).toBe(true);
    expect(
      tree!.root.findAllByProps({ testID: 'login-success-banner' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('Bug 2: displays 8-72 password rule hint and rejects passwords shorter than 8 or longer than 72 chars', async () => {
    const signupSpy = jest.spyOn(authRepository, 'signup');
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-signup-button' }).props.onPress();
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-step1-next-button' })
        .props.onPress();
    });

    expect(
      tree!.root.findByProps({ testID: 'signup-password-rule-hint' }).props
        .children,
    ).toBe('Yêu cầu mật khẩu: từ 8 đến 72 ký tự.');

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-fullname-input' })
        .props.onChangeText('Nguyễn Test Pwd');
      tree!.root
        .findByProps({ testID: 'signup-phone-input' })
        .props.onChangeText('0988776655');
      tree!.root
        .findByProps({ testID: 'signup-password-input' })
        .props.onChangeText('123456');
      tree!.root
        .findByProps({ testID: 'signup-confirm-password-input' })
        .props.onChangeText('123456');
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-submit-button' })
        .props.onPress();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(signupSpy).not.toHaveBeenCalled();

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-password-input' })
        .props.onChangeText('A'.repeat(73));
      tree!.root
        .findByProps({ testID: 'signup-confirm-password-input' })
        .props.onChangeText('A'.repeat(73));
    });
    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-submit-button' })
        .props.onPress();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(signupSpy).not.toHaveBeenCalled();

    await act(async () => {
      tree!.unmount();
    });
  });
});
