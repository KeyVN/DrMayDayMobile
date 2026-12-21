import {
  clearMedicalCache,
  getMedicalMmkv,
  getPreferencesMmkv,
} from '../../../src/core/storage/mmkvStorage';
import {
  clearPendingRedAlertSession,
  loadPendingRedAlertSession,
  PENDING_RED_ALERT_SESSION_KEY,
  savePendingRedAlertSession,
} from '../../../src/features/triage/storage/pendingRedAlertStore';

describe('pendingRedAlertStore (ADR-0004 encrypted MMKV)', () => {
  beforeEach(() => {
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
  });

  afterEach(() => {
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
  });

  it('saves, loads, and clears the pending session in drmayday-medical-cache without touching preferences', () => {
    expect(loadPendingRedAlertSession()).toBeNull();

    savePendingRedAlertSession('  ra-prelogin-001  ');

    expect(getMedicalMmkv().getString(PENDING_RED_ALERT_SESSION_KEY)).toBe(
      'ra-prelogin-001',
    );
    expect(
      getPreferencesMmkv().getString(PENDING_RED_ALERT_SESSION_KEY),
    ).toBeUndefined();
    expect(loadPendingRedAlertSession()).toBe('ra-prelogin-001');

    clearPendingRedAlertSession();
    expect(loadPendingRedAlertSession()).toBeNull();
  });

  it('automatically removes pending red-alert session when clearMedicalCache runs on logout', () => {
    savePendingRedAlertSession('ra-logout-clear');
    expect(loadPendingRedAlertSession()).toBe('ra-logout-clear');

    clearMedicalCache();

    expect(loadPendingRedAlertSession()).toBeNull();
    expect(
      getMedicalMmkv().getString(PENDING_RED_ALERT_SESSION_KEY),
    ).toBeUndefined();
  });

  it('ignores blank session IDs and cleans up whitespace-only stored values', () => {
    savePendingRedAlertSession('   ');
    expect(loadPendingRedAlertSession()).toBeNull();

    getMedicalMmkv().set(PENDING_RED_ALERT_SESSION_KEY, '   ');
    expect(loadPendingRedAlertSession()).toBeNull();
    expect(
      getMedicalMmkv().getString(PENDING_RED_ALERT_SESSION_KEY),
    ).toBeUndefined();
  });
});
