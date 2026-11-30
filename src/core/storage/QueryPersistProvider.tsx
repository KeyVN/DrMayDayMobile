import React, { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { QueryClient, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { medicalCachePersister } from './mmkvStorage';

const CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours
const STALE_TIME_MS = 1000 * 60 * 5; // 5 minutes
const REACHABILITY_POLL_MS = 2500;
const REACHABILITY_PROBE_URL = 'https://clients3.google.com/generate_204';
const IS_TEST_RUNTIME = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.JEST_WORKER_ID,
);

async function probeInternetReachability(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const response = await fetch(REACHABILITY_PROBE_URL, {
      method: 'HEAD',
      signal: controller.signal,
    });
    return response.status >= 200 && response.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Shared QueryClient configured for ADR-0004 Read-only offline mode:
 * - Queries use `offlineFirst` so cached Templates & Medical Records render offline (< 500ms).
 * - Mutations use `online` so clinical writes require an active network connection.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: STALE_TIME_MS,
      gcTime: CACHE_MAX_AGE_MS,
      networkMode: 'offlineFirst',
    },
    mutations: {
      retry: false,
      networkMode: 'online',
    },
  },
});

export interface QueryPersistProviderProps {
  children: React.ReactNode;
}

export function QueryPersistProvider({
  children,
}: QueryPersistProviderProps): React.JSX.Element {
  useEffect(() => {
    if (IS_TEST_RUNTIME) {
      return undefined;
    }

    let active = true;
    const syncConnectivity = async () => {
      const reachable = await probeInternetReachability();
      if (active && onlineManager.isOnline() !== reachable) {
        onlineManager.setOnline(reachable);
      }
    };

    syncConnectivity();
    const intervalId = setInterval(syncConnectivity, REACHABILITY_POLL_MS);
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        syncConnectivity();
      }
    });

    return () => {
      active = false;
      clearInterval(intervalId);
      appStateSub.remove();
    };
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: medicalCachePersister,
        maxAge: CACHE_MAX_AGE_MS,
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}

export interface NetworkStatus {
  isOnline: boolean;
  isOffline: boolean;
}

function subscribeOnlineStatus(callback: () => void): () => void {
  return onlineManager.subscribe(callback);
}

function getOnlineSnapshot(): boolean {
  return onlineManager.isOnline();
}

export function isOfflineReadOnlyMode(): boolean {
  return !onlineManager.isOnline();
}

export function useNetworkStatus(): NetworkStatus {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getOnlineSnapshot,
  );
  return {
    isOnline,
    isOffline: !isOnline,
  };
}
