import React, { useMemo } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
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

const SETTINGS_SCREEN_EDGES = ['left', 'right'] as const;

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
  const styles = useMemo(() => createStyles(theme), [theme]);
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
      edges={SETTINGS_SCREEN_EDGES}
    >
      <Text style={styles.subtitle}>
        Tùy chỉnh các loại thông báo đẩy và âm thanh. Thiết lập được lưu trực
        tiếp trên thiết bị.
      </Text>

      <View style={styles.card}>
        {SETTING_ROWS.map((row, index) => (
          <View
            key={row.key}
            style={[styles.row, index > 0 && styles.rowDivider]}
          >
            <View style={styles.textBlock}>
              <Text style={styles.rowTitle}>{row.title}</Text>
              <Text style={styles.rowDescription}>{row.description}</Text>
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
              thumbColor={theme.colors.surface}
            />
          </View>
        ))}
      </View>

      <LargeButton
        testID="notif-reset-button"
        label="Khôi phục mặc định"
        variant="outline"
        size="compact"
        onPress={resetToDefaults}
        style={styles.resetButton}
      />
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    subtitle: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      marginBottom: theme.spacing.md,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.lg,
      overflow: 'hidden',
      ...theme.shadows.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: theme.spacing.md,
      gap: theme.spacing.smd,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderSubtle,
    },
    textBlock: {
      flex: 1,
    },
    rowTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    rowDescription: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      marginTop: theme.spacing.xs,
    },
    resetButton: {
      marginTop: theme.spacing.lg,
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.primaryBorder,
    },
  });
}
