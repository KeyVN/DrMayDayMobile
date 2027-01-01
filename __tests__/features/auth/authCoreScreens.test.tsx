import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { AuthNavigator } from '../../../src/features/auth/navigation/AuthNavigator';
import { authRepository } from '../../../src/features/auth/api/authRepository';
import { resetAuthMockState } from '../../../src/features/auth/api/authMock';
import { useLogoutMutation } from '../../../src/features/auth/hooks';
import { apiClient } from '../../../src/core/api/apiClient';
import { triageRepository } from '../../../src/features/triage/api/triageRepository';
import {
  loadPendingRedAlertSession,
  savePendingRedAlertSession,
} from '../../../src/features/triage/storage/pendingRedAlertStore';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

import type { AuthStackParamList } from '../../../src/core/navigation/routeTypes';

function renderAuthNavigator(
  initialRouteName: keyof AuthStackParamList = 'Login',
) {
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
            <AuthNavigator initialRouteName={initialRouteName} />
          </NavigationContainer>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('Core Auth UI & AuthNavigator (LoginScreen)', () => {
  beforeEach(async () => {
    resetAuthMockState();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders LoginScreen with session expired banner when redirected after 401/9998/3003', async () => {
    useSessionStore.setState({
      sessionExpiredMessage:
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBeGreaterThan(0);

    const banner = tree!.root.findByProps({ testID: 'login-error-banner' });
    expect(banner.props.message).toContain('Phiên đăng nhập đã hết hạn');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('validates login inputs and signs in with phone number to populate sessionStore', async () => {
    const loginSpy = jest.spyOn(authRepository, 'login').mockResolvedValue({
      token: 'jwt-patient-login',
      role: 'PATIENT',
      user: {
        id: '2',
        role: 'PATIENT',
        fullName: 'Nguyễn Văn A',
        phone: '0912345678',
      },
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    const identifierInput = tree!.root.findByProps({
      testID: 'login-identifier-input',
    });
    const passwordInput = tree!.root.findByProps({
      testID: 'login-password-input',
    });
    const submitBtn = tree!.root.findByProps({ testID: 'login-submit-button' });

    await act(async () => {
      identifierInput.props.onChangeText('0912345678');
      passwordInput.props.onChangeText('Patient@123');
    });

    await act(async () => {
      submitBtn.props.onPress();
    });

    expect(loginSpy).toHaveBeenCalledWith({
      phone: '0912345678',
      password: 'Patient@123',
    });
    expect(useSessionStore.getState().token).toBe('jwt-patient-login');
    expect(useSessionStore.getState().role).toBe('PATIENT');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('blocks email identifier on LoginScreen and enforces phone-only input', async () => {
    const loginSpy = jest.spyOn(authRepository, 'login');

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    const identifierField = tree!.root.findByProps({
      testID: 'login-identifier-input',
    });
    expect(identifierField.props.keyboardType).toBe('phone-pad');
    expect(identifierField.props.placeholder).toBe(
      'Nhập số điện thoại (10 số)',
    );

    await act(async () => {
      identifierField.props.onChangeText('doctor@drmayday.vn');
      tree!.root
        .findByProps({ testID: 'login-password-input' })
        .props.onChangeText('Doctor@123');
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-submit-button' }).props.onPress();
    });

    expect(loginSpy).not.toHaveBeenCalled();
    expect(
      tree!.root.findByProps({ testID: 'login-identifier-input-error' }).props
        .children,
    ).toBe('Số điện thoại không hợp lệ (10 chữ số, bắt đầu bằng 0 hoặc +84).');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('renders LoginScreen with V3 Warm Paper & Ink MĐ Teal branding and hospital note', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    const { StyleSheet, Text } = require('react-native');
    const screenNode = tree!.root
      .findAllByProps({ testID: 'auth-login-screen' })
      .find(node => Boolean(node.props.style));
    expect(screenNode).toBeTruthy();
    expect(StyleSheet.flatten(screenNode!.props.style).backgroundColor).toBe(
      '#FDFCFA',
    );

    const logo = tree!.root.findByProps({ testID: 'login-brand-logo' });
    const logoText = logo.findByType(Text);
    expect(logoText.props.children).toBe('MĐ');

    const heading = tree!.root.findByProps({ testID: 'login-brand-title' });
    expect(heading.props.children).toBe('Dr Mày Đay');
    expect(heading.props.style.fontFamily).toBe('BeVietnamPro-ExtraBold');

    expect(
      tree!.root.findAllByProps({ testID: 'login-hospital-note' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('renders login-success-banner instead of login-error-banner when sessionNoticeType is success', async () => {
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.',
      sessionNoticeType: 'success',
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    expect(
      tree!.root
        .findAllByProps({ testID: 'login-success-banner' })
        .filter(node => typeof node.type === 'string').length,
    ).toBe(1);
    expect(
      tree!.root
        .findAllByProps({ testID: 'login-error-banner' })
        .filter(node => typeof node.type === 'string').length,
    ).toBe(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('opens RedAlertScreening from LoginScreen pre-login entry button', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    const entryBtn = tree!.root.findByProps({ testID: 'login-red-alert-btn' });
    await act(async () => {
      entryBtn.props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'red-alert-screening-screen' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('auto-attaches pending red-alert session after login and clears pending key on success', async () => {
    savePendingRedAlertSession('ra-pending-login-1');
    jest.spyOn(authRepository, 'login').mockResolvedValue({
      token: 'jwt-patient-attach',
      role: 'PATIENT',
      user: {
        id: '10',
        role: 'PATIENT',
        fullName: 'Bệnh nhân A',
        phone: '0911223344',
      },
    });
    const attachSpy = jest
      .spyOn(triageRepository, 'attachRedAlertPatient')
      .mockResolvedValue({
        screening_id: 1,
        application_session_id: 'ra-pending-login-1',
        patient_id: 10,
        questionnaire_version: 'v1.0',
        has_breathing_difficulty: false,
        has_dizziness_or_chest_tightness: false,
        has_lip_tongue_or_throat_swelling: false,
        has_abdominal_pain_or_persistent_vomiting: false,
        has_anaphylaxis_risk: false,
        routing_result: 'CONTINUE_CLASSIFY',
        confirmed_emergency_call: false,
        emergency_call_button_pressed: false,
        emergency_phone_number: null,
        emergency_call_pressed_at: null,
        started_at: null,
        completed_at: null,
        updated_at: null,
        recommended_emergency_phone: '115',
      });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'login-identifier-input' })
        .props.onChangeText('0911223344');
      tree!.root
        .findByProps({ testID: 'login-password-input' })
        .props.onChangeText('Patient@123');
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-submit-button' }).props.onPress();
    });

    expect(attachSpy).toHaveBeenCalledWith('ra-pending-login-1');
    expect(loadPendingRedAlertSession()).toBeNull();
    expect(useSessionStore.getState().token).toBe('jwt-patient-attach');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('does not block login when pending red-alert attach fails', async () => {
    savePendingRedAlertSession('ra-pending-fail-1');
    jest.spyOn(authRepository, 'login').mockResolvedValue({
      token: 'jwt-patient-attach-fail',
      role: 'PATIENT',
      user: {
        id: '11',
        role: 'PATIENT',
        fullName: 'Bệnh nhân B',
        phone: '0911223355',
      },
    });
    const attachSpy = jest
      .spyOn(triageRepository, 'attachRedAlertPatient')
      .mockRejectedValue(new Error('Network error / 1005'));

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'login-identifier-input' })
        .props.onChangeText('0911223355');
      tree!.root
        .findByProps({ testID: 'login-password-input' })
        .props.onChangeText('Patient@123');
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-submit-button' }).props.onPress();
    });

    expect(attachSpy).toHaveBeenCalledWith('ra-pending-fail-1');
    expect(useSessionStore.getState().token).toBe('jwt-patient-attach-fail');
    expect(loadPendingRedAlertSession()).toBe('ra-pending-fail-1');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('auto-attaches pending red-alert session after signup and ignores attach errors', async () => {
    savePendingRedAlertSession('ra-pending-signup-1');
    const attachSpy = jest
      .spyOn(triageRepository, 'attachRedAlertPatient')
      .mockRejectedValue(new Error('Conflict 1005'));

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
        .props.onChangeText('Nguyễn Thị C');
      tree!.root
        .findByProps({ testID: 'signup-phone-input' })
        .props.onChangeText('0944556677');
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

    expect(attachSpy).toHaveBeenCalledWith('ra-pending-signup-1');
    expect(useSessionStore.getState().token).toBeTruthy();

    await act(async () => {
      tree!.unmount();
    });
  });

  it('skips attaching pending red-alert session when a DOCTOR logs in', async () => {
    savePendingRedAlertSession('ra-pending-doctor-skip-1');
    jest.spyOn(authRepository, 'login').mockResolvedValueOnce({
      token: 'jwt-doctor-skip',
      role: 'DOCTOR',
      user: {
        id: 'doc-1',
        fullName: 'BS. Nguyễn Văn D',
        phone: '0988776655',
        role: 'DOCTOR',
      },
    });
    const attachSpy = jest.spyOn(triageRepository, 'attachRedAlertPatient');

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'login-identifier-input' })
        .props.onChangeText('0988776655');
      tree!.root
        .findByProps({ testID: 'login-password-input' })
        .props.onChangeText('Password@123');
    });

    await act(async () => {
      tree!.root.findByProps({ testID: 'login-submit-button' }).props.onPress();
    });

    expect(useSessionStore.getState().role).toBe('DOCTOR');
    expect(attachSpy).not.toHaveBeenCalled();
    expect(loadPendingRedAlertSession()).toBe('ra-pending-doctor-skip-1');

    await act(async () => {
      tree!.unmount();
    });
  });

  it('does not show a red error banner on LoginScreen after active logout with concurrent 401', async () => {
    const originalAdapter = apiClient.defaults.adapter;
    let resolveLogout!: () => void;
    const logoutGate = new Promise<void>(resolve => {
      resolveLogout = resolve;
    });

    await useSessionStore.getState().setSession({
      token: 'active-token',
      refreshToken: 'active-refresh',
      role: 'PATIENT',
      user: { id: 'p-logout', role: 'PATIENT' },
    });

    apiClient.defaults.adapter = async config => {
      if (config.url === '/api/v1/auth/logout') {
        await logoutGate;
        return {
          data: { code: 1000, message: 'OK', data: null },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }
      throw Object.assign(new Error('Unauthorized'), {
        isAxiosError: true,
        config,
        response: {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config,
          data: { code: '1008', message: 'Verification failed or expired' },
        },
      });
    };

    let triggerLogout!: () => Promise<void>;
    function LogoutProbe() {
      const logoutMutation = useLogoutMutation();
      triggerLogout = () => logoutMutation.mutateAsync();
      return null;
    }

    let probeTree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      probeTree = ReactTestRenderer.create(<LogoutProbe />);
    });

    try {
      let logoutPromise!: Promise<void>;
      await act(async () => {
        logoutPromise = triggerLogout();
        await Promise.resolve();
      });
      expect(useSessionStore.getState().isLoggingOut).toBe(true);

      // Concurrent background request returns 401 while logging out
      await expect(apiClient.get('/api/v1/profile')).rejects.toThrow();

      resolveLogout();
      await act(async () => {
        await logoutPromise;
      });
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }

    expect(useSessionStore.getState().token).toBeNull();
    expect(useSessionStore.getState().isLoggingOut).toBe(false);
    expect(useSessionStore.getState().sessionExpiredMessage).toBeNull();

    let loginTree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      loginTree = renderAuthNavigator();
    });

    expect(
      loginTree!.root
        .findAllByProps({ testID: 'login-error-banner' })
        .filter(node => typeof node.type === 'string').length,
    ).toBe(0);
    expect(
      loginTree!.root
        .findAllByProps({ testID: 'login-success-banner' })
        .filter(node => typeof node.type === 'string').length,
    ).toBe(0);

    await act(async () => {
      loginTree!.unmount();
      probeTree!.unmount();
    });
  });

  it('adds bottom padding to LoginScreen footer so signup CTA is not clipped', async () => {
    const { StyleSheet } = require('react-native');
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator();
    });

    const signupBtn = tree!.root.findByProps({ testID: 'login-signup-button' });
    const footerStyle = StyleSheet.flatten(signupBtn.parent?.props.style);
    expect(footerStyle?.paddingBottom).toBeGreaterThanOrEqual(24);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('defaults AuthNavigator to WelcomeScreen and routes to Login and RedAlertScreening', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderAuthNavigator('Welcome');
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-welcome-screen' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.root.findByProps({ testID: 'welcome-login-btn' }).props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });

    await act(async () => {
      tree = renderAuthNavigator('Welcome');
    });

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'welcome-red-alert-btn' })
        .props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'red-alert-screening-screen' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
  });
});
