import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  QueryClientContext,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  MedicalRecordStatus,
  MedicalRecordSummary,
} from '../../../../contracts/medicalRecord.contract';
import type { SlideGender } from '../../../../contracts/profile.contract';
import { ApiError } from '../../../../core/api/apiClient';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import {
  queryClient as sharedQueryClient,
  useNetworkStatus,
} from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AvatarBadge,
  ErrorBanner,
  FilterChip,
  formatDisplayDate,
  formatLocalYmd,
  LargeButton,
  OfflineBanner,
  ScreenContainer,
  StateView,
  StatusBadge,
  WarmCard,
  type StatusBadgeTone,
} from '../../../../core/ui';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../../../doctor-clinical/api/examRepository';
import { DOCTOR_CASE_QUERY_KEYS } from '../../api/doctorCaseDetailRepository';
import { getDoctorPatientDetail } from '../../api/doctorPatientRepository';
import {
  claimDoctorMedicalRecord,
  getDoctorMedicalRecordSummary,
  listDoctorPendingRecords,
} from '../../api/doctorPendingRepository';

export type DoctorPatientRecordsScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPatientRecords'
>;

type StatusFilterOption = MedicalRecordStatus | 'all';

const PAGE_LIMIT = 10;
const ACTIVE_CHECK_LIMIT = 50;

export const DOCTOR_PATIENT_RECORDS_QUERY_KEYS = {
  all: ['doctor', 'patient-records'] as const,
  patientDetail: (patientId: string) =>
    ['doctor', 'patient-records', 'patient-detail', patientId] as const,
  activeCheck: (patientId: string) =>
    ['doctor', 'patient-records', 'active-check', patientId] as const,
  list: (patientId: string, status: StatusFilterOption, page: number) =>
    ['doctor', 'patient-records', 'list', patientId, status, page] as const,
};

function isBhytExpired(rawDate?: string | null): boolean {
  if (!rawDate) {
    return false;
  }
  const trimmed = rawDate.trim();
  const ymdMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (ymdMatch) {
    return ymdMatch[1] < formatLocalYmd(new Date());
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return formatLocalYmd(parsed) < formatLocalYmd(new Date());
}

const STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: StatusFilterOption;
  label: string;
}> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ tiếp nhận' },
  { value: 'in_progress', label: 'Đang khám' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Đã hủy' },
];

const STATUS_BADGES: Record<
  MedicalRecordStatus,
  { label: string; tone: StatusBadgeTone }
> = {
  draft: { label: 'Nháp', tone: 'neutral' },
  pending: { label: 'Chờ tiếp nhận', tone: 'wait' },
  in_progress: { label: 'Đang khám', tone: 'teal' },
  completed: { label: 'Hoàn tất', tone: 'ok' },
  cancelled: { label: 'Đã hủy', tone: 'red' },
};

const GENDER_LABELS: Record<SlideGender, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
};

const ACTIVE_RECORD_STATUSES = new Set<MedicalRecordStatus>([
  'draft',
  'pending',
  'in_progress',
]);

function formatFriendlyDateTime(isoString?: string | null): string {
  if (!isoString) {
    return 'Chưa cập nhật';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

interface ActionFeedbackError {
  title: string;
  message: string;
  canRefresh?: boolean;
}

function formatActionError(error: unknown): ActionFeedbackError {
  if (error instanceof ApiError) {
    if (error.code === '1010' || error.code === '1005') {
      return {
        title: `Không thể tiếp nhận ca (Mã ${error.code})`,
        message:
          'Hồ sơ này đã được bác sĩ khác tiếp nhận hoặc không còn ở trạng thái chờ. Vui lòng tải lại danh sách.',
        canRefresh: true,
      };
    }
    return {
      title: `Không thể thực hiện (${error.code})`,
      message: error.message,
    };
  }
  return {
    title: 'Đã xảy ra lỗi',
    message:
      error instanceof Error
        ? error.message
        : 'Không thể xử lý yêu cầu. Vui lòng thử lại.',
  };
}

export function DoctorPatientRecordsScreen(
  props: DoctorPatientRecordsScreenProps,
): React.JSX.Element {
  const existingClient = useContext(QueryClientContext);

  if (!existingClient) {
    return (
      <QueryClientProvider client={sharedQueryClient}>
        <DoctorPatientRecordsContent {...props} />
      </QueryClientProvider>
    );
  }

  return <DoctorPatientRecordsContent {...props} />;
}

function DoctorPatientRecordsContent({
  navigation,
  route,
}: DoctorPatientRecordsScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const { patientId, patientName, phone, gender, yearOfBirth, noticeMessage } =
    route.params;

  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('all');
  const [page, setPage] = useState<number>(1);
  const [expandedSummaryIds, setExpandedSummaryIds] = useState<
    Record<string, boolean>
  >({});
  const [summaryCache, setSummaryCache] = useState<
    Record<string, MedicalRecordSummary>
  >({});
  const [loadingSummaryId, setLoadingSummaryId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const claimingRef = useRef<boolean>(false);
  const [activeNotice, setActiveNotice] = useState<string | null>(
    noticeMessage ?? null,
  );
  const [actionError, setActionError] = useState<ActionFeedbackError | null>(
    null,
  );

  useEffect(() => {
    setActiveNotice(noticeMessage ?? null);
  }, [noticeMessage]);

  useEffect(() => {
    setStatusFilter('all');
    setPage(1);
    setExpandedSummaryIds({});
    setSummaryCache({});
    setActionError(null);
  }, [patientId]);

  const patientDetailQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: DOCTOR_PATIENT_RECORDS_QUERY_KEYS.patientDetail(patientId),
    queryFn: async () => {
      try {
        return await getDoctorPatientDetail(patientId);
      } catch (err) {
        if (
          err instanceof ApiError &&
          (err.code === '1004' || err.code === '9994' || err.status === 404)
        ) {
          return null;
        }
        throw err;
      }
    },
  });

  const patientDetail = patientDetailQuery.data;
  const bhytNumber = patientDetail?.healthInsuranceNumber ?? null;
  const bhytValidUntil = patientDetail?.healthInsuranceValidUntil ?? null;
  const bhytExpired = isBhytExpired(bhytValidUntil);
  const bhytDateLabel = bhytValidUntil
    ? formatDisplayDate(bhytValidUntil)
    : null;

  // Independent query for active-record check regardless of selected statusFilter
  const activeCheckQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: DOCTOR_PATIENT_RECORDS_QUERY_KEYS.activeCheck(patientId),
    queryFn: () =>
      listDoctorPendingRecords({
        patient_id: patientId,
        page: 1,
        limit: ACTIVE_CHECK_LIMIT,
      }),
  });

  const activeItems = useMemo(
    () =>
      (activeCheckQuery.data?.items ?? []).filter(
        item => String(item.patient_id) === String(patientId),
      ),
    [activeCheckQuery.data?.items, patientId],
  );

  const hasActiveRecord = useMemo(
    () => activeItems.some(item => ACTIVE_RECORD_STATUSES.has(item.status)),
    [activeItems],
  );

  const recordsQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: DOCTOR_PATIENT_RECORDS_QUERY_KEYS.list(
      patientId,
      statusFilter,
      page,
    ),
    queryFn: () =>
      listDoctorPendingRecords({
        patient_id: patientId,
        status: statusFilter === 'all' ? undefined : statusFilter,
        page,
        limit: PAGE_LIMIT,
      }),
  });

  const items = useMemo(
    () =>
      (recordsQuery.data?.items ?? []).filter(
        item => String(item.patient_id) === String(patientId),
      ),
    [recordsQuery.data?.items, patientId],
  );

  const currentPage = recordsQuery.data?.page ?? page;
  const totalPages = recordsQuery.data?.total_pages ?? 1;

  const claimMutation = useMutation({
    mutationFn: (medicalRecordId: string) =>
      claimDoctorMedicalRecord(medicalRecordId),
  });

  const handleSelectFilter = (nextStatus: StatusFilterOption): void => {
    setActionError(null);
    setActiveNotice(null);
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handleCreateRecord = (): void => {
    if (isOffline || hasActiveRecord || activeCheckQuery.isLoading) {
      return;
    }
    setActiveNotice(null);
    navigation.navigate('DoctorCreateMedicalRecord', {
      patientId,
      patientName,
    });
  };

  const handleToggleSummary = async (
    medicalRecordId: string,
  ): Promise<void> => {
    setActionError(null);
    if (expandedSummaryIds[medicalRecordId]) {
      setExpandedSummaryIds(prev => ({
        ...prev,
        [medicalRecordId]: false,
      }));
      return;
    }

    if (summaryCache[medicalRecordId]) {
      setExpandedSummaryIds(prev => ({
        ...prev,
        [medicalRecordId]: true,
      }));
      return;
    }

    setLoadingSummaryId(medicalRecordId);
    try {
      const summary = await getDoctorMedicalRecordSummary(medicalRecordId);
      setSummaryCache(prev => ({
        ...prev,
        [medicalRecordId]: summary,
      }));
      setExpandedSummaryIds(prev => ({
        ...prev,
        [medicalRecordId]: true,
      }));
    } catch (error) {
      setActionError(formatActionError(error));
    } finally {
      setLoadingSummaryId(null);
    }
  };

  const handleClaimRecord = async (
    item: MedicalRecordSummary,
  ): Promise<void> => {
    if (claimingRef.current) {
      return;
    }
    if (isOffline) {
      setActionError({
        title: 'Đang ngoại tuyến',
        message:
          'Không thể tiếp nhận ca khám khi mất kết nối mạng (chế độ chỉ đọc).',
      });
      return;
    }

    claimingRef.current = true;
    setActionError(null);
    setActiveNotice(null);
    setClaimingId(item.id);
    try {
      const claimed = await claimMutation.mutateAsync(item.id);
      await Promise.allSettled([
        queryClient.invalidateQueries({
          queryKey: DOCTOR_PATIENT_RECORDS_QUERY_KEYS.all,
        }),
        queryClient.invalidateQueries({
          queryKey: ['doctor', 'pending-queue'],
        }),
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CASE_QUERY_KEYS.all,
        }),
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(claimed.id),
        }),
        queryClient.invalidateQueries({
          queryKey: ['doctor', 'schedule'],
        }),
      ]);
      navigation.navigate('DoctorPreExamSummary', {
        medicalRecordId: claimed.id,
        patientId: claimed.patient_id,
        assignedDoctorId: claimed.assigned_doctor_id ?? undefined,
      });
    } catch (error) {
      setActionError(formatActionError(error));
    } finally {
      claimingRef.current = false;
      setClaimingId(null);
    }
  };

  const handleOpenCaseDetail = (item: MedicalRecordSummary): void => {
    navigation.navigate('DoctorPreExamSummary', {
      medicalRecordId: item.id,
      patientId: item.patient_id,
      assignedDoctorId: item.assigned_doctor_id ?? undefined,
    });
  };

  const metaParts: string[] = [`ID: ${patientId.toUpperCase()}`];
  if (gender) {
    metaParts.push(GENDER_LABELS[gender]);
  }
  if (typeof yearOfBirth === 'number' && yearOfBirth > 0) {
    metaParts.push(`Năm sinh: ${yearOfBirth}`);
  }

  const disabledReasonMessage = isOffline
    ? 'Đang ngoại tuyến — không thể tạo bệnh án mới khi mất kết nối mạng.'
    : hasActiveRecord
    ? 'Bệnh nhân đang có hồ sơ chưa hoàn tất (nháp / chờ tiếp nhận / đang khám). Vui lòng xử lý hồ sơ hiện tại trước khi tạo mới để tránh lỗi 1010.'
    : null;

  const isCreateDisabled =
    isOffline || hasActiveRecord || activeCheckQuery.isLoading;

  const listHeader = (
    <View>
      <OfflineBanner
        testID="doctor-patient-records-offline-banner"
        isOffline={isOffline}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {activeNotice ? (
        <AlertBox
          tone="warn"
          message={activeNotice}
          testID="doctor-patient-records-notice-banner"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <WarmCard
        testID="doctor-patient-records-header-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <View style={[styles.patientRow, { gap: theme.spacing.smd }]}>
          <AvatarBadge variant="patient" name={patientName} size={48} />
          <View style={styles.patientInfo}>
            <Text
              numberOfLines={2}
              style={[
                styles.patientName,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.title,
                  lineHeight: theme.typography.lineHeight.title,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              {patientName}
            </Text>
            <Text
              style={[
                styles.metaText,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  marginTop: theme.spacing.xs,
                },
              ]}
            >
              {metaParts.join(' · ')}
            </Text>
            {phone ? (
              <Text
                style={[
                  styles.metaText,
                  styles.tightTop,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                {`SĐT: ${phone}`}
              </Text>
            ) : null}
          </View>
        </View>

        <View
          testID="doctor-patient-records-bhyt-card"
          style={[
            styles.bhytBox,
            {
              marginTop: theme.spacing.smd,
              borderRadius: theme.radii.sm,
              borderColor: bhytExpired
                ? theme.colors.warningBorder
                : theme.colors.border,
              backgroundColor: bhytExpired
                ? theme.colors.warningSurface
                : theme.colors.surfaceSubtle,
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: theme.spacing.xs,
            },
          ]}
        >
          <View style={styles.bhytHeaderRow}>
            <Text
              style={[
                styles.bhytLabel,
                {
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.caption,
                  fontWeight: theme.typography.fontWeight.bold,
                },
              ]}
            >
              Số thẻ BHYT
            </Text>
            {bhytNumber ? (
              bhytExpired ? (
                <StatusBadge
                  testID="doctor-patient-records-bhyt-status"
                  label="Hết hạn"
                  tone="red"
                />
              ) : (
                <StatusBadge
                  testID="doctor-patient-records-bhyt-status"
                  label="Còn hạn"
                  tone="ok"
                />
              )
            ) : (
              <StatusBadge
                testID="doctor-patient-records-bhyt-status"
                label="Chưa có BHYT"
                tone="neutral"
              />
            )}
          </View>
          <Text
            testID="doctor-patient-records-bhyt-number"
            style={[
              styles.metaText,
              styles.tightTop,
              {
                color: theme.colors.text,
                fontSize: theme.typography.caption,
                fontWeight: theme.typography.fontWeight.semibold,
              },
            ]}
          >
            {bhytNumber ?? 'Chưa cập nhật BHYT'}
          </Text>
          {bhytNumber && bhytDateLabel ? (
            <Text
              testID="doctor-patient-records-bhyt-valid-until"
              style={[
                styles.metaText,
                styles.tightTop,
                {
                  color: bhytExpired
                    ? theme.colors.warningText
                    : theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                },
              ]}
            >
              {`Hạn BHYT: ${bhytDateLabel}${bhytExpired ? ' (Hết hạn)' : ''}`}
            </Text>
          ) : null}
        </View>

        <LargeButton
          label="+ Tạo bệnh án mới"
          size="compact"
          disabled={isCreateDisabled}
          onPress={handleCreateRecord}
          testID="doctor-patient-create-record-btn"
          style={{ marginTop: theme.spacing.smd }}
        />
      </WarmCard>

      {disabledReasonMessage ? (
        <AlertBox
          tone={isOffline ? 'info' : 'warn'}
          message={disabledReasonMessage}
          testID="doctor-patient-create-disabled-note"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: theme.spacing.sm }}
        contentContainerStyle={[
          styles.chipScrollContent,
          { gap: theme.spacing.xs, paddingVertical: theme.spacing.xs },
        ]}
      >
        {STATUS_FILTER_OPTIONS.map(option => (
          <FilterChip
            key={option.value}
            label={option.label}
            selected={statusFilter === option.value}
            onPress={() => handleSelectFilter(option.value)}
            testID={`doctor-patient-records-filter-${option.value}`}
          />
        ))}
      </ScrollView>

      {activeCheckQuery.isError && !isOffline ? (
        <ErrorBanner
          title="Không thể kiểm tra hồ sơ đang hoạt động"
          message={
            activeCheckQuery.error instanceof Error
              ? activeCheckQuery.error.message
              : 'Vui lòng thử lại để xác nhận trạng thái tạo hồ sơ.'
          }
          onRetry={() => {
            activeCheckQuery.refetch();
          }}
          retryLabel="Thử lại"
          testID="doctor-patient-active-check-error-banner"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          title={actionError.title}
          message={actionError.message}
          onRetry={
            actionError.canRefresh
              ? () => {
                  setActionError(null);
                  recordsQuery.refetch();
                  activeCheckQuery.refetch();
                }
              : undefined
          }
          retryLabel="Tải lại danh sách"
          testID="doctor-patient-records-error-banner"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}
    </View>
  );

  const listEmpty = recordsQuery.isLoading ? (
    <StateView
      status="loading"
      loadingMessage="Đang tải lịch sử hồ sơ..."
      testID="doctor-patient-records-state"
    />
  ) : recordsQuery.isError ? (
    <StateView
      status="error"
      errorMessage={
        recordsQuery.error instanceof Error
          ? recordsQuery.error.message
          : 'Không thể tải lịch sử hồ sơ bệnh nhân.'
      }
      onRetry={() => {
        recordsQuery.refetch();
        activeCheckQuery.refetch();
      }}
      testID="doctor-patient-records-state"
    />
  ) : (
    <StateView
      status="empty"
      emptyTitle={
        statusFilter === 'all'
          ? 'Chưa có hồ sơ bệnh án'
          : 'Không có hồ sơ phù hợp'
      }
      emptyDescription={
        statusFilter === 'all'
          ? 'Bệnh nhân chưa có hồ sơ nào. Nhấn "+ Tạo bệnh án mới" để khởi tạo.'
          : 'Thử chọn trạng thái khác hoặc chuyển về "Tất cả".'
      }
      testID="doctor-patient-records-state"
    />
  );

  const listFooter =
    !recordsQuery.isLoading &&
    !recordsQuery.isError &&
    totalPages > 1 &&
    (items.length > 0 || currentPage > 1) ? (
      <View
        testID="doctor-patient-records-pagination"
        style={[
          styles.paginationContainer,
          { marginTop: theme.spacing.xs, gap: theme.spacing.sm },
        ]}
      >
        <Text
          testID="doctor-patient-records-pagination-label"
          style={[
            styles.paginationLabel,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
            },
          ]}
        >
          {`Trang ${currentPage}/${totalPages}`}
        </Text>
        <View style={[styles.paginationRow, { gap: theme.spacing.sm }]}>
          <LargeButton
            label="Trang trước"
            variant="surface"
            size="compact"
            disabled={currentPage <= 1}
            onPress={() => setPage(prev => Math.max(1, prev - 1))}
            testID="doctor-patient-records-prev-page"
            style={styles.flexButton}
          />
          <LargeButton
            label="Trang sau"
            variant="surface"
            size="compact"
            disabled={currentPage >= totalPages}
            onPress={() => setPage(prev => Math.min(totalPages, prev + 1))}
            testID="doctor-patient-records-next-page"
            style={styles.flexButton}
          />
        </View>
      </View>
    ) : null;

  return (
    <ScreenContainer
      edges={['left', 'right']}
      scrollable={false}
      showOfflineBanner={false}
      testID="doctor-patient-records-screen"
    >
      <FlatList
        data={recordsQuery.isLoading || recordsQuery.isError ? [] : items}
        keyExtractor={item => item.id}
        style={styles.list}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: theme.spacing.lg }}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter ?? undefined}
        renderItem={({ item }) => {
          const badgeMeta = STATUS_BADGES[item.status];
          const isPending = item.status === 'pending';
          const isExpanded = Boolean(expandedSummaryIds[item.id]);
          const summaryData = isExpanded ? summaryCache[item.id] : undefined;

          return (
            <WarmCard
              testID={`doctor-patient-record-item-${item.id}`}
              style={{ marginBottom: theme.spacing.sm }}
            >
              <View style={[styles.recordHeader, { gap: theme.spacing.sm }]}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.recordCode,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.body,
                      fontFamily: theme.typography.fontFamily.extrabold,
                      fontWeight: theme.typography.fontWeight.extrabold,
                    },
                  ]}
                >
                  {`Mã hồ sơ: ${item.id}`}
                </Text>
                <StatusBadge label={badgeMeta.label} tone={badgeMeta.tone} />
              </View>

              <Text
                style={[
                  styles.metaText,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    marginTop: theme.spacing.sm,
                  },
                ]}
              >
                {`Mẫu phiếu: ${item.template_name ?? item.template_id}`}
              </Text>
              <Text
                style={[
                  styles.metaText,
                  styles.tightTop,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                {`Ngày tạo: ${formatFriendlyDateTime(item.created_at)}`}
              </Text>
              <Text
                style={[
                  styles.metaText,
                  styles.tightTop,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                {`Bác sĩ phụ trách: ${
                  item.assigned_doctor_name ?? 'Chưa tiếp nhận'
                }`}
              </Text>

              {summaryData ? (
                <WarmCard
                  variant="summary"
                  testID={`doctor-patient-record-summary-${item.id}`}
                  style={{ marginTop: theme.spacing.sm }}
                >
                  <Text
                    style={[
                      styles.summaryTitle,
                      {
                        color: theme.colors.primary,
                        fontSize: theme.typography.label,
                        fontFamily: theme.typography.fontFamily.bold,
                        fontWeight: theme.typography.fontWeight.bold,
                      },
                    ]}
                  >
                    Tóm tắt hồ sơ
                  </Text>
                  <Text
                    style={[
                      styles.metaText,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.caption,
                        marginTop: theme.spacing.xs,
                      },
                    ]}
                  >
                    {`Bác sĩ phụ trách: ${
                      summaryData.assigned_doctor_name ?? 'Chưa tiếp nhận'
                    }`}
                  </Text>
                  <Text
                    style={[
                      styles.metaText,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.caption,
                        marginTop: theme.spacing.xs,
                      },
                    ]}
                  >
                    {`Chỉ dẫn: ${
                      summaryData.instructions ?? 'Chưa có chỉ dẫn y tế'
                    }`}
                  </Text>
                </WarmCard>
              ) : null}

              <View
                style={[
                  styles.cardActions,
                  { marginTop: theme.spacing.smd, gap: theme.spacing.sm },
                ]}
              >
                <LargeButton
                  label={isExpanded ? 'Thu gọn tóm tắt' : 'Xem tóm tắt'}
                  variant="surface"
                  size="compact"
                  loading={loadingSummaryId === item.id}
                  onPress={() => {
                    handleToggleSummary(item.id);
                  }}
                  testID={`doctor-patient-record-summary-btn-${item.id}`}
                  style={styles.flexButton}
                />
                {isPending ? (
                  <LargeButton
                    label="Tiếp nhận ca"
                    size="compact"
                    loading={claimingId === item.id}
                    disabled={isOffline || claimingId !== null}
                    onPress={() => {
                      handleClaimRecord(item);
                    }}
                    testID={`doctor-patient-record-claim-btn-${item.id}`}
                    style={styles.flexButton}
                  />
                ) : (
                  <LargeButton
                    label="Xem chi tiết ca"
                    variant="secondary"
                    size="compact"
                    onPress={() => handleOpenCaseDetail(item)}
                    testID={`doctor-patient-record-detail-btn-${item.id}`}
                    style={styles.flexButton}
                  />
                )}
              </View>
            </WarmCard>
          );
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientInfo: {
    flex: 1,
    minWidth: 0,
  },
  patientName: {
    width: '100%',
  },
  metaText: {
    lineHeight: 19,
  },
  tightTop: {
    marginTop: 2,
  },
  bhytBox: {
    borderWidth: 1,
  },
  bhytHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bhytLabel: {
    lineHeight: 16,
  },
  chipScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordCode: {
    flex: 1,
    minWidth: 0,
  },
  summaryTitle: {
    lineHeight: 20,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  flexButton: {
    flex: 1,
  },
  paginationContainer: {
    width: '100%',
  },
  paginationLabel: {
    textAlign: 'center',
    fontWeight: '600',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
});
