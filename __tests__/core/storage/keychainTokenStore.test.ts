import * as Keychain from 'react-native-keychain';
import {
  TOKEN_KEYCHAIN_SERVICE,
  clearToken,
  getToken,
  saveToken,
} from '../../../src/core/storage/keychainTokenStore';

describe('keychainTokenStore', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await Keychain.resetGenericPassword({ service: TOKEN_KEYCHAIN_SERVICE });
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
});
