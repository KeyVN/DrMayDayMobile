import { create } from 'zustand';
import {
  clearRefreshToken,
  clearToken,
  getRefreshToken,
  getToken,
  saveRefreshToken,
  saveToken,
} from '../storage/keychainTokenStore';
import {
  clearMedicalCache,
  getMedicalMmkv,
  initializeMedicalEncryptionKey,
} from '../storage/mmkvStorage';
import { queryClient } from '../storage/QueryPersistProvider';

const sensitiveCacheClearers = new Set<() => void>();

/**
 * Registers an in-memory PII cache reset hook invoked whenever sensitive
 * session state is cleared or switched between users.
 */
export function registerSensitiveCacheClearer(clearer: () => void): () => void {
  sensitiveCacheClearers.add(clearer);
  return () => {
    sensitiveCacheClearers.delete(clearer);
  };
}

function runSensitiveCacheClearers(): void {
  sensitiveCacheClearers.forEach(clearer => {
    try {
      clearer();
    } catch {
      // Never block logout/session wipe if a feature cache hook throws.
    }
  });
}

export type UserRole = 'PATIENT' | 'DOCTOR';

export type SessionNoticeType = 'success' | 'error';

export interface SessionUser {
  id: string;
  personId?: string;
  role: UserRole;
  fullName?: string;
  phone?: string;
  email?: string;
}

export interface SessionState {
  token: string | null;
  refreshToken: string | null;
  role: UserRole | null;
  user: SessionUser | null;
  isHydrated: boolean;
  isLoggingOut: boolean;
  sessionExpiredMessage: string | null;
  sessionNoticeType: SessionNoticeType;
  setLoggingOut: (loggingOut: boolean) => void;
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
const SESSION_TOKEN_BACKUP_KEY = 'drmayday-session-token-backup';
const SESSION_REFRESH_BACKUP_KEY = 'drmayday-session-refresh-backup';

function readSessionTokenBackup(key: string): string | null {
  try {
    const raw = getMedicalMmkv().getString(key);
    return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

function writeSessionTokenBackup(
  key: string,
  value: string | null | undefined,
): void {
  try {
    if (typeof value === 'string' && value.trim().length > 0) {
      getMedicalMmkv().set(key, value.trim());
    } else if (value === null) {
      getMedicalMmkv().remove(key);
    }
  } catch {
    // Non-fatal; OS Keychain remains primary token store.
  }
}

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
  isLoggingOut: false,
  sessionExpiredMessage: null,
  sessionNoticeType: 'error',
  setLoggingOut: loggingOut => set({ isLoggingOut: loggingOut }),
  hydrateSession: async () => {
    try {
      await initializeMedicalEncryptionKey();
    } catch {
      // Fallback safely when Keychain is unavailable in constrained environments.
    }
    const token =
      (await getToken()) ?? readSessionTokenBackup(SESSION_TOKEN_BACKUP_KEY);
    const refreshToken =
      (await getRefreshToken()) ??
      readSessionTokenBackup(SESSION_REFRESH_BACKUP_KEY);
    if (!token) {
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
      sessionNoticeType: 'error',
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
      runSensitiveCacheClearers();
      queryClient.clear();
    } else if (previousUserId === null) {
      const pendingKey = 'patient-local-biometrics:pending';
      const pendingRaw = getMedicalMmkv().getString(pendingKey);
      if (pendingRaw) {
        try {
          const parsed = JSON.parse(pendingRaw) as { pendingPhone?: string };
          const pendingDigits = (parsed.pendingPhone ?? '').replace(/\D+/g, '');
          const userDigits = (user.phone ?? '').replace(/\D+/g, '');
          if (!pendingDigits || !userDigits || pendingDigits !== userDigits) {
            getMedicalMmkv().remove(pendingKey);
          }
        } catch {
          getMedicalMmkv().remove(pendingKey);
        }
      }
    }
    await saveToken(token);
    await persistRefreshTokenDelta(refreshToken);
    writeSessionTokenBackup(SESSION_TOKEN_BACKUP_KEY, token);
    writeSessionTokenBackup(SESSION_REFRESH_BACKUP_KEY, refreshToken);
    getMedicalMmkv().set(SESSION_META_KEY, JSON.stringify({ role, user }));
    set({
      token,
      refreshToken: refreshToken ?? null,
      role,
      user,
      isHydrated: true,
      isLoggingOut: false,
      sessionExpiredMessage: null,
      sessionNoticeType: 'error',
    });
  },
  updateTokens: async ({ token, refreshToken, role, user }) => {
    await saveToken(token);
    await persistRefreshTokenDelta(refreshToken);
    writeSessionTokenBackup(SESSION_TOKEN_BACKUP_KEY, token);
    writeSessionTokenBackup(SESSION_REFRESH_BACKUP_KEY, refreshToken);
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
      sessionNoticeType: 'error',
    });
  },
  clearSessionAndSensitiveCache: async (reason, noticeType = 'error') => {
    try {
      try {
        await clearToken();
      } catch {
        // Ensure logout/session clear never gets stuck if Keychain fails
      }
      try {
        await clearRefreshToken();
      } catch {
        // Ignore Keychain failure and still clear in-memory session
      }
      try {
        clearMedicalCache();
      } catch {
        // Ignore MMKV clear failure and still clear in-memory session
      }
      try {
        runSensitiveCacheClearers();
      } catch {
        // Ignore callback failure and still clear in-memory session
      }
      queryClient.clear();
    } finally {
      set({
        token: null,
        refreshToken: null,
        role: null,
        user: null,
        isHydrated: true,
        isLoggingOut: false,
        sessionExpiredMessage: reason ?? null,
        sessionNoticeType: noticeType,
      });
    }
  },
}));

export function getSessionState(): SessionState {
  return useSessionStore.getState();
}

export function setSessionLoggingOut(loggingOut: boolean): void {
  useSessionStore.getState().setLoggingOut(loggingOut);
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
