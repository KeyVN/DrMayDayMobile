import { create } from 'zustand';
import { clearToken, getToken, saveToken } from '../storage/keychainTokenStore';
import { clearMedicalCache, getMedicalMmkv } from '../storage/mmkvStorage';
import { queryClient } from '../storage/QueryPersistProvider';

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

const SESSION_META_KEY = 'drmayday-session-meta';

interface PersistedSessionMeta {
  role: UserRole;
  user: SessionUser;
}

function readPersistedSessionMeta(): PersistedSessionMeta | null {
  const raw = getMedicalMmkv().getString(SESSION_META_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedSessionMeta>;
    if (
      (parsed.role === 'PATIENT' || parsed.role === 'DOCTOR') &&
      parsed.user &&
      typeof parsed.user.id === 'string'
    ) {
      return {
        role: parsed.role,
        user: parsed.user,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export const useSessionStore = create<SessionState>(set => ({
  token: null,
  role: null,
  user: null,
  isHydrated: true,
  sessionExpiredMessage: null,
  hydrateSession: async () => {
    const token = await getToken();
    if (!token) {
      set({
        token: null,
        role: null,
        user: null,
        isHydrated: true,
      });
      return;
    }

    const meta = readPersistedSessionMeta();
    if (!meta) {
      await clearToken();
      set({
        token: null,
        role: null,
        user: null,
        isHydrated: true,
      });
      return;
    }

    set({
      token,
      role: meta.role,
      user: meta.user,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  },
  setSession: async ({ token, role, user }) => {
    await saveToken(token);
    getMedicalMmkv().set(SESSION_META_KEY, JSON.stringify({ role, user }));
    set({
      token,
      role,
      user,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  },
  clearSessionAndSensitiveCache: async reason => {
    await clearToken();
    clearMedicalCache();
    queryClient.clear();
    set({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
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
