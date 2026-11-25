import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import {
  useNotificationSettingsStore,
  type NotificationSettings,
} from '../storage/notificationSettingsStore';

interface SettingRowConfig {
  key: keyof NotificationSettings;
  testID: string;
  title: string;
  description: string;
}

const SETTING_ROWS: SettingRowConfig[] = [
  {
    key: 'appointmentReminderEnabled',
    testID: 'switch-appointment-reminder',
    title: 'Nhắc lịch tái khám',
    description: 'Nhận thông báo đẩy trước lịch hẹn khám và theo dõi.',
  },
  {
    key: 'labResultEnabled',
    testID: 'switch-lab-result',
    title: 'Kết quả xét nghiệm',
    description: 'Thông báo ngay khi bác sĩ cập nhật kết quả cận lâm sàng.',
  },
  {
    key: 'uas7ReminderEnabled',
    testID: 'switch-uas7-reminder',
    title: 'Nhắc chấm điểm UAS7 hằng ngày',
    description: 'Nhắc nhở chấm điểm ngứa (HSS7) và mảng sẩn (ISS7) mỗi ngày.',
  },
  {
    key: 'soundEnabled',
    testID: 'switch-sound',
    title: 'Âm thanh thông báo',
    description: 'Phát âm báo khi có thông báo y tế mới.',
  },
];

export function NotificationSettingsScreen(): React.JSX.Element {
  const theme = useTheme();
  const settings = useNotificationSettingsStore(state => state.settings);
  const updateSetting = useNotificationSettingsStore(
    state => state.updateSetting,
  );
  const resetToDefaults = useNotificationSettingsStore(
    state => state.resetToDefaults,
  );

  return (
    <ScreenContainer
      testID="profile-notification-settings-screen"
      showOfflineBanner={false}
    >
      <Text
        style={[
          styles.heading,
          {
            color: theme.colors.text,
            fontSize: theme.typography.heading,
            marginBottom: theme.spacing.xs,
          },
        ]}
      >
        Cấu hình thông báo
      </Text>
      <Text
        style={{
          color: theme.colors.textMuted,
          fontSize: theme.typography.body,
          marginBottom: theme.spacing.lg,
        }}
      >
        Tùy chỉnh các loại thông báo đẩy và âm thanh. Thiết lập được lưu trực
        tiếp trên thiết bị.
      </Text>

      {SETTING_ROWS.map(row => (
        <View
          key={row.key}
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          <View style={styles.textBlock}>
            <Text
              style={[
                styles.rowTitle,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.body,
                },
              ]}
            >
              {row.title}
            </Text>
            <Text
              style={{
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                marginTop: theme.spacing.xs,
              }}
            >
              {row.description}
            </Text>
          </View>
          <Switch
            testID={row.testID}
            accessibilityLabel={row.title}
            value={settings[row.key]}
            onValueChange={nextValue => updateSetting(row.key, nextValue)}
            trackColor={{
              false: theme.colors.border,
              true: theme.colors.primary,
            }}
            thumbColor={theme.colors.background}
          />
        </View>
      ))}

      <LargeButton
        testID="notif-reset-button"
        label="Khôi phục mặc định"
        variant="outline"
        onPress={resetToDefaults}
        style={{ marginTop: theme.spacing.md }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontWeight: '700',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    gap: 12,
  },
  textBlock: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '700',
  },
});
