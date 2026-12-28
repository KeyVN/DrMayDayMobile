import * as Keychain from 'react-native-keychain';

export const TOKEN_KEYCHAIN_SERVICE = 'drmayday.auth.token';
const TOKEN_KEYCHAIN_USERNAME = 'drmayday-jwt';

export const REFRESH_TOKEN_KEYCHAIN_SERVICE = 'drmayday.auth.refresh_token';
const REFRESH_TOKEN_KEYCHAIN_USERNAME = 'drmayday-refresh-jwt';

export const MEDICAL_MMKV_KEYCHAIN_SERVICE =
  'drmayday.storage.medical_mmkv_key';
const MEDICAL_MMKV_KEYCHAIN_USERNAME = 'drmayday-mmkv-aes';

function generateRandomHexKey(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  const cryptoObj = (
    globalThis as {
      crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array };
    }
  ).crypto;
  if (typeof cryptoObj?.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

async function saveKeychainSecret(
  service: string,
  username: string,
  secret: string,
): Promise<void> {
  await Keychain.setGenericPassword(username, secret, {
    service,
    accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK,
  });
}

async function getKeychainSecret(service: string): Promise<string | null> {
  try {
    const credentials = await Keychain.getGenericPassword({ service });
    if (!credentials || typeof credentials.password !== 'string') {
      return null;
    }
    return credentials.password;
  } catch {
    return null;
  }
}

async function clearKeychainSecret(service: string): Promise<void> {
  await Keychain.resetGenericPassword({ service });
}

/**
 * Persists the JWT access token in the OS Keychain / Keystore.
 */
export async function saveToken(token: string): Promise<void> {
  await saveKeychainSecret(
    TOKEN_KEYCHAIN_SERVICE,
    TOKEN_KEYCHAIN_USERNAME,
    token,
  );
}

/**
 * Retrieves the persisted JWT access token, or `null` if none exists.
 */
export async function getToken(): Promise<string | null> {
  return getKeychainSecret(TOKEN_KEYCHAIN_SERVICE);
}

/**
 * Removes the persisted JWT access token from Keychain / Keystore.
 */
export async function clearToken(): Promise<void> {
  await clearKeychainSecret(TOKEN_KEYCHAIN_SERVICE);
}

/**
 * Persists the refresh token in a dedicated Keychain / Keystore service entry.
 */
export async function saveRefreshToken(refreshToken: string): Promise<void> {
  await saveKeychainSecret(
    REFRESH_TOKEN_KEYCHAIN_SERVICE,
    REFRESH_TOKEN_KEYCHAIN_USERNAME,
    refreshToken,
  );
}

/**
 * Retrieves the persisted refresh token, or `null` if none exists.
 */
export async function getRefreshToken(): Promise<string | null> {
  return getKeychainSecret(REFRESH_TOKEN_KEYCHAIN_SERVICE);
}

/**
 * Removes the persisted refresh token from Keychain / Keystore.
 */
export async function clearRefreshToken(): Promise<void> {
  await clearKeychainSecret(REFRESH_TOKEN_KEYCHAIN_SERVICE);
}

/**
 * Retrieves or generates a device-unique 32-char hex encryption key stored in
 * OS Keychain / Keystore for the encrypted MMKV medical cache (ADR-0004).
 */
export async function getOrCreateMedicalEncryptionKey(): Promise<string> {
  const existing = await getKeychainSecret(MEDICAL_MMKV_KEYCHAIN_SERVICE);
  if (existing && existing.trim().length >= 16) {
    return existing.trim();
  }
  const generated = generateRandomHexKey(16);
  await Keychain.setGenericPassword(MEDICAL_MMKV_KEYCHAIN_USERNAME, generated, {
    service: MEDICAL_MMKV_KEYCHAIN_SERVICE,
    accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK,
  });
  return generated;
}
