import { create } from 'zustand';

export type UserRole = 'PATIENT' | 'DOCTOR';

export interface SessionUser {
  id: string;
  role: UserRole;
  fullName?: string;
  phone?: string;
  email?: string;
}

export interface SessionState {
  token: string | null;
  role: UserRole | null;
  user: SessionUser | null;
  isHydrated: boolean;
  sessionExpiredMessage: string | null;
  hydrateSession: () => Promise<void>;
  setSession: (payload: {
    token: string;
    role: UserRole;
    user: SessionUser;
  }) => Promise<void>;
  clearSessionAndSensitiveCache: (reason?: string) => Promise<void>;
}

/**
 * Thin Wave 0.0 stub. Replaced in Wave 0 / EPIC-01c.
 */
export const useSessionStore = create<SessionState>(set => ({
  token: null,
  role: null,
  user: null,
  isHydrated: true,
  sessionExpiredMessage: null,
  hydrateSession: async () => {
    set({ isHydrated: true });
  },
  setSession: async ({ token, role, user }) => {
    set({ token, role, user, sessionExpiredMessage: null });
  },
  clearSessionAndSensitiveCache: async reason => {
    set({
      token: null,
      role: null,
      user: null,
      sessionExpiredMessage: reason ?? null,
    });
  },
}));

export function getSessionState(): SessionState {
  return useSessionStore.getState();
}

export async function clearSessionAndSensitiveCache(
  reason?: string,
): Promise<void> {
  await useSessionStore.getState().clearSessionAndSensitiveCache(reason);
}
