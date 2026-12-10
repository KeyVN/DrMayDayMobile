import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { SectionHeader } from '../../../core/ui/V3DataDisplay';
import { WarmCard } from '../../../core/ui/WarmCard';
import {
  getNotificationSettings,
  NOTIFICATION_SETTINGS_OFFLINE_ERROR_MESSAGE,
  NOTIFICATION_SETTINGS_QUERY_KEY,
  updateNotificationSettings,
} from '../api/notificationSettingsRepository';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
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
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const settings = useNotificationSettingsStore(state => state.settings);
  const hydrateFromServer = useNotificationSettingsStore(
    state => state.hydrateFromServer,
  );
  const replaceSettings = useNotificationSettingsStore(
    state => state.replaceSettings,
  );

  const [syncError, setSyncError] = useState<string | null>(null);
  const lastHydratedAtRef = useRef<number>(0);

  const settingsQuery = useQuery({
    queryKey: NOTIFICATION_SETTINGS_QUERY_KEY,
    queryFn: () => getNotificationSettings(),
    enabled: !isOffline,
  });

  const updateMutation = useMutation({
    mutationFn: (nextSettings: NotificationSettings) =>
      updateNotificationSettings(nextSettings),
    onMutate: async nextSettings => {
      setSyncError(null);
      const previousSettings = useNotificationSettingsStore.getState().settings;
      replaceSettings(nextSettings);
      return { previousSettings };
    },
    onSuccess: savedSettings => {
      hydrateFromServer(savedSettings);
      queryClient.setQueryData(NOTIFICATION_SETTINGS_QUERY_KEY, savedSettings);
    },
    onError: (error, _variables, context) => {
      if (context?.previousSettings) {
        replaceSettings(context.previousSettings);
      }
      const message =
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : 'Không thể đồng bộ cài đặt thông báo. Đã khôi phục trạng thái trước đó.';
      setSyncError(message);
    },
  });

  useEffect(() => {
    if (
      settingsQuery.data &&
      settingsQuery.dataUpdatedAt > lastHydratedAtRef.current &&
      !updateMutation.isPending
    ) {
      lastHydratedAtRef.current = settingsQuery.dataUpdatedAt;
      hydrateFromServer(settingsQuery.data);
    }
  }, [
    settingsQuery.data,
    settingsQuery.dataUpdatedAt,
    updateMutation.isPending,
    hydrateFromServer,
  ]);

  const applySettingsUpdate = (nextSettings: NotificationSettings) => {
    if (isOffline) {
      setSyncError(NOTIFICATION_SETTINGS_OFFLINE_ERROR_MESSAGE);
      return;
    }
    if (updateMutation.isPending) {
      return;
    }
    updateMutation.mutate(nextSettings);
  };

  const handleToggle = <K extends keyof NotificationSettings>(
    key: K,
    nextValue: NotificationSettings[K],
  ) => {
    const current = useNotificationSettingsStore.getState().settings;
    applySettingsUpdate({
      ...current,
      [key]: nextValue,
    });
  };

  const handleReset = () => {
    applySettingsUpdate({ ...DEFAULT_NOTIFICATION_SETTINGS });
  };

  const controlsDisabled = isOffline || updateMutation.isPending;
  const fetchErrorMessage =
    settingsQuery.isError && !isOffline
      ? settingsQuery.error instanceof Error &&
        settingsQuery.error.message.trim().length > 0
        ? settingsQuery.error.message
        : 'Không thể tải cài đặt thông báo từ máy chủ.'
      : null;
  const displayedError = syncError ?? fetchErrorMessage;

  return (
    <ScreenContainer
      testID="profile-notification-settings-screen"
      showOfflineBanner
      isOffline={isOffline}
      edges={SETTINGS_SCREEN_EDGES}
    >
      <Text style={styles.subtitle}>
        Tùy chỉnh các loại thông báo đẩy và âm thanh. Cài đặt được đồng bộ với
        tài khoản và lưu đệm trên thiết bị.
      </Text>

      {displayedError ? (
        <ErrorBanner
          testID="notif-settings-error-banner"
          message={displayedError}
          onRetry={
            settingsQuery.isError && !syncError
              ? () => {
                  settingsQuery.refetch().catch(() => {
                    // Error state is handled by React Query
                  });
                }
              : undefined
          }
          style={styles.bannerSpacer}
        />
      ) : null}

      {settingsQuery.isLoading && !isOffline ? (
        <View testID="notif-settings-loading" style={styles.statusRow}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.statusText}>
            Đang tải cài đặt từ máy chủ...
          </Text>
        </View>
      ) : null}

      {updateMutation.isPending ? (
        <View testID="notif-settings-saving" style={styles.statusRow}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.statusText}>Đang lưu thay đổi...</Text>
        </View>
      ) : null}

      <SectionHeader title="Kênh thông báo" style={styles.sectionHeader} />

      <WarmCard testID="notif-settings-card" style={styles.card}>
        {SETTING_ROWS.map((row, index) => (
          <View
            key={row.key}
            style={[styles.row, index > 0 && styles.rowDivider]}
          >
            <View style={styles.rowIconWrap}>
              <AppIcon
                name={row.key === 'labResultEnabled' ? 'activity' : 'bell'}
                size={18}
                color={theme.colors.primary}
              />
            </View>
            <View style={styles.textBlock}>
              <Text style={styles.rowTitle}>{row.title}</Text>
              <Text style={styles.rowDescription}>{row.description}</Text>
            </View>
            <Switch
              testID={row.testID}
              accessibilityLabel={row.title}
              value={settings[row.key]}
              disabled={controlsDisabled}
              onValueChange={nextValue => handleToggle(row.key, nextValue)}
              trackColor={{
                false: theme.colors.border,
                true: theme.colors.primary,
              }}
              thumbColor={theme.colors.surface}
            />
          </View>
        ))}
      </WarmCard>

      <LargeButton
        testID="notif-reset-button"
        label="Khôi phục mặc định"
        variant="surface"
        size="compact"
        disabled={controlsDisabled}
        onPress={handleReset}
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
      lineHeight: 22,
      fontFamily: theme.typography.fontFamily.regular,
      marginBottom: theme.spacing.md,
    },
    sectionHeader: {
      marginBottom: theme.spacing.sm,
    },
    bannerSpacer: {
      marginBottom: theme.spacing.md,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    statusText: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    card: {
      padding: 0,
      overflow: 'hidden',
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
    rowIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textBlock: {
      flex: 1,
    },
    rowTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: 20,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    rowDescription: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.small,
      lineHeight: 18,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
    resetButton: {
      marginTop: theme.spacing.lg,
      borderColor: theme.colors.primaryBorder,
    },
  });
}
