import React, { useSyncExternalStore } from 'react';
import { QueryClient, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { medicalCachePersister } from './mmkvStorage';

const CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours
const STALE_TIME_MS = 1000 * 60 * 5; // 5 minutes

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
