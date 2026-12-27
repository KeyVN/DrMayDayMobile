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
            <AuthNavigator />
          </NavigationContainer>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('SignupScreen', () => {
  beforeEach(async () => {
    resetAuthMockState();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('navigates from LoginScreen to SignupScreen and registers a new Patient via Mock adapter', async () => {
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

  it('hides doctor role selector on SignupScreen and submits date_of_birth, gender, and PATIENT role', async () => {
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

    expect(
      tree!.root.findAllByProps({ testID: 'signup-role-doctor' }).length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-role-patient' }).length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-dob-input' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'signup-gender-control' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.root
        .findByProps({ testID: 'signup-fullname-input' })
        .props.onChangeText('Trần Thị Hoa');
      tree!.root
        .findByProps({ testID: 'signup-phone-input' })
        .props.onChangeText('0955667788');
      const dobInput = tree!.root
        .findAllByProps({ testID: 'signup-dob-input' })
        .find(node => typeof node.props.onChangeText === 'function');
      expect(dobInput).toBeTruthy();
      dobInput!.props.onChangeText('1995-08-20');
      tree!.root
        .findByProps({ testID: 'signup-gender-female' })
        .props.onPress();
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
      email: undefined,
      date_of_birth: '1995-08-20',
      gender: 'Nữ',
      password: 'Password@123',
      confirm_password: 'Password@123',
      role: 'PATIENT',
    });

    await act(async () => {
      tree!.unmount();
    });
  });
});
