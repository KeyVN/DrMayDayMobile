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
import {
  getRefreshToken,
  getToken,
} from '../../../src/core/storage/keychainTokenStore';

jest.mock('react-native-keychain', () => {
  const store = new Map<string, { username: string; password: string }>();
  return {
    ACCESSIBLE: {
      AFTER_FIRST_UNLOCK: 'AccessibleAfterFirstUnlock',
      WHEN_UNLOCKED: 'AccessibleWhenUnlocked',
    },
    setGenericPassword: jest.fn(
      async (
        username: string,
        password: string,
        options?: { service?: string },
      ) => {
        store.set(options?.service ?? 'default', { username, password });
        return { service: options?.service ?? 'default', storage: 'mock' };
      },
    ),
    getGenericPassword: jest.fn(async (options?: { service?: string }) => {
      return store.get(options?.service ?? 'default') ?? false;
    }),
    resetGenericPassword: jest.fn(async (options?: { service?: string }) => {
      store.delete(options?.service ?? 'default');
      return true;
    }),
    __resetMockKeychain: () => {
      store.clear();
    },
  };
});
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

  it('persists, hydrates, updates, and clears both access and refresh tokens', async () => {
    await useSessionStore.getState().setSession({
      token: 'access-v1',
      refreshToken: 'refresh-v1',
      role: 'PATIENT',
      user: {
        id: 'patient-2',
        role: 'PATIENT',
        fullName: 'Le Thi B',
        email: 'patient@drmayday.vn',
      },
    });

    expect(getSessionState().token).toBe('access-v1');
    expect(getSessionState().refreshToken).toBe('refresh-v1');
    expect(await getToken()).toBe('access-v1');
    expect(await getRefreshToken()).toBe('refresh-v1');

    useSessionStore.setState({
      token: null,
      refreshToken: null,
      role: null,
      user: null,
      isHydrated: false,
    });

    await useSessionStore.getState().hydrateSession();
    expect(getSessionState().token).toBe('access-v1');
    expect(getSessionState().refreshToken).toBe('refresh-v1');
    expect(getSessionState().user?.email).toBe('patient@drmayday.vn');

    await useSessionStore.getState().updateTokens({
      token: 'access-v2',
      refreshToken: 'refresh-v2',
    });

    expect(getSessionState().token).toBe('access-v2');
    expect(getSessionState().refreshToken).toBe('refresh-v2');
    expect(getSessionState().role).toBe('PATIENT');
    expect(getSessionState().user?.id).toBe('patient-2');
    expect(await getToken()).toBe('access-v2');
    expect(await getRefreshToken()).toBe('refresh-v2');

    await clearSessionAndSensitiveCache('Refresh expired');
    expect(getSessionState().token).toBeNull();
    expect(getSessionState().refreshToken).toBeNull();
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
  });

  it('hydrateSession preserves MMKV medical cache when keychain token is missing', async () => {
    getMedicalMmkv().set('doctor_clinical_v3:draft:mr-1', '{"stale":true}');
    useSessionStore.setState({
      token: null,
      refreshToken: null,
      role: null,
      user: null,
      isHydrated: false,
    });

    await useSessionStore.getState().hydrateSession();

    expect(getSessionState().isHydrated).toBe(true);
    expect(getSessionState().token).toBeNull();
    expect(getMedicalMmkv().getString('doctor_clinical_v3:draft:mr-1')).toBe(
      '{"stale":true}',
    );
  });

  it('hydrateSession restores session from encrypted MMKV token backup when Keychain returns null', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-backup-pat',
      refreshToken: 'refresh-backup-pat',
      role: 'PATIENT',
      user: { id: '94', personId: '113', role: 'PATIENT', fullName: 'BN B' },
    });
    const {
      clearToken,
    } = require('../../../src/core/storage/keychainTokenStore');
    await clearToken();
    useSessionStore.setState({
      token: null,
      refreshToken: null,
      role: null,
      user: null,
      isHydrated: false,
    });

    await useSessionStore.getState().hydrateSession();

    expect(getSessionState().token).toBe('jwt-backup-pat');
    expect(getSessionState().user?.personId).toBe('113');
    expect(getSessionState().role).toBe('PATIENT');
  });

  it('setSession clears MMKV medical cache when switching to another user', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-doc-a',
      role: 'DOCTOR',
      user: { id: 'doc-a', role: 'DOCTOR', fullName: 'BS A' },
    });
    getMedicalMmkv().set('doctor_clinical_v3:draft:mr-a', '{"doc":"a"}');

    await useSessionStore.getState().setSession({
      token: 'jwt-doc-b',
      role: 'DOCTOR',
      user: { id: 'doc-b', role: 'DOCTOR', fullName: 'BS B' },
    });

    expect(
      getMedicalMmkv().getString('doctor_clinical_v3:draft:mr-a'),
    ).toBeUndefined();
    expect(getSessionState().user?.id).toBe('doc-b');
  });

  it('tracks sessionNoticeType across clearSessionAndSensitiveCache and resets on setSession', async () => {
    await clearSessionAndSensitiveCache(
      'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.',
      'success',
    );
    expect(getSessionState().sessionExpiredMessage).toBe(
      'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.',
    );
    expect(getSessionState().sessionNoticeType).toBe('success');

    await useSessionStore.getState().setSession({
      token: 'jwt-relogin',
      role: 'PATIENT',
      user: { id: 'p-1', role: 'PATIENT', fullName: 'Patient' },
    });
    expect(getSessionState().sessionExpiredMessage).toBeNull();
    expect(getSessionState().sessionNoticeType).toBe('error');
  });

  it('always clears in-memory session and resets isLoggingOut even if Keychain throws', async () => {
    const Keychain = require('react-native-keychain');
    await useSessionStore.getState().setSession({
      token: 'jwt-active',
      refreshToken: 'refresh-active',
      role: 'PATIENT',
      user: { id: 'p-2', role: 'PATIENT', fullName: 'Patient 2' },
    });
    useSessionStore.getState().setLoggingOut(true);
    Keychain.resetGenericPassword.mockRejectedValueOnce(
      new Error('Keychain locked'),
    );

    await expect(clearSessionAndSensitiveCache()).resolves.toBeUndefined();

    const next = getSessionState();
    expect(next.token).toBeNull();
    expect(next.refreshToken).toBeNull();
    expect(next.role).toBeNull();
    expect(next.isLoggingOut).toBe(false);
  });
});
