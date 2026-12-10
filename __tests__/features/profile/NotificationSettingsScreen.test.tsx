import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { apiClient } from '../../../src/core/api/apiClient';
import { getPreferencesMmkv } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import * as notificationSettingsRepository from '../../../src/features/profile/api/notificationSettingsRepository';
import { NotificationSettingsScreen } from '../../../src/features/profile/screens/NotificationSettingsScreen';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  readPersistedNotificationSettings,
  useNotificationSettingsStore,
} from '../../../src/features/profile/storage/notificationSettingsStore';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: false,
        networkMode: 'online',
      },
    },
  });
}

async function renderNotificationSettings() {
  const client = createTestQueryClient();
  const utils = await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <NotificationSettingsScreen />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  return { ...utils, client };
}

describe('NotificationSettingsScreen', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    getPreferencesMmkv().clearAll();
    useNotificationSettingsStore.getState().resetToDefaults();
    notificationSettingsRepository.resetMockNotificationSettings();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await act(async () => {
      onlineManager.setOnline(true);
    });
  });

  it('renders all 4 notification switches and persists toggles to MMKV and backend', async () => {
    const updateSpy = jest.spyOn(
      notificationSettingsRepository,
      'updateNotificationSettings',
    );
    const { getByTestId, unmount, client } = await renderNotificationSettings();

    await waitFor(() => {
      expect(getByTestId('switch-appointment-reminder').props.value).toBe(true);
    });
    expect(getByTestId('switch-lab-result').props.value).toBe(true);
    expect(getByTestId('switch-uas7-reminder').props.value).toBe(true);
    expect(getByTestId('switch-sound').props.value).toBe(true);

    await act(async () => {
      fireEvent(getByTestId('switch-appointment-reminder'), 'valueChange', false);
    });
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      fireEvent(getByTestId('switch-uas7-reminder'), 'valueChange', false);
    });
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(2);
    });

    await act(async () => {
      fireEvent(getByTestId('switch-sound'), 'valueChange', false);
    });
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(3);
    });

    expect(readPersistedNotificationSettings()).toEqual({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: false,
    });
    expect(updateSpy).toHaveBeenLastCalledWith({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: false,
    });

    await act(async () => {
      fireEvent.press(getByTestId('notif-reset-button'));
    });

    await waitFor(() => {
      expect(updateSpy).toHaveBeenLastCalledWith(DEFAULT_NOTIFICATION_SETTINGS);
    });
    expect(readPersistedNotificationSettings()).toEqual(
      DEFAULT_NOTIFICATION_SETTINGS,
    );

    await unmount();
    client.clear();
  });

  it('hydrates notification settings from server on mount and updates MMKV cache', async () => {
    const getSpy = jest
      .spyOn(notificationSettingsRepository, 'getNotificationSettings')
      .mockResolvedValue({
        appointmentReminderEnabled: false,
        labResultEnabled: true,
        uas7ReminderEnabled: false,
        soundEnabled: false,
      });

    const { getByTestId, unmount, client } = await renderNotificationSettings();

    await waitFor(() => {
      expect(getByTestId('switch-appointment-reminder').props.value).toBe(false);
    });

    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getByTestId('switch-lab-result').props.value).toBe(true);
    expect(getByTestId('switch-uas7-reminder').props.value).toBe(false);
    expect(getByTestId('switch-sound').props.value).toBe(false);
    expect(readPersistedNotificationSettings()).toEqual({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: false,
    });

    await unmount();
    client.clear();
  });

  it('rolls back optimistic toggle and shows ErrorBanner when server update fails', async () => {
    jest
      .spyOn(notificationSettingsRepository, 'getNotificationSettings')
      .mockResolvedValue({ ...DEFAULT_NOTIFICATION_SETTINGS });
    jest
      .spyOn(notificationSettingsRepository, 'updateNotificationSettings')
      .mockRejectedValue(new Error('Máy chủ bận, không thể lưu cài đặt'));

    const { getByTestId, getByText, unmount, client } =
      await renderNotificationSettings();

    await waitFor(() => {
      expect(getByTestId('switch-lab-result').props.value).toBe(true);
    });

    await act(async () => {
      fireEvent(getByTestId('switch-lab-result'), 'valueChange', false);
    });

    await waitFor(() => {
      expect(getByTestId('notif-settings-error-banner')).toBeTruthy();
    });

    expect(getByText('Máy chủ bận, không thể lưu cài đặt')).toBeTruthy();
    expect(getByTestId('switch-lab-result').props.value).toBe(true);
    expect(readPersistedNotificationSettings().labResultEnabled).toBe(true);

    await unmount();
    client.clear();
  });

  it('renders cached MMKV settings read-only with OfflineBanner and blocks changes when offline', async () => {
    useNotificationSettingsStore.getState().hydrateFromServer({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: true,
    });
    onlineManager.setOnline(false);

    const getSpy = jest.spyOn(
      notificationSettingsRepository,
      'getNotificationSettings',
    );
    const updateSpy = jest.spyOn(
      notificationSettingsRepository,
      'updateNotificationSettings',
    );

    const { getByTestId, unmount, client } = await renderNotificationSettings();

    expect(getSpy).not.toHaveBeenCalled();
    expect(getByTestId('offline-banner')).toBeTruthy();

    const appointmentSwitch = getByTestId('switch-appointment-reminder');
    const resetBtn = getByTestId('notif-reset-button');

    expect(appointmentSwitch.props.value).toBe(false);
    expect(appointmentSwitch.props.disabled).toBe(true);
    expect(resetBtn.props.accessibilityState?.disabled).toBe(true);

    await act(async () => {
      fireEvent(appointmentSwitch, 'valueChange', true);
      fireEvent.press(resetBtn);
    });

    expect(updateSpy).not.toHaveBeenCalled();
    expect(readPersistedNotificationSettings().appointmentReminderEnabled).toBe(
      false,
    );

    await unmount();
    client.clear();
  });

  it('notificationSettingsRepository maps snake_case GET/PUT /api/v1/notification-settings contract', async () => {
    const getApiSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        code: 1000,
        data: {
          appointment_reminder_enabled: false,
          lab_result_enabled: true,
          uas7_reminder_enabled: false,
          sound_enabled: true,
        },
      },
    });
    const putApiSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({
      data: {
        code: 1000,
        data: {
          appointment_reminder_enabled: true,
          lab_result_enabled: false,
          uas7_reminder_enabled: true,
          sound_enabled: false,
        },
      },
    });

    const fetched =
      await notificationSettingsRepository.getNotificationSettings({
        useMock: false,
      });
    expect(getApiSpy).toHaveBeenCalledWith('/api/v1/notification-settings');
    expect(fetched).toEqual({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: true,
    });

    const updated =
      await notificationSettingsRepository.updateNotificationSettings(
        {
          appointmentReminderEnabled: true,
          labResultEnabled: false,
          uas7ReminderEnabled: true,
          soundEnabled: false,
        },
        { useMock: false },
      );
    expect(putApiSpy).toHaveBeenCalledWith('/api/v1/notification-settings', {
      appointment_reminder_enabled: true,
      lab_result_enabled: false,
      uas7_reminder_enabled: true,
      sound_enabled: false,
    });
    expect(updated).toEqual({
      appointmentReminderEnabled: true,
      labResultEnabled: false,
      uas7ReminderEnabled: true,
      soundEnabled: false,
    });
  });
});
