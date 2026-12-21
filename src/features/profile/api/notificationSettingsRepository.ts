import { z } from 'zod';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import { zodStringBoolean } from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  readPersistedNotificationSettings,
  savePersistedNotificationSettings,
  type NotificationSettings,
} from '../storage/notificationSettingsStore';

export const NOTIFICATION_SETTINGS_QUERY_KEY = [
  'profile',
  'notification-settings',
] as const;

export const NOTIFICATION_SETTINGS_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể cập nhật cài đặt thông báo khi mất kết nối mạng.';

const notificationSettingsDtoSchema = z.object({
  appointment_reminder_enabled: zodStringBoolean,
  lab_result_enabled: zodStringBoolean,
  uas7_reminder_enabled: zodStringBoolean,
  sound_enabled: zodStringBoolean,
});

const notificationSettingsSchema: z.ZodType<NotificationSettings> = z.object({
  appointmentReminderEnabled: z.boolean(),
  labResultEnabled: z.boolean(),
  uas7ReminderEnabled: z.boolean(),
  soundEnabled: z.boolean(),
});

type NotificationSettingsDto = z.infer<typeof notificationSettingsDtoSchema>;

let mockNotificationSettings: NotificationSettings = {
  ...DEFAULT_NOTIFICATION_SETTINGS,
};

export function resetMockNotificationSettings(): void {
  mockNotificationSettings = { ...DEFAULT_NOTIFICATION_SETTINGS };
}

function unwrapEnvelopeData(raw: unknown): unknown {
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    return (raw as { data: unknown }).data;
  }
  return raw;
}

function mapDtoToNotificationSettings(
  dto: NotificationSettingsDto,
): NotificationSettings {
  return {
    appointmentReminderEnabled: dto.appointment_reminder_enabled,
    labResultEnabled: dto.lab_result_enabled,
    uas7ReminderEnabled: dto.uas7_reminder_enabled,
    soundEnabled: dto.sound_enabled,
  };
}

function mapNotificationSettingsToDto(
  settings: NotificationSettings,
): NotificationSettingsDto {
  return {
    appointment_reminder_enabled: settings.appointmentReminderEnabled,
    lab_result_enabled: settings.labResultEnabled,
    uas7_reminder_enabled: settings.uas7ReminderEnabled,
    sound_enabled: settings.soundEnabled,
  };
}

function assertOnlineForMutation(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(NOTIFICATION_SETTINGS_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: NOTIFICATION_SETTINGS_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }
}

export interface NotificationSettingsRepositoryOptions {
  useMock?: boolean;
}

function isUnsupportedNotificationSettingsError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  if (error.code === 'NETWORK_ERROR' || error.code === '1002') {
    return false;
  }
  return (
    error.status === 404 ||
    error.status === 405 ||
    error.status === 500 ||
    error.code === '1004' ||
    error.code === '1012'
  );
}

/**
 * Fetches notification preferences from `GET /api/v1/notification-settings`.
 * Falls back to local MMKV preferences if the server endpoint is unsupported (404/405/500/1012).
 */
export async function getNotificationSettings(
  options?: NotificationSettingsRepositoryOptions,
): Promise<NotificationSettings> {
  const useMock = options?.useMock ?? isMockEnabled('notificationSettings');
  if (useMock) {
    return { ...mockNotificationSettings };
  }

  try {
    const rawResponse = (await apiClient.get('/api/v1/notification-settings'))
      .data;
    const data = unwrapEnvelopeData(rawResponse);
    return mapDtoToNotificationSettings(
      notificationSettingsDtoSchema.parse(data),
    );
  } catch (error) {
    if (isUnsupportedNotificationSettingsError(error)) {
      return readPersistedNotificationSettings();
    }
    throw error;
  }
}

/**
 * Updates notification preferences via `PUT /api/v1/notification-settings`.
 * Falls back to local MMKV persistence if the server endpoint is unsupported (404/405/500/1012).
 */
export async function updateNotificationSettings(
  settings: NotificationSettings,
  options?: NotificationSettingsRepositoryOptions,
): Promise<NotificationSettings> {
  assertOnlineForMutation();
  const validated = notificationSettingsSchema.parse(settings);
  const useMock = options?.useMock ?? isMockEnabled('notificationSettings');

  if (useMock) {
    mockNotificationSettings = { ...validated };
    return { ...mockNotificationSettings };
  }

  try {
    const rawResponse = (
      await apiClient.put(
        '/api/v1/notification-settings',
        mapNotificationSettingsToDto(validated),
      )
    ).data;
    const data = unwrapEnvelopeData(rawResponse);
    return mapDtoToNotificationSettings(
      notificationSettingsDtoSchema.parse(data),
    );
  } catch (error) {
    if (isUnsupportedNotificationSettingsError(error)) {
      savePersistedNotificationSettings(validated);
      return { ...validated };
    }
    throw error;
  }
}
