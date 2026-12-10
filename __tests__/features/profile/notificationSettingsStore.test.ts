import {
  clearMedicalCache,
  getPreferencesMmkv,
} from '../../../src/core/storage/mmkvStorage';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  NOTIFICATION_SETTINGS_STORAGE_KEY,
  readPersistedNotificationSettings,
  useNotificationSettingsStore,
} from '../../../src/features/profile/storage/notificationSettingsStore';

describe('notificationSettingsStore (MMKV persistence)', () => {
  beforeEach(() => {
    getPreferencesMmkv().clearAll();
    clearMedicalCache();
    useNotificationSettingsStore.getState().resetToDefaults();
  });

  it('provides sensible default notification settings when storage is empty', () => {
    expect(readPersistedNotificationSettings()).toEqual(
      DEFAULT_NOTIFICATION_SETTINGS,
    );
    expect(useNotificationSettingsStore.getState().settings).toEqual(
      DEFAULT_NOTIFICATION_SETTINGS,
    );
  });

  it('persists updated toggles to MMKV and restores them across app restart', () => {
    const store = useNotificationSettingsStore.getState();

    store.updateSetting('appointmentReminderEnabled', false);
    store.updateSetting('soundEnabled', false);
    store.updateSetting('uas7ReminderEnabled', false);

    const raw = getPreferencesMmkv().getString(
      NOTIFICATION_SETTINGS_STORAGE_KEY,
    );
    expect(raw).toBeDefined();

    // Simulate app restart: reset in-memory Zustand state, then hydrate from MMKV
    useNotificationSettingsStore.setState({
      settings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    });
    useNotificationSettingsStore.getState().hydrateFromStorage();

    expect(useNotificationSettingsStore.getState().settings).toEqual({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: false,
    });
  });

  it('survives clearMedicalCache because preferences are stored outside medical cache', () => {
    useNotificationSettingsStore
      .getState()
      .updateSetting('labResultEnabled', false);

    clearMedicalCache();

    expect(readPersistedNotificationSettings().labResultEnabled).toBe(false);
  });

  it('falls back to defaults if persisted JSON in MMKV is corrupted', () => {
    getPreferencesMmkv().set(
      NOTIFICATION_SETTINGS_STORAGE_KEY,
      '{corrupted-json',
    );

    useNotificationSettingsStore.getState().hydrateFromStorage();

    expect(useNotificationSettingsStore.getState().settings).toEqual(
      DEFAULT_NOTIFICATION_SETTINGS,
    );
  });

  it('hydrates from server settings and persists sanitized values to MMKV', () => {
    const hydrated = useNotificationSettingsStore
      .getState()
      .hydrateFromServer({
        appointmentReminderEnabled: false,
        labResultEnabled: true,
        uas7ReminderEnabled: false,
        soundEnabled: false,
      });

    expect(hydrated).toEqual({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: false,
    });
    expect(useNotificationSettingsStore.getState().settings).toEqual(hydrated);
    expect(readPersistedNotificationSettings()).toEqual(hydrated);
  });

  it('restores exact settings snapshot via replaceSettings for optimistic rollback', () => {
    useNotificationSettingsStore.getState().replaceSettings({
      appointmentReminderEnabled: false,
      labResultEnabled: false,
      uas7ReminderEnabled: true,
      soundEnabled: true,
    });

    expect(readPersistedNotificationSettings()).toEqual({
      appointmentReminderEnabled: false,
      labResultEnabled: false,
      uas7ReminderEnabled: true,
      soundEnabled: true,
    });
  });
});
