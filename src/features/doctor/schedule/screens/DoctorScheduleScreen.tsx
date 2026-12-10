import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  QueryClientContext,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import type {
  DoctorScheduleItem,
  ExamRecord,
  HisSourceSummary,
} from '../../../../contracts/doctorClinicalV3.contract';
import type { MedicalRecordStatus } from '../../../../contracts/medicalRecord.contract';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import {
  queryClient as sharedQueryClient,
  useNetworkStatus,
} from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { AlertBox } from '../../../../core/ui/AlertBox';
import { AppIcon } from '../../../../core/ui/AppIcon';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { StateView } from '../../../../core/ui/StateView';
import {
  FilterChip,
  StatusBadge,
  type StatusBadgeTone,
} from '../../../../core/ui/V3Primitives';
import { doctorScheduleAdapter } from '../../../doctor-clinical/adapters/clinicalDraftStore';
import { hisSourceAdapter } from '../../../doctor-clinical/adapters/hisSourceAdapter';
import { getExamsByRecord } from '../../../doctor-clinical/api/examRepository';
import { listDoctorPendingRecords } from '../../api/doctorPendingRepository';

export type ScheduleFilterKey = 'today' | 'week' | 'follow_up' | 'all';

export const SCHEDULE_HIS_SYNC_KEY = 'doctor-schedule-his';

export interface DoctorScheduleNavigationLike {
  navigate: (...args: any[]) => void;
  canGoBack?: () => boolean;
  goBack?: () => void;
  getParent?: () => any;
  getState?: () => { routeNames?: string[] };
}

export interface DoctorScheduleScreenProps {
  navigation: DoctorScheduleNavigationLike;
  route?: {
    params?: {
      initialDate?: string;
      filter?: 'today' | 'week' | 'follow_up';
      showHisError?: boolean;
    };
  };
}

const FILTER_OPTIONS: Array<{ value: ScheduleFilterKey; label: string }> = [
  { value: 'today', label: 'Hôm nay' },
  { value: 'week', label: 'Tuần này' },
  { value: 'follow_up', label: 'Tái khám' },
  { value: 'all', label: 'Tất cả' },
];

const STATUS_BADGE_MAP: Record<
  string,
  { label: string; tone: StatusBadgeTone }
> = {
  pending: { label: 'Đang chờ', tone: 'wait' },
  in_progress: { label: 'Đang khám', tone: 'teal' },
  completed: { label: 'Hoàn tất', tone: 'ok' },
  draft: { label: 'Nháp', tone: 'neutral' },
};

function formatDisplayDate(dateStr?: string): string {
  const iso = dateStr ?? new Date().toISOString().slice(0, 10);
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) {
    return iso;
  }
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatSyncTime(isoString?: string | null): string {
  if (!isoString) {
    return 'vừa xong';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'vừa xong';
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function navigateHome(navigation: DoctorScheduleNavigationLike): void {
  const selfRoutes = navigation.getState?.()?.routeNames;
  if (!selfRoutes || selfRoutes.includes('DoctorHome')) {
    navigation.navigate('DoctorHome');
    return;
  }
  const parent = navigation.getParent?.();
  const parentRoutes = parent?.getState?.()?.routeNames;
  if (
    parent &&
    (!parentRoutes || parentRoutes.includes('DoctorWorkspaceTab'))
  ) {
    parent.navigate('DoctorWorkspaceTab', { screen: 'DoctorHome' });
    return;
  }
  navigation.navigate('DoctorHome');
}

function navigateToCase(
  navigation: DoctorScheduleNavigationLike,
  item: DoctorScheduleItem,
): void {
  const selfRoutes = navigation.getState?.()?.routeNames;
  const targetScreen: keyof DoctorWorkspaceStackParamList =
    selfRoutes &&
    !selfRoutes.includes('DoctorPreExamSummary') &&
    selfRoutes.includes('DoctorCaseDetail')
      ? 'DoctorCaseDetail'
      : 'DoctorPreExamSummary';

  const params =
    targetScreen === 'DoctorPreExamSummary'
      ? {
          medicalRecordId: item.medicalRecordId,
          patientId: item.patientId,
          examId: item.examId ?? undefined,
        }
      : {
          medicalRecordId: item.medicalRecordId,
          patientId: item.patientId,
        };

  if (!selfRoutes || selfRoutes.includes(targetScreen)) {
    navigation.navigate(targetScreen, params);
    return;
  }

  const parent = navigation.getParent?.();
  const parentRoutes = parent?.getState?.()?.routeNames;
  if (
    parent &&
    (!parentRoutes || parentRoutes.includes('DoctorWorkspaceTab'))
  ) {
    parent.navigate('DoctorWorkspaceTab', { screen: targetScreen, params });
    return;
  }

  navigation.navigate(targetScreen, params);
}

export function DoctorScheduleScreen(
  props: DoctorScheduleScreenProps,
): React.JSX.Element {
  const existingClient = useContext(QueryClientContext);

  if (!existingClient) {
    return (
      <QueryClientProvider client={sharedQueryClient}>
        <DoctorScheduleContent {...props} />
      </QueryClientProvider>
    );
  }

  return <DoctorScheduleContent {...props} />;
}

function DoctorScheduleContent({
  navigation,
  route,
}: DoctorScheduleScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();

  const [filter, setFilter] = useState<ScheduleFilterKey>(
    route?.params?.filter ?? 'today',
  );
  const [storedHisState, setStoredHisState] = useState<HisSourceSummary | null>(
    () => hisSourceAdapter.getStoredSyncState(SCHEDULE_HIS_SYNC_KEY),
  );
  const [manualHisErrorView, setManualHisErrorView] = useState(
    Boolean(route?.params?.showHisError),
  );

  useEffect(() => {
    if (route?.params?.showHisError) {
      setManualHisErrorView(true);
    }
  }, [route?.params?.showHisError]);

  const referenceDate =
    route?.params?.initialDate ?? new Date().toISOString().slice(0, 10);

  const scheduleQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: ['doctor', 'schedule', referenceDate],
    queryFn: async () => {
      const page = await listDoctorPendingRecords({ page: 1, limit: 50 });
      const activeRecords = page.items.filter(
        record => record.status !== 'cancelled',
      );
      const examResults = await Promise.allSettled(
        activeRecords.map(async record => ({
          recordId: record.id,
          exams: await getExamsByRecord(record.id),
        })),
      );
      const examsByRecordId: Record<string, ExamRecord[]> = {};
      for (const result of examResults) {
        if (result.status === 'fulfilled') {
          examsByRecordId[result.value.recordId] = result.value.exams;
        }
      }
      return {
        records: page.items,
        examsByRecordId,
      };
    },
  });

  const scheduleItems = useMemo(() => {
    if (!scheduleQuery.data) {
      return [];
    }
    return doctorScheduleAdapter.buildDoctorSchedule({
      records: scheduleQuery.data.records,
      examsByRecordId: scheduleQuery.data.examsByRecordId,
      filter,
      referenceDate,
    });
  }, [scheduleQuery.data, filter, referenceDate]);

  const hasHisSyncError =
    manualHisErrorView ||
    storedHisState?.status === 'sync_error' ||
    scheduleQuery.isError;

  const handleTriggerHisErrorView = (): void => {
    const saved = hisSourceAdapter.markSyncError(
      SCHEDULE_HIS_SYNC_KEY,
      'Kết nối máy chủ HIS tạm thời gián đoạn.',
    );
    setStoredHisState(saved);
    setManualHisErrorView(true);
  };

  const handleRetryHisSync = (): void => {
    hisSourceAdapter.clearSyncState(SCHEDULE_HIS_SYNC_KEY);
    setStoredHisState(null);
    setManualHisErrorView(false);
    scheduleQuery.refetch();
  };

  if (hasHisSyncError) {
    const syncTime = formatSyncTime(storedHisState?.lastSyncedAt);
    const errorMessage =
      storedHisState?.errorMessage ??
      (scheduleQuery.error instanceof Error
        ? scheduleQuery.error.message
        : `Bản nháp cục bộ được lưu lúc ${syncTime}.`);

    return (
      <ScreenContainer
        edges={['top', 'left', 'right']}
        isOffline={isOffline}
        testID="doctor-schedule-screen"
      >
        <View style={[styles.topbar, { marginBottom: theme.spacing.md }]}>
          {navigation.canGoBack?.() ? (
            <Pressable
              testID="doctor-schedule-back-btn"
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              onPress={() => navigation.goBack?.()}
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
              <AppIcon
                name="chevron-left"
                size={theme.icon.md}
                color={theme.colors.text}
              />
            </Pressable>
          ) : null}
          <View style={styles.headerText}>
            <Text
              style={[
                styles.screenTitle,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.title,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Đồng bộ dữ liệu
            </Text>
          </View>
        </View>

        <View
          testID="doctor-schedule-his-error"
          style={[styles.errorContainer, { paddingVertical: theme.spacing.xl }]}
        >
          <View
            style={[
              styles.errorBubble,
              {
                backgroundColor: theme.colors.warningSurface,
                borderRadius: theme.radii.hero,
              },
            ]}
          >
            <AppIcon
              name="alert-circle"
              size={30}
              color={theme.colors.warning}
            />
          </View>
          <Text
            style={[
              styles.errorHeading,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            Không thể tải dữ liệu HIS
          </Text>
          <Text
            style={[
              styles.errorDescription,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
              },
            ]}
          >
            Dữ liệu bác sĩ nhập vẫn được lưu cục bộ và sẽ đồng bộ khi kết nối
            trở lại.
          </Text>

          <AlertBox
            tone="warn"
            title="Chưa đồng bộ HIS"
            message={`Bản nháp cục bộ được lưu lúc ${syncTime}. ${errorMessage}`}
            testID="doctor-schedule-his-alert"
            style={styles.hisAlert}
          />

          <View style={[styles.errorActions, { gap: theme.spacing.sm }]}>
            <LargeButton
              label="Thử lại"
              onPress={handleRetryHisSync}
              testID="doctor-schedule-retry-btn"
            />
            <LargeButton
              label="Về trang chủ"
              variant="surface"
              onPress={() => navigateHome(navigation)}
              testID="doctor-schedule-go-home-btn"
            />
          </View>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      edges={['top', 'left', 'right']}
      isOffline={isOffline}
      testID="doctor-schedule-screen"
    >
      {/* Topbar (#schedule) */}
      <View
        style={[
          styles.topbar,
          { marginBottom: theme.spacing.md, gap: theme.spacing.smd },
        ]}
      >
        {navigation.canGoBack?.() ? (
          <Pressable
            testID="doctor-schedule-back-btn"
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={() => navigation.goBack?.()}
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
            <AppIcon
              name="chevron-left"
              size={theme.icon.md}
              color={theme.colors.text}
            />
          </Pressable>
        ) : null}
        <View style={styles.headerText}>
          <Text
            style={[
              styles.screenTitle,
              {
                color: theme.colors.text,
                fontSize: theme.typography.title,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            Lịch khám
          </Text>
          <Text
            testID="doctor-schedule-date-subtitle"
            style={[
              styles.dateSubtitle,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            {formatDisplayDate(referenceDate)}
          </Text>
        </View>
        <Pressable
          testID="doctor-schedule-his-check-btn"
          accessibilityRole="button"
          accessibilityLabel="Kiểm tra trạng thái đồng bộ HIS"
          onPress={handleTriggerHisErrorView}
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
          <AppIcon
            name="layers"
            size={theme.icon.md}
            color={theme.colors.text}
          />
        </Pressable>
      </View>

      {/* Filter Chips */}
      <View
        testID="doctor-schedule-filters"
        style={[
          styles.filtersRow,
          { marginBottom: theme.spacing.md, gap: theme.spacing.xs },
        ]}
      >
        {FILTER_OPTIONS.map(option => (
          <FilterChip
            key={option.value}
            label={option.label}
            selected={filter === option.value}
            onPress={() => setFilter(option.value)}
            testID={`doctor-schedule-filter-${option.value}`}
          />
        ))}
      </View>

      {/* Timeline Content */}
      {scheduleQuery.isLoading ? (
        <StateView
          status="loading"
          loadingMessage="Đang tải lịch khám..."
          testID="doctor-schedule-state"
        />
      ) : scheduleItems.length === 0 ? (
        <View testID="doctor-schedule-empty-wrap">
          <StateView
            status="empty"
            emptyTitle="Chưa có lịch khám trong mục này"
            emptyDescription="Thử chuyển sang bộ lọc Tái khám hoặc Tất cả để xem các lịch hẹn hiện có."
            testID="doctor-schedule-state"
          />
          {filter !== 'all' ? (
            <LargeButton
              label="Xem tất cả lịch khám"
              variant="surface"
              size="compact"
              onPress={() => setFilter('all')}
              testID="doctor-schedule-show-all-btn"
              style={{ marginTop: theme.spacing.xs }}
            />
          ) : null}
        </View>
      ) : (
        <View testID="doctor-schedule-timeline">
          {scheduleItems.map(item => {
            const statusMeta = STATUS_BADGE_MAP[
              item.status as MedicalRecordStatus
            ] ?? {
              label: item.status,
              tone: 'neutral' as StatusBadgeTone,
            };
            const visitLabel =
              item.visitType === 'follow_up'
                ? `Tái khám #${item.visitNumber ?? 1}`
                : 'Khám lần đầu';
            const detailLine = item.diagnosisSummary
              ? `${visitLabel} · ${item.diagnosisSummary}`
              : visitLabel;
            const dateTimeLabel = item.scheduledTime
              ? `${formatDisplayDate(item.scheduledDate)} · ${
                  item.scheduledTime
                }`
              : formatDisplayDate(item.scheduledDate);

            return (
              <Pressable
                key={item.id}
                testID={`doctor-schedule-item-${item.medicalRecordId}`}
                accessibilityRole="button"
                accessibilityLabel={`Mở lịch khám ${item.patientName}`}
                onPress={() => navigateToCase(navigation, item)}
                style={({ pressed }) => [
                  styles.visitRow,
                  {
                    borderLeftColor: theme.colors.primary,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.visitDot,
                    { backgroundColor: theme.colors.primary },
                  ]}
                />
                <View style={styles.visitContent}>
                  <View style={styles.visitHeader}>
                    <Text
                      style={[
                        styles.visitDate,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      {dateTimeLabel}
                    </Text>
                    <StatusBadge
                      label={statusMeta.label}
                      tone={statusMeta.tone}
                    />
                  </View>
                  <Text
                    style={[
                      styles.visitTitle,
                      {
                        color: theme.colors.text,
                        fontFamily: theme.typography.fontFamily.extrabold,
                        fontWeight: theme.typography.fontWeight.extrabold,
                      },
                    ]}
                  >
                    {item.patientName}
                  </Text>
                  <Text
                    style={[
                      styles.visitMeta,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    {detailLine}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 52,
    height: 52,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  screenTitle: {
    lineHeight: 26,
  },
  dateSubtitle: {
    marginTop: 2,
    lineHeight: 18,
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  visitRow: {
    borderLeftWidth: 2,
    paddingLeft: 15,
    paddingBottom: 18,
    marginLeft: 7,
    position: 'relative',
  },
  visitDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    left: -6,
    top: 4,
  },
  visitContent: {
    minHeight: 48,
  },
  visitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  visitDate: {
    fontSize: 12,
    lineHeight: 16,
  },
  visitTitle: {
    fontSize: 15,
    lineHeight: 20,
    marginTop: 4,
  },
  visitMeta: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  errorContainer: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  errorBubble: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  errorHeading: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
    marginBottom: 8,
  },
  errorDescription: {
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: 16,
  },
  hisAlert: {
    width: '100%',
    marginBottom: 16,
  },
  errorActions: {
    width: '100%',
  },
});
