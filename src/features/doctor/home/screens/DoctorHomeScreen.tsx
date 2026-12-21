import React, { useContext, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  QueryClientContext,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import type { MedicalRecordSummary } from '../../../../contracts/medicalRecord.contract';
import type {
  DoctorTabsParamList,
  DoctorWorkspaceStackParamList,
} from '../../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../../core/session/sessionStore';
import {
  queryClient as sharedQueryClient,
  useNetworkStatus,
} from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../../core/ui/AppIcon';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { StateView } from '../../../../core/ui/StateView';
import {
  AvatarBadge,
  MetricTile,
  ProgressBar,
  SectionHeader,
  StatusBadge,
  WarmCard,
} from '../../../../core/ui/V3Primitives';
import {
  getNotifications,
  NOTIFICATION_QUERY_KEYS,
} from '../../../notifications/api/notificationRepository';
import { listDoctorPendingRecords } from '../../api/doctorPendingRepository';
import { DoctorQuickActionsSheet } from '../../components/DoctorQuickActionsSheet';

export interface DoctorHomeNavigationLike {
  navigate: (...args: any[]) => void;
  canGoBack?: () => boolean;
  goBack?: () => void;
  getParent?: () => any;
  getState?: () => { routeNames?: string[] };
}

export interface DoctorHomeScreenProps {
  navigation: DoctorHomeNavigationLike;
  route?: {
    params?: { initialDate?: string };
  };
}

const VIETNAMESE_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

function formatVietnameseDateHeader(dateInput?: string): string {
  const parsed = dateInput ? new Date(dateInput) : new Date();
  const target = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const weekday = VIETNAMESE_WEEKDAYS[target.getDay()];
  const dd = String(target.getDate()).padStart(2, '0');
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const yyyy = target.getFullYear();
  return `${weekday}, ${dd}/${mm}/${yyyy}`;
}

function formatRecordTime(isoString?: string | null): string {
  if (!isoString) {
    return 'Hôm nay';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Hôm nay';
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}

function deriveDoctorGreetingName(fullName?: string): {
  avatarName: string;
  greeting: string;
} {
  const trimmed = fullName?.trim() || 'Bác sĩ';
  const stripped =
    trimmed
      .normalize('NFC')
      .replace(/^(?:(?:bác sĩ|bs\.|bs(?=\s))\s*)+/i, '')
      .trim() || trimmed;
  return {
    avatarName: stripped,
    greeting: `Chào BS. ${stripped}`,
  };
}

function navigateToWorkspaceScreen<
  T extends keyof DoctorWorkspaceStackParamList,
>(
  navigation: DoctorHomeNavigationLike,
  screen: T,
  params?: DoctorWorkspaceStackParamList[T],
): void {
  const selfRoutes = navigation.getState?.()?.routeNames;
  if (!selfRoutes || selfRoutes.includes(screen)) {
    navigation.navigate(screen, params);
    return;
  }
  const parent = navigation.getParent?.();
  const parentRoutes = parent?.getState?.()?.routeNames;
  if (
    parent &&
    (!parentRoutes || parentRoutes.includes('DoctorWorkspaceTab'))
  ) {
    parent.navigate('DoctorWorkspaceTab', { screen, params });
    return;
  }
  navigation.navigate(screen, params);
}

function navigateToDoctorTab(
  navigation: DoctorHomeNavigationLike,
  tabName: keyof DoctorTabsParamList,
): void {
  const selfRoutes = navigation.getState?.()?.routeNames;
  if (selfRoutes?.includes(tabName)) {
    navigation.navigate(tabName);
    return;
  }
  const parent = navigation.getParent?.();
  const parentRoutes = parent?.getState?.()?.routeNames;
  if (parent && (!parentRoutes || parentRoutes.includes(tabName))) {
    parent.navigate(tabName);
    return;
  }
  navigation.navigate(tabName);
}

function hasAllergyWarning(record: MedicalRecordSummary): boolean {
  const text = `${record.instructions ?? ''} ${
    record.template_name ?? ''
  }`.toLowerCase();
  return (
    text.includes('nsaid') ||
    text.includes('dị ứng') ||
    text.includes('cảnh báo') ||
    text.includes('phản vệ')
  );
}

export function DoctorHomeScreen(
  props: DoctorHomeScreenProps,
): React.JSX.Element {
  const existingClient = useContext(QueryClientContext);

  if (!existingClient) {
    return (
      <QueryClientProvider client={sharedQueryClient}>
        <DoctorHomeContent {...props} />
      </QueryClientProvider>
    );
  }

  return <DoctorHomeContent {...props} />;
}

function DoctorHomeContent({
  navigation,
  route,
}: DoctorHomeScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const user = useSessionStore(state => state.user);
  const [quickSheetVisible, setQuickSheetVisible] = useState(false);

  const doctorInfo = useMemo(
    () => deriveDoctorGreetingName(user?.fullName),
    [user?.fullName],
  );

  const formattedDate = useMemo(
    () => formatVietnameseDateHeader(route?.params?.initialDate),
    [route?.params?.initialDate],
  );

  const recordsQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: ['doctor', 'home', 'records'],
    queryFn: () => listDoctorPendingRecords({ page: 1, limit: 50 }),
  });

  const notificationsQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: [...NOTIFICATION_QUERY_KEYS.list(1, 20), 'doctor-home-badge'],
    queryFn: () => getNotifications({ page: 1, limit: 20 }),
  });

  const unreadCount = useMemo(() => {
    const notifItems = notificationsQuery.data?.items ?? [];
    return notifItems.filter(item => !item.is_read).length;
  }, [notificationsQuery.data]);

  const stats = useMemo(() => {
    const items = recordsQuery.data?.items ?? [];
    const pendingItems = items.filter(item => item.status === 'pending');
    const inProgressItems = items.filter(item => item.status === 'in_progress');
    const completedItems = items.filter(item => item.status === 'completed');

    const pendingCount = pendingItems.length;
    const inProgressCount = inProgressItems.length;
    const completedCount = completedItems.length;
    const totalCount = pendingCount + inProgressCount + completedCount;
    const warningCount = items.filter(hasAllergyWarning).length;
    const completionPercent =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    const actionableItems = [...inProgressItems, ...pendingItems].slice(0, 3);

    return {
      pendingCount,
      inProgressCount,
      completedCount,
      totalCount,
      warningCount,
      completionPercent,
      actionableItems,
    };
  }, [recordsQuery.data]);

  const handleOpenCase = (record: MedicalRecordSummary): void => {
    const selfRoutes = navigation.getState?.()?.routeNames;
    if (
      selfRoutes &&
      !selfRoutes.includes('DoctorPreExamSummary') &&
      selfRoutes.includes('DoctorCaseDetail')
    ) {
      navigation.navigate('DoctorCaseDetail', {
        medicalRecordId: record.id,
        patientId: record.patient_id,
      });
      return;
    }

    navigateToWorkspaceScreen(navigation, 'DoctorPreExamSummary', {
      medicalRecordId: record.id,
      patientId: record.patient_id,
      assignedDoctorId: record.assigned_doctor_id ?? undefined,
    });
  };

  const heroSummary =
    stats.totalCount === 0
      ? 'Chưa có hồ sơ khám nào được ghi nhận hôm nay.'
      : `${stats.pendingCount} hồ sơ đang chờ, ${
          stats.inProgressCount
        } ca đang khám / tái khám${
          stats.warningCount > 0
            ? ` và ${stats.warningCount} cảnh báo cần chú ý.`
            : '.'
        }`;

  return (
    <ScreenContainer
      edges={['top', 'left', 'right']}
      isOffline={isOffline}
      testID="doctor-home-screen"
    >
      {/* Topbar */}
      <View
        style={[
          styles.topbar,
          { marginBottom: theme.spacing.md, gap: theme.spacing.smd },
        ]}
      >
        <AvatarBadge
          variant="doctor"
          name={doctorInfo.avatarName}
          size={48}
          testID="doctor-home-avatar"
        />
        <View style={styles.greetingBlock}>
          <Text
            testID="doctor-home-date"
            style={[
              styles.dateSubtitle,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            {formattedDate}
          </Text>
          <Text
            numberOfLines={1}
            testID="doctor-home-greeting"
            style={[
              styles.greetingTitle,
              {
                color: theme.colors.text,
                fontSize: theme.typography.title,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            {doctorInfo.greeting}
          </Text>
        </View>
        <Pressable
          testID="doctor-home-notifications-btn"
          accessibilityRole="button"
          accessibilityLabel={
            unreadCount > 0
              ? `Thông báo (${unreadCount} chưa đọc)`
              : 'Thông báo'
          }
          onPress={() =>
            navigateToDoctorTab(navigation, 'DoctorNotificationsTab')
          }
          style={({ pressed }) => [
            styles.iconButton,
            {
              borderColor: theme.colors.border,
              backgroundColor: pressed
                ? theme.colors.surfaceSubtle
                : theme.colors.surface,
              borderRadius: theme.radii.lg,
            },
          ]}
        >
          <AppIcon name="bell" size={theme.icon.md} color={theme.colors.text} />
          {unreadCount > 0 ? (
            <View
              testID="doctor-home-unread-badge"
              style={[
                styles.unreadBadge,
                {
                  backgroundColor: theme.colors.danger,
                  borderColor: theme.colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.unreadBadgeText,
                  { color: theme.colors.onDanger },
                ]}
              >
                {unreadCount > 9 ? '9+' : String(unreadCount)}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Hero Card (#home) */}
      <WarmCard variant="hero" testID="doctor-home-hero">
        <Text
          style={[
            styles.heroEyebrow,
            {
              color: theme.colors.onSecondary,
              fontFamily: theme.typography.fontFamily.bold,
              fontWeight: theme.typography.fontWeight.bold,
            },
          ]}
        >
          PHÒNG KHÁM MÀY ĐAY
        </Text>
        <Text
          testID="doctor-home-hero-count"
          style={[
            styles.heroTitle,
            {
              color: theme.colors.onSecondary,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
            },
          ]}
        >
          {`${stats.totalCount} hồ sơ hôm nay`}
        </Text>
        <Text
          style={[
            styles.heroBody,
            {
              color: theme.colors.onSecondary,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          {heroSummary}
        </Text>
      </WarmCard>

      {/* 3 Metric Tiles */}
      <View
        testID="doctor-home-metrics"
        style={[styles.metricsRow, { marginTop: theme.spacing.smd }]}
      >
        <Pressable
          testID="doctor-home-metric-pending"
          accessibilityRole="button"
          accessibilityLabel={`Đang chờ: ${stats.pendingCount}`}
          onPress={() =>
            navigateToWorkspaceScreen(navigation, 'DoctorPendingQueue', {
              initialStatus: 'pending',
            })
          }
          style={styles.metricTileFlex}
        >
          <MetricTile
            value={stats.pendingCount}
            label="Đang chờ"
            style={styles.metricTileCard}
          />
        </Pressable>
        <Pressable
          testID="doctor-home-metric-in-progress"
          accessibilityRole="button"
          accessibilityLabel={`Đang khám hoặc tái khám: ${stats.inProgressCount}`}
          onPress={() =>
            navigateToWorkspaceScreen(navigation, 'DoctorPendingQueue', {
              initialStatus: 'in_progress',
            })
          }
          style={styles.metricTileFlex}
        >
          <MetricTile
            value={stats.inProgressCount}
            label="Đang khám / Tái khám"
            style={styles.metricTileCard}
          />
        </Pressable>
        <Pressable
          testID="doctor-home-metric-completed"
          accessibilityRole="button"
          accessibilityLabel={`Hoàn tất: ${stats.completedCount}`}
          onPress={() =>
            navigateToWorkspaceScreen(navigation, 'DoctorPendingQueue', {
              initialStatus: 'completed',
            })
          }
          style={styles.metricTileFlex}
        >
          <MetricTile
            value={stats.completedCount}
            label="Hoàn tất"
            style={styles.metricTileCard}
          />
        </Pressable>
      </View>

      {/* Cần xử lý */}
      <SectionHeader
        title="Cần xử lý"
        actionLabel="Xem tất cả"
        onActionPress={() =>
          navigateToWorkspaceScreen(navigation, 'DoctorPatientsList')
        }
        testID="doctor-home-action-section"
        style={{ marginTop: theme.spacing.mlg, marginBottom: theme.spacing.sm }}
      />

      {recordsQuery.isLoading ? (
        <StateView
          status="loading"
          loadingMessage="Đang tải danh sách hồ sơ hôm nay..."
          testID="doctor-home-state"
        />
      ) : recordsQuery.isError ? (
        <StateView
          status="error"
          errorMessage={
            recordsQuery.error instanceof Error
              ? recordsQuery.error.message
              : 'Không thể tải danh sách hồ sơ.'
          }
          onRetry={() => {
            recordsQuery.refetch();
          }}
          testID="doctor-home-state"
        />
      ) : stats.actionableItems.length === 0 ? (
        <WarmCard testID="doctor-home-empty-suggestion">
          <Text
            style={[
              styles.cardTitle,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              },
            ]}
          >
            Chưa có hồ sơ cần xử lý
          </Text>
          <Text
            style={[
              styles.cardMeta,
              {
                color: theme.colors.textMuted,
                marginTop: theme.spacing.xs,
                marginBottom: theme.spacing.smd,
              },
            ]}
          >
            Mở danh sách bệnh nhân để tìm kiếm hoặc tiếp nhận hồ sơ mới.
          </Text>
          <LargeButton
            label="Mở danh sách bệnh nhân"
            variant="surface"
            size="compact"
            onPress={() =>
              navigateToWorkspaceScreen(navigation, 'DoctorPatientsList')
            }
            testID="doctor-home-empty-patients-btn"
          />
        </WarmCard>
      ) : (
        <View style={{ gap: theme.spacing.sm }}>
          {stats.actionableItems.map(record => {
            const patientName =
              record.patient_name ?? `Bệnh nhân ${record.patient_id}`;
            const warning = hasAllergyWarning(record);
            return (
              <WarmCard
                key={record.id}
                testID={`doctor-home-case-${record.id}`}
                accessibilityLabel={`Mở hồ sơ ${patientName}`}
                onPress={() => handleOpenCase(record)}
              >
                <View style={[styles.caseRow, { gap: theme.spacing.smd }]}>
                  <AvatarBadge variant="patient" name={patientName} size={48} />
                  <View style={styles.caseBody}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.cardTitle,
                        {
                          color: theme.colors.text,
                          fontFamily: theme.typography.fontFamily.extrabold,
                          fontWeight: theme.typography.fontWeight.extrabold,
                        },
                      ]}
                    >
                      {patientName}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.cardMeta,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      {`${formatRecordTime(record.created_at)} · ${
                        record.template_name ?? 'Hồ sơ mày đay'
                      }`}
                    </Text>
                  </View>
                  <StatusBadge
                    label={
                      warning
                        ? 'Cảnh báo'
                        : record.status === 'pending'
                        ? 'Đang chờ'
                        : 'Đang khám'
                    }
                    tone={
                      warning
                        ? 'red'
                        : record.status === 'pending'
                        ? 'wait'
                        : 'teal'
                    }
                  />
                  <AppIcon
                    name="chevron-right"
                    size={theme.icon.sm}
                    color={theme.colors.chevron}
                  />
                </View>
              </WarmCard>
            );
          })}
        </View>
      )}

      {/* Tiến độ hôm nay */}
      <SectionHeader
        title="Tiến độ hôm nay"
        style={{ marginTop: theme.spacing.mlg, marginBottom: theme.spacing.sm }}
      />
      <WarmCard testID="doctor-home-progress-card">
        <View style={styles.progressHeaderRow}>
          <View style={styles.progressTextBlock}>
            <Text
              style={[
                styles.cardTitle,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Bệnh án hoàn tất
            </Text>
            <Text
              testID="doctor-home-progress-count"
              style={[styles.cardMeta, { color: theme.colors.textMuted }]}
            >
              {`${stats.completedCount} / ${stats.totalCount} hồ sơ`}
            </Text>
          </View>
          <Text
            testID="doctor-home-progress-percent"
            style={[
              styles.progressPercent,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            {`${stats.completionPercent}%`}
          </Text>
        </View>
        <ProgressBar
          progress={stats.completionPercent}
          accessibilityLabel={`Tiến độ hoàn tất ${stats.completionPercent}%`}
          testID="doctor-home-progress-bar"
          style={styles.progressBarSpacing}
        />
      </WarmCard>

      {/* Shortcut to Quick Actions Sheet */}
      <LargeButton
        label="Tác vụ nhanh"
        variant="surface"
        size="compact"
        onPress={() => setQuickSheetVisible(true)}
        testID="doctor-home-quick-actions-btn"
        style={{ marginTop: theme.spacing.md }}
      />

      <DoctorQuickActionsSheet
        visible={quickSheetVisible}
        onClose={() => setQuickSheetVisible(false)}
        onOpenPatients={() =>
          navigateToWorkspaceScreen(navigation, 'DoctorPatientsList')
        }
        onOpenPendingQueue={() =>
          navigateToWorkspaceScreen(navigation, 'DoctorPendingQueue')
        }
        onOpenSchedule={() =>
          navigateToWorkspaceScreen(navigation, 'DoctorSchedule')
        }
        onOpenNotifications={() =>
          navigateToDoctorTab(navigation, 'DoctorNotificationsTab')
        }
        onOpenProfile={() =>
          navigateToDoctorTab(navigation, 'DoctorProfileTab')
        }
        onOpenHisSyncError={() =>
          navigateToWorkspaceScreen(navigation, 'DoctorSchedule', {
            showHisError: true,
          })
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  greetingBlock: {
    flex: 1,
    minWidth: 0,
  },
  dateSubtitle: {
    lineHeight: 17,
  },
  greetingTitle: {
    lineHeight: 26,
    marginTop: 2,
  },
  iconButton: {
    width: 52,
    height: 52,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  unreadBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  heroEyebrow: {
    fontSize: 11,
    letterSpacing: 1.3,
    opacity: 0.72,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 25,
    lineHeight: 29,
    marginTop: 8,
    marginBottom: 6,
  },
  heroBody: {
    fontSize: 14,
    lineHeight: 21,
    opacity: 0.86,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 9,
  },
  metricTileFlex: {
    flex: 1,
  },
  metricTileCard: {
    flex: 1,
  },
  caseRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  caseBody: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  cardMeta: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  progressTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  progressPercent: {
    fontSize: 18,
    lineHeight: 22,
  },
  progressBarSpacing: {
    marginTop: 10,
  },
});
