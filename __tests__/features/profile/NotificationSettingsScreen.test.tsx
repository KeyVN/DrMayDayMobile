import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { getPreferencesMmkv } from '../../../src/core/storage/mmkvStorage';
import {
  readPersistedNotificationSettings,
  useNotificationSettingsStore,
} from '../../../src/features/profile/storage/notificationSettingsStore';
import { NotificationSettingsScreen } from '../../../src/features/profile/screens/NotificationSettingsScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderNotificationSettings() {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <NotificationSettingsScreen />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree!;
}

describe('NotificationSettingsScreen', () => {
  beforeEach(() => {
    getPreferencesMmkv().clearAll();
    useNotificationSettingsStore.getState().resetToDefaults();
  });

  it('renders all 4 notification switches and persists toggles to MMKV', async () => {
    const tree = await renderNotificationSettings();

    const appointmentSwitch = tree.root.findByProps({
      testID: 'switch-appointment-reminder',
    });
    const labSwitch = tree.root.findByProps({
      testID: 'switch-lab-result',
    });
    const uas7Switch = tree.root.findByProps({
      testID: 'switch-uas7-reminder',
    });
    const soundSwitch = tree.root.findByProps({
      testID: 'switch-sound',
    });

    expect(appointmentSwitch.props.value).toBe(true);
    expect(labSwitch.props.value).toBe(true);
    expect(uas7Switch.props.value).toBe(true);
    expect(soundSwitch.props.value).toBe(true);

    await act(async () => {
      appointmentSwitch.props.onValueChange(false);
      uas7Switch.props.onValueChange(false);
      soundSwitch.props.onValueChange(false);
    });

    expect(readPersistedNotificationSettings()).toEqual({
      appointmentReminderEnabled: false,
      labResultEnabled: true,
      uas7ReminderEnabled: false,
      soundEnabled: false,
    });

    const resetBtn = tree.root.findByProps({
      testID: 'notif-reset-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      resetBtn.props.onPress();
    });

    expect(readPersistedNotificationSettings()).toEqual({
      appointmentReminderEnabled: true,
      labResultEnabled: true,
      uas7ReminderEnabled: true,
      soundEnabled: true,
    });

    await act(async () => {
      tree.unmount();
    });
  });
});
