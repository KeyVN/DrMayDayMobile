import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * Thin Wave 0.0 stub. Replaced in Wave 0 / EPIC-01c.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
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
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

export interface NetworkStatus {
  isOnline: boolean;
  isOffline: boolean;
}

export function useNetworkStatus(): NetworkStatus {
  return { isOnline: true, isOffline: false };
}
