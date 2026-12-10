import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon, type AppIconName } from '../../../core/ui/AppIcon';
import { BottomSheetModal } from '../../../core/ui/BottomSheetModal';
import { LargeButton } from '../../../core/ui/LargeButton';
import { WarmCard } from '../../../core/ui/WarmCard';

export interface DoctorQuickActionsSheetProps {
  visible: boolean;
  onClose: () => void;
  onOpenPatients?: () => void;
  onOpenPendingQueue?: () => void;
  onOpenSchedule?: () => void;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onOpenHisSyncError?: () => void;
}

interface QuickActionEntry {
  key: string;
  testID: string;
  title: string;
  subtitle: string;
  icon: AppIconName;
  onPress?: () => void;
}

/**
 * V3 `quickSheet` bottom sheet preserving access to Patients, Pending Queue,
 * Schedule, Notifications, Profile/Settings, and HIS Sync Error inspection.
 */
export function DoctorQuickActionsSheet({
  visible,
  onClose,
  onOpenPatients,
  onOpenPendingQueue,
  onOpenSchedule,
  onOpenNotifications,
  onOpenProfile,
  onOpenHisSyncError,
}: DoctorQuickActionsSheetProps): React.JSX.Element | null {
  const theme = useTheme();

  const actions: QuickActionEntry[] = [
    {
      key: 'patients',
      testID: 'quick-action-patients',
      title: 'Tìm & mở bệnh nhân',
      subtitle: 'Tìm kiếm theo tên, SĐT, năm sinh và tiếp tục hồ sơ',
      icon: 'search',
      onPress: onOpenPatients,
    },
    {
      key: 'pending-queue',
      testID: 'quick-action-pending-queue',
      title: 'Hàng đợi chờ khám',
      subtitle: 'Xem tóm tắt hồ sơ và tiếp nhận ca khám mới',
      icon: 'stethoscope',
      onPress: onOpenPendingQueue,
    },
    {
      key: 'schedule',
      testID: 'quick-action-schedule',
      title: 'Lịch khám',
      subtitle: 'Theo dõi lịch khám hôm nay, tuần này và tái khám',
      icon: 'calendar',
      onPress: onOpenSchedule,
    },
    {
      key: 'notifications',
      testID: 'quick-action-notifications',
      title: 'Thông báo',
      subtitle: 'Cập nhật kết quả xét nghiệm và nhắc lịch khám',
      icon: 'bell',
      onPress: onOpenNotifications,
    },
    {
      key: 'profile',
      testID: 'quick-action-profile',
      title: 'Hồ sơ & Cài đặt bác sĩ',
      subtitle: 'Tài khoản, đổi mật khẩu và cài đặt thông báo',
      icon: 'user',
      onPress: onOpenProfile,
    },
    {
      key: 'his-sync',
      testID: 'quick-action-his-sync',
      title: 'Kiểm tra đồng bộ HIS',
      subtitle: 'Xem trạng thái đồng bộ dữ liệu HIS và bản nháp cục bộ',
      icon: 'alert-circle',
      onPress: onOpenHisSyncError,
    },
  ];

  const handleSelectAction = (callback?: () => void): void => {
    onClose();
    callback?.();
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Tác vụ nhanh"
      subtitle="Điều hướng nhanh các khu vực làm việc của bác sĩ"
      testID="doctor-quick-actions-sheet"
      footer={
        <LargeButton
          label="Đóng"
          variant="surface"
          onPress={onClose}
          testID="quick-action-close"
        />
      }
    >
      <View style={[styles.list, { gap: theme.spacing.sm }]}>
        {actions.map(action => (
          <WarmCard
            key={action.key}
            testID={action.testID}
            accessibilityLabel={action.title}
            onPress={() => handleSelectAction(action.onPress)}
            style={styles.card}
          >
            <View style={[styles.row, { gap: theme.spacing.smd }]}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: theme.colors.primarySoft,
                    borderRadius: theme.radii.md,
                  },
                ]}
              >
                <AppIcon
                  name={action.icon}
                  size={theme.icon.md}
                  color={theme.colors.primary}
                />
              </View>
              <View style={styles.textBlock}>
                <Text
                  style={[
                    styles.title,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.body,
                      fontFamily: theme.typography.fontFamily.bold,
                      fontWeight: theme.typography.fontWeight.bold,
                    },
                  ]}
                >
                  {action.title}
                </Text>
                <Text
                  style={[
                    styles.subtitle,
                    {
                      color: theme.colors.textMuted,
                      fontSize: theme.typography.caption,
                      lineHeight: theme.typography.lineHeight.caption,
                      fontFamily: theme.typography.fontFamily.regular,
                    },
                  ]}
                >
                  {action.subtitle}
                </Text>
              </View>
              <AppIcon
                name="chevron-right"
                size={theme.icon.sm}
                color={theme.colors.chevron}
              />
            </View>
          </WarmCard>
        ))}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: 6,
  },
  card: {
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBadge: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    lineHeight: 20,
  },
  subtitle: {
    marginTop: 2,
  },
});
