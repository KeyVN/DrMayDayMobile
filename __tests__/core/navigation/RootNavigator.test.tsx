import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from '../../../src/core/navigation/RootNavigator';
import {
  navigateSafe,
  navigationRef,
} from '../../../src/core/navigation/navigationRef';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { normalizeUserRole } from '../../../src/contracts/auth.contract';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function renderRootNavigator() {
  return ReactTestRenderer.create(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <NavigationContainer ref={navigationRef}>
        <RootNavigator />
      </NavigationContainer>
    </SafeAreaProvider>,
  );
}

describe('RootNavigator & Auth Contracts', () => {
  beforeEach(() => {
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  it('shows loading indicator when session is not hydrated yet', async () => {
    useSessionStore.setState({ isHydrated: false });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderRootNavigator();
    });

    const loadingNodes = tree!.root.findAllByProps({
      testID: 'root-navigator-loading',
    });
    expect(loadingNodes.length).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('renders AuthStack when unauthenticated and switches across PatientTabs and DoctorRootStack', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderRootNavigator();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'patient-record-history-screen' })
        .length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'doctor-pending-queue-screen' })
        .length,
    ).toBe(0);

    // Transition to PATIENT
    await act(async () => {
      await useSessionStore.getState().setSession({
        token: 'jwt-patient',
        role: 'PATIENT',
        user: { id: 'p-1', role: 'PATIENT', fullName: 'Patient One' },
      });
    });

    expect(
      tree!.root.findAllByProps({ testID: 'patient-record-history-screen' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'doctor-pending-queue-screen' })
        .length,
    ).toBe(0);

    // Sign out -> back to AuthStack
    await act(async () => {
      await useSessionStore.getState().clearSessionAndSensitiveCache();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBeGreaterThan(0);

    // Transition to DOCTOR
    await act(async () => {
      await useSessionStore.getState().setSession({
        token: 'jwt-doctor',
        role: 'DOCTOR',
        user: { id: 'd-1', role: 'DOCTOR', fullName: 'Doctor One' },
      });
    });

    expect(
      tree!.root.findAllByProps({ testID: 'doctor-pending-queue-screen' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'patient-record-history-screen' })
        .length,
    ).toBe(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('falls back to AuthStack if an unexpected runtime role is present', async () => {
    useSessionStore.setState({
      token: 'jwt-unknown',
      role: 'ADMIN' as never,
      isHydrated: true,
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderRootNavigator();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree!.root.findAllByProps({ testID: 'patient-record-history-screen' })
        .length,
    ).toBe(0);
    expect(
      tree!.root.findAllByProps({ testID: 'doctor-pending-queue-screen' })
        .length,
    ).toBe(0);

    await act(async () => {
      tree!.unmount();
    });
  });

  it('navigateSafe returns false when container is not ready and true when mounted', async () => {
    expect(navigateSafe('AuthStack')).toBe(false);

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderRootNavigator();
    });

    await act(async () => {
      expect(navigateSafe('AuthStack')).toBe(true);
    });

    await act(async () => {
      tree!.unmount();
    });
  });

  it('normalizes backend and slide role variants strictly', () => {
    expect(normalizeUserRole('BAC_SI')).toBe('DOCTOR');
    expect(normalizeUserRole('DOCTOR')).toBe('DOCTOR');
    expect(normalizeUserRole('doctor')).toBe('DOCTOR');
    expect(normalizeUserRole('BENH_NHAN')).toBe('PATIENT');
    expect(normalizeUserRole('PATIENT')).toBe('PATIENT');
    expect(normalizeUserRole('patient')).toBe('PATIENT');
    expect(() => normalizeUserRole('ADMIN')).toThrow();
    expect(() => normalizeUserRole(null)).toThrow();
  });
});
