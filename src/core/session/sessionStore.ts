import { create } from 'zustand';
import {
  clearRefreshToken,
  clearToken,
  getRefreshToken,
  getToken,
  saveRefreshToken,
  saveToken,
} from '../storage/keychainTokenStore';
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

export type SessionNoticeType = 'success' | 'error';

export interface SessionState {
  token: string | null;
  refreshToken: string | null;
  role: UserRole | null;
  user: SessionUser | null;
  isHydrated: boolean;
  sessionExpiredMessage: string | null;
  sessionNoticeType: SessionNoticeType;
  hydrateSession: () => Promise<void>;
  setSession: (payload: {
    token: string;
    refreshToken?: string | null;
    role: UserRole;
    user: SessionUser;
  }) => Promise<void>;
  updateTokens: (payload: {
    token: string;
    refreshToken?: string | null;
    role?: UserRole;
    user?: SessionUser;
  }) => Promise<void>;
  clearSessionAndSensitiveCache: (
    reason?: string,
    noticeType?: SessionNoticeType,
  ) => Promise<void>;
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

async function persistRefreshTokenDelta(
  refreshToken: string | null | undefined,
): Promise<void> {
  if (refreshToken) {
    await saveRefreshToken(refreshToken);
  } else if (refreshToken === null) {
    await clearRefreshToken();
  }
}

export const useSessionStore = create<SessionState>((set, get) => ({
  token: null,
  refreshToken: null,
  role: null,
  user: null,
  isHydrated: true,
  sessionExpiredMessage: null,
  sessionNoticeType: 'error',
  hydrateSession: async () => {
    const token = await getToken();
    const refreshToken = await getRefreshToken();
    if (!token) {
      if (refreshToken) {
        await clearRefreshToken();
      }
      clearMedicalCache();
      queryClient.clear();
      set({
        token: null,
        refreshToken: null,
        role: null,
        user: null,
        isHydrated: true,
      });
      return;
    }

    const meta = readPersistedSessionMeta();
    if (!meta) {
      await clearToken();
      await clearRefreshToken();
      clearMedicalCache();
      queryClient.clear();
      set({
        token: null,
        refreshToken: null,
        role: null,
        user: null,
        isHydrated: true,
      });
      return;
    }

    set({
      token,
      refreshToken,
      role: meta.role,
      user: meta.user,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  },
  setSession: async ({ token, refreshToken, role, user }) => {
    const previousMeta = readPersistedSessionMeta();
    const previousUserId = previousMeta?.user.id ?? get().user?.id ?? null;
    const previousRole = previousMeta?.role ?? get().role ?? null;
    if (
      (previousUserId !== null && previousUserId !== user.id) ||
      (previousRole !== null && previousRole !== role)
    ) {
      clearMedicalCache();
      queryClient.clear();
    }
    await saveToken(token);
    await persistRefreshTokenDelta(refreshToken);
    getMedicalMmkv().set(SESSION_META_KEY, JSON.stringify({ role, user }));
    set({
      token,
      refreshToken: refreshToken ?? null,
      role,
      user,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  },
  updateTokens: async ({ token, refreshToken, role, user }) => {
    await saveToken(token);
    await persistRefreshTokenDelta(refreshToken);
    const current = get();
    const nextRole = role ?? current.role;
    const nextUser = user ?? current.user;
    const nextRefreshToken =
      refreshToken !== undefined ? refreshToken : current.refreshToken;
    if (nextRole && nextUser) {
      getMedicalMmkv().set(
        SESSION_META_KEY,
        JSON.stringify({ role: nextRole, user: nextUser }),
      );
    }
    set({
      token,
      refreshToken: nextRefreshToken,
      role: nextRole,
      user: nextUser,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  },
  clearSessionAndSensitiveCache: async (reason, noticeType = 'error') => {
    await clearToken();
    await clearRefreshToken();
    clearMedicalCache();
    queryClient.clear();
    set({
      token: null,
      refreshToken: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: reason ?? null,
      sessionNoticeType: noticeType,
    });
    await Promise.all([clearToken(), clearRefreshToken()]);

    await queryClient.cancelQueries();
    clearMedicalCache();
    queryClient.clear();
  },
}));

export function getSessionState(): SessionState {
  return useSessionStore.getState();
}

export async function updateSessionTokens(payload: {
  token: string;
  refreshToken?: string | null;
  role?: UserRole;
  user?: SessionUser;
}): Promise<void> {
  await useSessionStore.getState().updateTokens(payload);
}

export async function clearSessionAndSensitiveCache(
  reason?: string,
  noticeType?: SessionNoticeType,
): Promise<void> {
  await useSessionStore
    .getState()
    .clearSessionAndSensitiveCache(reason, noticeType);
}
