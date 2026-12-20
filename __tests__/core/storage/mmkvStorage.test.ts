import { createMMKV } from 'react-native-mmkv';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import {
  MEDICAL_CACHE_STORAGE_ID,
  PREFERENCES_STORAGE_ID,
  clearMedicalCache,
  getMedicalMmkv,
  getPreferencesMmkv,
  initializeMedicalEncryptionKey,
  medicalCachePersister,
} from '../../../src/core/storage/mmkvStorage';

describe('mmkvStorage (ADR-0004 encrypted Read-only cache)', () => {
  beforeEach(() => {
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
  });

  it('initializes medical MMKV with encryptionKey and separate preferences MMKV', () => {
    const medical = getMedicalMmkv();
    const prefs = getPreferencesMmkv();

    expect(medical).toBeDefined();
    expect(prefs).toBeDefined();
    expect(createMMKV).toHaveBeenCalledWith(
      expect.objectContaining({
        id: MEDICAL_CACHE_STORAGE_ID,
        encryptionKey: expect.any(String),
      }),
    );
    expect(createMMKV).toHaveBeenCalledWith(
      expect.objectContaining({
        id: PREFERENCES_STORAGE_ID,
      }),
    );

    const medicalCall = (createMMKV as jest.Mock).mock.calls.find(
      call => call[0]?.id === MEDICAL_CACHE_STORAGE_ID,
    );
    expect(medicalCall?.[0]?.encryptionKey.length).toBeGreaterThanOrEqual(16);
  });

  it('persists, restores, and removes React Query cache for templates and medical records', async () => {
    const sampleClient: PersistedClient = {
      timestamp: 1_700_000_000_000,
      buster: 'v1',
      clientState: {
        mutations: [],
        queries: [
          {
            queryKey: ['templates', 'urticaria-v1'],
            queryHash: '["templates","urticaria-v1"]',
            dehydratedAt: 1_700_000_000_000,
            state: {
              data: { id: 'tmpl-1', name: 'Phiếu khám mề đay', sections: [] },
              dataUpdateCount: 1,
              dataUpdatedAt: 1_700_000_000_000,
              error: null,
              errorUpdateCount: 0,
              errorUpdatedAt: 0,
              fetchFailureCount: 0,
              fetchFailureReason: null,
              fetchMeta: null,
              isInvalidated: false,
              status: 'success',
              fetchStatus: 'idle',
            },
          },
          {
            queryKey: ['medical-records', 'mr-1'],
            queryHash: '["medical-records","mr-1"]',
            dehydratedAt: 1_700_000_000_000,
            state: {
              data: { id: 'mr-1', status: 'pending', answers: [] },
              dataUpdateCount: 1,
              dataUpdatedAt: 1_700_000_000_000,
              error: null,
              errorUpdateCount: 0,
              errorUpdatedAt: 0,
              fetchFailureCount: 0,
              fetchFailureReason: null,
              fetchMeta: null,
              isInvalidated: false,
              status: 'success',
              fetchStatus: 'idle',
            },
          },
        ],
      },
    };

    await medicalCachePersister.persistClient(sampleClient);
    const restored = await medicalCachePersister.restoreClient();

    expect(restored).toEqual(sampleClient);

    await medicalCachePersister.removeClient();
    const afterRemove = await medicalCachePersister.restoreClient();
    expect(afterRemove).toBeUndefined();
  });

  it('clearMedicalCache wipes medical cache without clearing non-sensitive preferences', () => {
    const medical = getMedicalMmkv();
    const prefs = getPreferencesMmkv();

    medical.set('cached_template', JSON.stringify({ id: 'tmpl-1' }));
    prefs.set('theme_mode', 'light');

    clearMedicalCache();

    expect(medical.getString('cached_template')).toBeUndefined();
    expect(prefs.getString('theme_mode')).toBe('light');
  });

  it('initializeMedicalEncryptionKey loads a Keychain-backed key >= 16 chars', async () => {
    const key = await initializeMedicalEncryptionKey();
    expect(key.length).toBeGreaterThanOrEqual(16);
    const sameKey = await initializeMedicalEncryptionKey();
    expect(sameKey).toBe(key);
  });
});
