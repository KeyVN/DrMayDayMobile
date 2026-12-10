import { create } from 'zustand';
import type { UserNotificationSettings } from '../../../contracts/profile.contract';
import { getPreferencesMmkv } from '../../../core/storage/mmkvStorage';

export const NOTIFICATION_SETTINGS_STORAGE_KEY =
  'drmayday-user-notification-settings';

export interface NotificationSettings extends UserNotificationSettings {
  uas7ReminderEnabled: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  appointmentReminderEnabled: true,
  labResultEnabled: true,
  uas7ReminderEnabled: true,
  soundEnabled: true,
};

function sanitizeSettings(raw: unknown): NotificationSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  const candidate = raw as Partial<Record<keyof NotificationSettings, unknown>>;
  return {
    appointmentReminderEnabled:
      typeof candidate.appointmentReminderEnabled === 'boolean'
        ? candidate.appointmentReminderEnabled
        : DEFAULT_NOTIFICATION_SETTINGS.appointmentReminderEnabled,
    labResultEnabled:
      typeof candidate.labResultEnabled === 'boolean'
        ? candidate.labResultEnabled
        : DEFAULT_NOTIFICATION_SETTINGS.labResultEnabled,
    uas7ReminderEnabled:
      typeof candidate.uas7ReminderEnabled === 'boolean'
        ? candidate.uas7ReminderEnabled
        : DEFAULT_NOTIFICATION_SETTINGS.uas7ReminderEnabled,
    soundEnabled:
      typeof candidate.soundEnabled === 'boolean'
        ? candidate.soundEnabled
        : DEFAULT_NOTIFICATION_SETTINGS.soundEnabled,
  };
}

export function readPersistedNotificationSettings(): NotificationSettings {
  const raw = getPreferencesMmkv().getString(NOTIFICATION_SETTINGS_STORAGE_KEY);
  if (!raw) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  try {
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

export function savePersistedNotificationSettings(
  settings: NotificationSettings,
): void {
  getPreferencesMmkv().set(
    NOTIFICATION_SETTINGS_STORAGE_KEY,
    JSON.stringify(settings),
  );
}

export interface NotificationSettingsStoreState {
  settings: NotificationSettings;
  updateSetting: <K extends keyof NotificationSettings>(
    key: K,
    value: NotificationSettings[K],
  ) => void;
  setSettings: (partial: Partial<NotificationSettings>) => void;
  hydrateFromServer: (
    serverSettings: Partial<NotificationSettings>,
  ) => NotificationSettings;
  replaceSettings: (next: NotificationSettings) => void;
  hydrateFromStorage: () => void;
  resetToDefaults: () => void;
}

export const useNotificationSettingsStore =
  create<NotificationSettingsStoreState>((set, get) => ({
    settings: readPersistedNotificationSettings(),
    updateSetting: (key, value) => {
      const next: NotificationSettings = {
        ...get().settings,
        [key]: value,
      };
      savePersistedNotificationSettings(next);
      set({ settings: next });
    },
    setSettings: partial => {
      const next: NotificationSettings = sanitizeSettings({
        ...get().settings,
        ...partial,
      });
      savePersistedNotificationSettings(next);
      set({ settings: next });
    },
    hydrateFromServer: serverSettings => {
      const next = sanitizeSettings(serverSettings);
      savePersistedNotificationSettings(next);
      set({ settings: next });
      return next;
    },
    replaceSettings: next => {
      const sanitized = sanitizeSettings(next);
      savePersistedNotificationSettings(sanitized);
      set({ settings: sanitized });
    },
    hydrateFromStorage: () => {
      set({ settings: readPersistedNotificationSettings() });
    },
    resetToDefaults: () => {
      const next = { ...DEFAULT_NOTIFICATION_SETTINGS };
      savePersistedNotificationSettings(next);
      set({ settings: next });
    },
  }));
