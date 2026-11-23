import * as Keychain from 'react-native-keychain';

export const TOKEN_KEYCHAIN_SERVICE = 'drmayday.auth.token';
const TOKEN_KEYCHAIN_USERNAME = 'drmayday-jwt';

/**
 * Persists the JWT access token in the OS Keychain / Keystore.
 */
export async function saveToken(token: string): Promise<void> {
  await Keychain.setGenericPassword(TOKEN_KEYCHAIN_USERNAME, token, {
    service: TOKEN_KEYCHAIN_SERVICE,
    accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK,
  });
}

/**
 * Retrieves the persisted JWT access token, or `null` if none exists.
 */
export async function getToken(): Promise<string | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: TOKEN_KEYCHAIN_SERVICE,
    });
    if (!credentials || typeof credentials.password !== 'string') {
      return null;
    }
    return credentials.password;
  } catch {
    return null;
  }
}

/**
 * Removes the persisted JWT access token from Keychain / Keystore.
 */
export async function clearToken(): Promise<void> {
  await Keychain.resetGenericPassword({
    service: TOKEN_KEYCHAIN_SERVICE,
  });
}
