import { createMMKV, type MMKV } from 'react-native-mmkv';
import type {
  PersistedClient,
  Persister,
} from '@tanstack/react-query-persist-client';
import { getOrCreateMedicalEncryptionKey } from './keychainTokenStore';

export const MEDICAL_CACHE_STORAGE_ID = 'drmayday-medical-cache';
export const PREFERENCES_STORAGE_ID = 'drmayday-preferences';
export const QUERY_PERSIST_KEY = 'drmayday-react-query-cache';

/**
 * 16-byte AES-128 key for MMKV encrypted medical cache (ADR-0004).
 * Can be overridden before first storage access via `configureMedicalEncryptionKey`.
 */
const DEFAULT_MEDICAL_ENCRYPTION_KEY = 'drmayday-aes-128';

const IS_TEST_RUNTIME = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.JEST_WORKER_ID,
);

let customEncryptionKey: string | null = null;
let encryptionKeyInitPromise: Promise<string> | null = null;
let medicalMmkvInstance: MMKV | null = null;
let preferencesMmkvInstance: MMKV | null = null;

export function configureMedicalEncryptionKey(key: string): void {
  if (key.trim().length < 16) {
    throw new Error('MMKV encryption key must be at least 16 characters');
  }
  customEncryptionKey = key;
  medicalMmkvInstance = null;
}

/**
 * Loads or generates a device-unique Keychain-backed AES key and binds it to
 * the encrypted MMKV medical cache before reading persisted medical data.
 * Concurrent callers share a single initialization promise to prevent opening
 * MMKV with the fallback key during cold start.
 */
export async function initializeMedicalEncryptionKey(): Promise<string> {
  if (customEncryptionKey) {
    return customEncryptionKey;
  }
  if (!encryptionKeyInitPromise) {
    encryptionKeyInitPromise = getOrCreateMedicalEncryptionKey()
      .then(key => {
        configureMedicalEncryptionKey(key);
        return key;
      })
      .finally(() => {
        encryptionKeyInitPromise = null;
      });
  }
  return encryptionKeyInitPromise;
}

function getMedicalEncryptionKey(): string {
  return customEncryptionKey ?? DEFAULT_MEDICAL_ENCRYPTION_KEY;
}

/**
 * Returns the encrypted MMKV instance dedicated to sensitive medical data
 * (Templates, Medical Records, and React Query offline cache).
 */
export function getMedicalMmkv(): MMKV {
  if (!medicalMmkvInstance) {
    medicalMmkvInstance = createMMKV({
      id: MEDICAL_CACHE_STORAGE_ID,
      encryptionKey: getMedicalEncryptionKey(),
    });
  }
  return medicalMmkvInstance;
}

/**
 * Returns a separate MMKV instance for non-sensitive UI preferences
 * (e.g. theme, onboarding flags) that survive medical cache clears.
 */
export function getPreferencesMmkv(): MMKV {
  if (!preferencesMmkvInstance) {
    preferencesMmkvInstance = createMMKV({
      id: PREFERENCES_STORAGE_ID,
    });
  }
  return preferencesMmkvInstance;
}

/**
 * Clears all sensitive medical data and persisted query cache from encrypted MMKV.
 * Non-sensitive preferences remain untouched.
 */
export function clearMedicalCache(): void {
  getMedicalMmkv().clearAll();
}

/**
 * TanStack Query Persister backed by encrypted MMKV (ADR-0004).
 */
export const medicalCachePersister: Persister = {
  persistClient: async (client: PersistedClient): Promise<void> => {
    if (!customEncryptionKey && !IS_TEST_RUNTIME) {
      await initializeMedicalEncryptionKey().catch(() => undefined);
    }
    getMedicalMmkv().set(QUERY_PERSIST_KEY, JSON.stringify(client));
  },
  restoreClient: async (): Promise<PersistedClient | undefined> => {
    if (!customEncryptionKey && !IS_TEST_RUNTIME) {
      await initializeMedicalEncryptionKey().catch(() => undefined);
    }
    const raw = getMedicalMmkv().getString(QUERY_PERSIST_KEY);
    if (!raw) {
      return undefined;
    }
    try {
      return JSON.parse(raw) as PersistedClient;
    } catch {
      getMedicalMmkv().remove(QUERY_PERSIST_KEY);
      return undefined;
    }
  },
  removeClient: async (): Promise<void> => {
    getMedicalMmkv().remove(QUERY_PERSIST_KEY);
  },
};
