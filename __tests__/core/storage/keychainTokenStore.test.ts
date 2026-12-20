import * as Keychain from 'react-native-keychain';
import {
  MEDICAL_MMKV_KEYCHAIN_SERVICE,
  REFRESH_TOKEN_KEYCHAIN_SERVICE,
  TOKEN_KEYCHAIN_SERVICE,
  clearRefreshToken,
  clearToken,
  getOrCreateMedicalEncryptionKey,
  getRefreshToken,
  getToken,
  saveRefreshToken,
  saveToken,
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

describe('keychainTokenStore', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await Keychain.resetGenericPassword({ service: TOKEN_KEYCHAIN_SERVICE });
    await Keychain.resetGenericPassword({
      service: REFRESH_TOKEN_KEYCHAIN_SERVICE,
    });
  });

  it('saves and retrieves JWT token from Keychain', async () => {
    await saveToken('jwt-token-123');

    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      expect.any(String),
      'jwt-token-123',
      expect.objectContaining({
        service: TOKEN_KEYCHAIN_SERVICE,
      }),
    );

    const token = await getToken();
    expect(token).toBe('jwt-token-123');
  });

  it('returns null when no token is stored', async () => {
    const token = await getToken();
    expect(token).toBeNull();
  });

  it('clears token from Keychain', async () => {
    await saveToken('jwt-token-to-clear');
    await clearToken();

    expect(Keychain.resetGenericPassword).toHaveBeenCalledWith(
      expect.objectContaining({
        service: TOKEN_KEYCHAIN_SERVICE,
      }),
    );

    const token = await getToken();
    expect(token).toBeNull();
  });

  it('saves, retrieves, and clears refresh token under separate service without clobbering access token', async () => {
    await saveToken('access-jwt-123');
    await saveRefreshToken('refresh-jwt-456');

    expect(REFRESH_TOKEN_KEYCHAIN_SERVICE).toBe('drmayday.auth.refresh_token');
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      expect.any(String),
      'refresh-jwt-456',
      expect.objectContaining({
        service: REFRESH_TOKEN_KEYCHAIN_SERVICE,
      }),
    );

    expect(await getToken()).toBe('access-jwt-123');
    expect(await getRefreshToken()).toBe('refresh-jwt-456');

    await clearRefreshToken();
    expect(await getRefreshToken()).toBeNull();
    expect(await getToken()).toBe('access-jwt-123');
  });

  it('returns null when no refresh token is stored or Keychain throws', async () => {
    expect(await getRefreshToken()).toBeNull();

    (Keychain.getGenericPassword as jest.Mock).mockRejectedValueOnce(
      new Error('Keychain locked'),
    );
    expect(await getRefreshToken()).toBeNull();
  });

  it('generates and persists a device-unique MMKV encryption key in Keychain', async () => {
    await Keychain.resetGenericPassword({
      service: MEDICAL_MMKV_KEYCHAIN_SERVICE,
    });
    const firstKey = await getOrCreateMedicalEncryptionKey();
    expect(firstKey.length).toBeGreaterThanOrEqual(16);
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      expect.any(String),
      firstKey,
      expect.objectContaining({ service: MEDICAL_MMKV_KEYCHAIN_SERVICE }),
    );

    const secondKey = await getOrCreateMedicalEncryptionKey();
    expect(secondKey).toBe(firstKey);
  });
});
