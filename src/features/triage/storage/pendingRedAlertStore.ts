import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';

export const PENDING_RED_ALERT_SESSION_KEY = 'pending-red-alert-session';

/**
 * Persists a pre-login red-alert screening `application_session_id` in encrypted
 * MMKV (`drmayday-medical-cache`, ADR-0004). Automatically cleared when
 * `clearMedicalCache()` runs on logout.
 */
export function savePendingRedAlertSession(sessionId: string): void {
  const normalized = sessionId.trim();
  if (!normalized) {
    return;
  }
  getMedicalMmkv().set(PENDING_RED_ALERT_SESSION_KEY, normalized);
}

/**
 * Reads the pending pre-login red-alert screening session ID from encrypted MMKV.
 * Returns `null` if missing or blank (and cleans up blank entries).
 */
export function loadPendingRedAlertSession(): string | null {
  const mmkv = getMedicalMmkv();
  const raw = mmkv.getString(PENDING_RED_ALERT_SESSION_KEY);
  if (!raw) {
    return null;
  }
  const normalized = raw.trim();
  if (!normalized) {
    mmkv.remove(PENDING_RED_ALERT_SESSION_KEY);
    return null;
  }
  return normalized;
}

/**
 * Removes the pending pre-login red-alert screening session ID from encrypted MMKV.
 */
export function clearPendingRedAlertSession(): void {
  getMedicalMmkv().remove(PENDING_RED_ALERT_SESSION_KEY);
}
