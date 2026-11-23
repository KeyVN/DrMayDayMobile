import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { onlineManager } from '@tanstack/react-query';
import {
  clearSessionAndSensitiveCache,
  getSessionState,
  useSessionStore,
} from '../../../src/core/session/sessionStore';
import {
  QueryPersistProvider,
  isOfflineReadOnlyMode,
  queryClient,
  useNetworkStatus,
} from '../../../src/core/storage/QueryPersistProvider';
import { getToken } from '../../../src/core/storage/keychainTokenStore';
import {
  getMedicalMmkv,
  medicalCachePersister,
} from '../../../src/core/storage/mmkvStorage';

function NetworkStatusProbe(): React.JSX.Element {
  const { isOnline, isOffline } = useNetworkStatus();
  return (
    <Text testID="network-status-probe">
      {isOnline ? 'online' : 'offline'}:{String(isOffline)}
    </Text>
  );
}

describe('sessionStore & QueryPersistProvider (ADR-0003 & ADR-0004)', () => {
  beforeEach(async () => {
    await clearSessionAndSensitiveCache();
    onlineManager.setOnline(true);
    jest.clearAllMocks();
  });

  it('setSession persists token to Keychain and updates session state', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-abc',
      role: 'PATIENT',
      user: {
        id: 'patient-1',
        role: 'PATIENT',
        fullName: 'Nguyen Van A',
        phone: '0901234567',
      },
    });

    const state = getSessionState();
    expect(state.token).toBe('jwt-patient-abc');
    expect(state.role).toBe('PATIENT');
    expect(state.user?.id).toBe('patient-1');
    expect(state.sessionExpiredMessage).toBeNull();
    expect(await getToken()).toBe('jwt-patient-abc');
  });

  it('hydrateSession restores persisted session from Keychain and encrypted MMKV', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-doctor-xyz',
      role: 'DOCTOR',
      user: {
        id: 'doc-1',
        role: 'DOCTOR',
        fullName: 'BS Tran B',
      },
    });

    // Simulate fresh in-memory store before hydration
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: false,
    });

    await useSessionStore.getState().hydrateSession();

    const state = getSessionState();
    expect(state.isHydrated).toBe(true);
    expect(state.token).toBe('jwt-doctor-xyz');
    expect(state.role).toBe('DOCTOR');
    expect(state.user?.fullName).toBe('BS Tran B');
  });

  it('clearSessionAndSensitiveCache wipes Keychain token, MMKV medical cache, and React Query cache', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-sensitive',
      role: 'PATIENT',
      user: { id: 'p-99', role: 'PATIENT' },
    });

    getMedicalMmkv().set('medical_record_draft', '{"id":"mr-99"}');
    queryClient.setQueryData(['medical-records', 'mr-99'], {
      id: 'mr-99',
      status: 'pending',
    });
    await medicalCachePersister.persistClient({
      timestamp: Date.now(),
      buster: 'v1',
      clientState: { mutations: [], queries: [] },
    });

    await clearSessionAndSensitiveCache('Phiên đăng nhập đã hết hạn');

    const state = getSessionState();
    expect(state.token).toBeNull();
    expect(state.role).toBeNull();
    expect(state.user).toBeNull();
    expect(state.sessionExpiredMessage).toBe('Phiên đăng nhập đã hết hạn');

    expect(await getToken()).toBeNull();
    expect(getMedicalMmkv().getString('medical_record_draft')).toBeUndefined();
    expect(await medicalCachePersister.restoreClient()).toBeUndefined();
    expect(
      queryClient.getQueryData(['medical-records', 'mr-99']),
    ).toBeUndefined();
  });

  it('tracks offline Read-only mode via useNetworkStatus and configures offlineFirst queries / online mutations', async () => {
    expect(queryClient.getDefaultOptions().queries?.networkMode).toBe(
      'offlineFirst',
    );
    expect(queryClient.getDefaultOptions().mutations?.networkMode).toBe(
      'online',
    );

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <QueryPersistProvider>
          <NetworkStatusProbe />
        </QueryPersistProvider>,
      );
    });

    const probe = tree!.root.findByProps({ testID: 'network-status-probe' });
    expect(probe.props.children.join('')).toBe('online:false');
    expect(isOfflineReadOnlyMode()).toBe(false);

    await act(async () => {
      onlineManager.setOnline(false);
    });

    expect(probe.props.children.join('')).toBe('offline:true');
    expect(isOfflineReadOnlyMode()).toBe(true);

    await act(async () => {
      tree!.unmount();
    });
  });
});
