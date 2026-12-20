import React, { useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import { ApiError } from '../../../../core/api/apiClient';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import {
  queryClient as sharedQueryClient,
  useNetworkStatus,
} from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../../core/ui/ErrorBanner';
import { FormField } from '../../../../core/ui/FormField';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { StateView } from '../../../../core/ui/StateView';
import {
  AvatarBadge,
  StatusBadge,
  WarmCard,
  type StatusBadgeTone,
} from '../../../../core/ui/V3Primitives';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../../../doctor-clinical/api/examRepository';
import {
  claimDoctorMedicalRecord,
  getDoctorMedicalRecordSummary,
  listDoctorPendingRecords,
} from '../../api/doctorPendingRepository';

export type DoctorPendingQueueScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPendingQueue'
>;

type StatusFilterOption = MedicalRecordStatus | 'all';

const STATUS_OPTIONS: Array<{ value: StatusFilterOption; label: string }> = [
  { value: 'pending', label: 'Chờ tiếp nhận' },
  { value: 'in_progress', label: 'Đang khám' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Đã hủy' },
  { value: 'all', label: 'Tất cả' },
];

const LIMIT_OPTIONS = [5, 10] as const;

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

interface AppliedQueueFilters {
  status: StatusFilterOption;
  patientId: string;
  page: number;
  limit: number;
}

const INITIAL_FILTERS: AppliedQueueFilters = {
  status: 'pending',
  patientId: '',
  page: 1,
  limit: 5,
};

interface ActionFeedbackError {
  title: string;
  message: string;
  canRefreshQueue?: boolean;
}

function formatActionError(error: unknown): ActionFeedbackError {
  if (error instanceof ApiError) {
    if (error.code === '1005' || error.status === 409) {
      return {
        title: 'Không thể tiếp nhận ca (Mã 1005)',
        message:
          'Hồ sơ này đã được bác sĩ khác tiếp nhận hoặc không còn ở trạng thái chờ. Vui lòng tải lại hàng đợi.',
        canRefreshQueue: true,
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

export function DoctorPendingQueueScreen(
  props: DoctorPendingQueueScreenProps,
): React.JSX.Element {
  const existingClient = useContext(QueryClientContext);

  if (!existingClient) {
    return (
      <QueryClientProvider client={sharedQueryClient}>
        <DoctorPendingQueueContent {...props} />
      </QueryClientProvider>
    );
  }

  return <DoctorPendingQueueContent {...props} />;
}

function DoctorPendingQueueContent({
  navigation,
  route,
}: DoctorPendingQueueScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const paramStatus = route.params?.initialStatus;
  const paramPatientId = route.params?.initialPatientId?.trim() ?? '';
  const paramPatientName = route.params?.initialPatientName?.trim() ?? '';

  const [statusInput, setStatusInput] = useState<StatusFilterOption>(
    paramStatus ?? 'pending',
  );
  const [patientIdInput, setPatientIdInput] = useState(paramPatientId);
  const [activePatientName, setActivePatientName] = useState<string | null>(
    paramPatientName || null,
  );
  const [limitInput, setLimitInput] = useState<number>(5);
  const [applied, setApplied] = useState<AppliedQueueFilters>({
    status: paramStatus ?? 'pending',
    patientId: paramPatientId,
    page: 1,
    limit: 5,
  });

  useEffect(() => {
    if (
      route.params?.initialPatientId !== undefined ||
      route.params?.initialStatus !== undefined
    ) {
      const nextStatus = route.params?.initialStatus ?? 'pending';
      const nextPatientId = route.params?.initialPatientId?.trim() ?? '';
      const nextPatientName = route.params?.initialPatientName?.trim() ?? '';
      setStatusInput(nextStatus);
      setPatientIdInput(nextPatientId);
      setActivePatientName(nextPatientName || null);
      setSelectedSummary(null);
      setActionError(null);
      setApplied(prev => ({
        ...prev,
        status: nextStatus,
        patientId: nextPatientId,
        page: 1,
      }));
    }
  }, [
    route.params?.initialPatientId,
    route.params?.initialPatientName,
    route.params?.initialStatus,
  ]);

  const [selectedSummary, setSelectedSummary] =
    useState<MedicalRecordSummary | null>(null);
  const [loadingSummaryId, setLoadingSummaryId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ActionFeedbackError | null>(
    null,
  );

  const queueQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: [
      'doctor',
      'pending-queue',
      applied.status,
      applied.patientId,
      applied.page,
      applied.limit,
    ],
    queryFn: () =>
      listDoctorPendingRecords({
        status: applied.status === 'all' ? undefined : applied.status,
        patient_id: applied.patientId || undefined,
        page: applied.page,
        limit: applied.limit,
      }),
  });

  const claimMutation = useMutation({
    mutationFn: (medicalRecordId: string) =>
      claimDoctorMedicalRecord(medicalRecordId),
  });

  const handleApplyFilters = (): void => {
    const trimmedPatientId = patientIdInput.trim();
    setActionError(null);
    setSelectedSummary(null);
    if (trimmedPatientId !== paramPatientId) {
      setActivePatientName(null);
    }
    setApplied({
      status: statusInput,
      patientId: trimmedPatientId,
      page: 1,
      limit: limitInput,
    });
  };

  const handleResetFilters = (): void => {
    setActionError(null);
    setSelectedSummary(null);
    setStatusInput('pending');
    setPatientIdInput('');
    setActivePatientName(null);
    setLimitInput(5);
    setApplied(INITIAL_FILTERS);
  };

  const handleViewSummary = async (medicalRecordId: string): Promise<void> => {
    setActionError(null);
    setLoadingSummaryId(medicalRecordId);
    try {
      const summary = await getDoctorMedicalRecordSummary(medicalRecordId);
      setSelectedSummary(summary);
    } catch (error) {
      setActionError(formatActionError(error));
    } finally {
      setLoadingSummaryId(null);
    }
  };

  const handleClaimRecord = async (
    item: MedicalRecordSummary,
  ): Promise<void> => {
    if (isOffline) {
      setActionError({
        title: 'Đang ngoại tuyến',
        message:
          'Không thể tiếp nhận ca khám khi mất kết nối mạng (chế độ chỉ đọc).',
      });
      return;
    }

    setActionError(null);
    setClaimingId(item.id);
    try {
      const claimed = await claimMutation.mutateAsync(item.id);
      await Promise.allSettled([
        queryClient.invalidateQueries({
          queryKey: ['doctor', 'pending-queue'],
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

  const items = queueQuery.data?.items ?? [];
  const totalRecords = queueQuery.data?.total_records ?? 0;
  const currentPage = queueQuery.data?.page ?? applied.page;
  const totalPages =
    queueQuery.data?.total_pages ??
    Math.max(1, Math.ceil(totalRecords / applied.limit));

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-pending-queue-screen"
    >
      {/* V3 Header */}
      <View style={[styles.headerRow, { marginBottom: theme.spacing.smd }]}>
        <Text
          style={[
            styles.headerTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.title,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
            },
          ]}
        >
          Hàng đợi khám
        </Text>
        <Text
          style={[
            styles.headerSubtitle,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
            },
          ]}
        >
          Tiếp nhận hồ sơ & kiểm tra tóm tắt trước khám
        </Text>
      </View>

      {/* Quick Navigation Actions */}
      <View
        style={[
          styles.quickNavRow,
          { marginBottom: theme.spacing.smd, gap: theme.spacing.sm },
        ]}
      >
        <LargeButton
          label="Tìm bệnh nhân"
          variant="surface"
          size="compact"
          onPress={() => navigation.navigate('DoctorPatientsList')}
          testID="doctor-pending-go-patients-button"
          style={styles.flexButton}
        />
        <LargeButton
          label="+ Tạo bệnh nhân"
          variant="surface"
          size="compact"
          disabled={isOffline}
          onPress={() => navigation.navigate('DoctorPatientCreate')}
          testID="doctor-pending-go-create-patient-button"
          style={styles.flexButton}
        />
      </View>

      {/* V3 Filter Card */}
      <WarmCard style={{ marginBottom: theme.spacing.smd }}>
        <FormField
          label="Lọc theo mã hoặc tên bệnh nhân"
          value={patientIdInput}
          onChangeText={setPatientIdInput}
          placeholder="Nhập mã BN hoặc họ tên"
          rightAccessory={
            <AppIcon
              name="search"
              size={theme.icon.sm}
              color={theme.colors.textMuted}
            />
          }
          testID="doctor-pending-filter-patient-id"
          containerStyle={{ marginBottom: theme.spacing.sm }}
        />

        <Text
          style={[
            styles.sectionLabel,
            {
              color: theme.colors.textSecondary,
              fontSize: theme.typography.caption,
              marginBottom: theme.spacing.xs,
            },
          ]}
        >
          Trạng thái hồ sơ
        </Text>
        <View
          style={[
            styles.chipRow,
            { marginBottom: theme.spacing.sm, gap: theme.spacing.xs },
          ]}
        >
          {STATUS_OPTIONS.map(option => {
            const selected = statusInput === option.value;
            return (
              <Pressable
                key={option.value}
                testID={`doctor-pending-status-${option.value}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setStatusInput(option.value)}
                style={[
                  styles.chip,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: selected
                      ? theme.colors.secondary
                      : theme.colors.border,
                    backgroundColor: selected
                      ? theme.colors.secondary
                      : theme.colors.surface,
                    paddingHorizontal: theme.spacing.smd,
                    paddingVertical: theme.spacing.xs,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selected
                        ? theme.colors.onSecondary
                        : theme.colors.text,
                      fontSize: theme.typography.caption,
                      fontWeight: selected
                        ? theme.typography.fontWeight.bold
                        : theme.typography.fontWeight.medium,
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          style={[
            styles.inlineLimitRow,
            { marginBottom: theme.spacing.sm, gap: theme.spacing.xs },
          ]}
        >
          <Text
            style={[
              styles.sectionLabel,
              {
                color: theme.colors.textSecondary,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            Hiển thị:
          </Text>
          {LIMIT_OPTIONS.map(option => {
            const selected = limitInput === option;
            return (
              <Pressable
                key={option}
                testID={`doctor-pending-limit-${option}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setLimitInput(option)}
                style={[
                  styles.chip,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: selected
                      ? theme.colors.secondary
                      : theme.colors.border,
                    backgroundColor: selected
                      ? theme.colors.secondary
                      : theme.colors.surface,
                    paddingHorizontal: theme.spacing.smd,
                    paddingVertical: theme.spacing.xs,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selected
                        ? theme.colors.onSecondary
                        : theme.colors.text,
                      fontSize: theme.typography.caption,
                      fontWeight: selected
                        ? theme.typography.fontWeight.bold
                        : theme.typography.fontWeight.medium,
                    },
                  ]}
                >
                  {option} hồ sơ
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.filterActions, { gap: theme.spacing.sm }]}>
          <LargeButton
            label="Áp dụng lọc"
            size="compact"
            onPress={handleApplyFilters}
            testID="doctor-pending-filter-submit"
            style={styles.flexButton}
          />
          <LargeButton
            label="Đặt lại"
            variant="surface"
            size="compact"
            onPress={handleResetFilters}
            testID="doctor-pending-filter-reset"
            style={styles.flexButton}
          />
        </View>
      </WarmCard>

      {applied.patientId ? (
        <WarmCard
          testID="doctor-pending-patient-filter-banner"
          accentColor={theme.colors.info}
          style={[
            styles.patientFilterBanner,
            {
              backgroundColor: theme.colors.infoSurface,
              borderColor: theme.colors.infoBorder,
              borderRadius: theme.radii.md,
              padding: theme.spacing.smd,
              paddingLeft: theme.spacing.smd + 3,
              marginBottom: theme.spacing.smd,
            },
          ]}
        >
          <View style={styles.patientFilterBannerContent}>
            <AppIcon name="user" size={18} color={theme.colors.info} />
            <Text
              style={[
                styles.patientFilterBannerText,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.label,
                },
              ]}
            >
              {activePatientName
                ? `Đang lọc lịch sử hồ sơ: ${activePatientName} (${applied.patientId})`
                : `Đang lọc hồ sơ theo mã bệnh nhân: ${applied.patientId}`}
            </Text>
          </View>
          <Pressable
            testID="doctor-pending-clear-patient-filter"
            accessibilityRole="button"
            accessibilityLabel="Bỏ lọc bệnh nhân"
            onPress={handleResetFilters}
            style={({ pressed }) => [
              styles.clearFilterButton,
              {
                minHeight: theme.touchTarget.min,
                borderColor: theme.colors.infoBorder,
                backgroundColor: pressed
                  ? theme.colors.surfaceSubtle
                  : theme.colors.surface,
                borderRadius: theme.radii.sm,
                paddingHorizontal: theme.spacing.smd,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.info,
                fontSize: theme.typography.caption,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              Bỏ lọc
            </Text>
          </Pressable>
        </WarmCard>
      ) : null}

      {actionError ? (
        <ErrorBanner
          title={actionError.title}
          message={actionError.message}
          onRetry={
            actionError.canRefreshQueue
              ? () => {
                  setActionError(null);
                  queueQuery.refetch();
                }
              : undefined
          }
          retryLabel="Tải lại hàng đợi"
          testID="doctor-pending-error-banner"
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {queueQuery.isLoading ? (
        <StateView
          status="loading"
          loadingMessage="Đang tải hàng đợi hồ sơ..."
          testID="doctor-pending-state"
        />
      ) : queueQuery.isError ? (
        <StateView
          status="error"
          errorMessage={
            queueQuery.error instanceof Error
              ? queueQuery.error.message
              : 'Không thể tải hàng đợi hồ sơ.'
          }
          onRetry={() => queueQuery.refetch()}
          testID="doctor-pending-state"
        />
      ) : items.length === 0 ? (
        <StateView
          status="empty"
          emptyTitle="Không có hồ sơ phù hợp"
          emptyDescription="Thử thay đổi bộ lọc trạng thái hoặc mã bệnh nhân."
          testID="doctor-pending-state"
        />
      ) : (
        <View style={{ gap: theme.spacing.sm }}>
          {items.map(item => {
            const isSummaryVisible = selectedSummary?.id === item.id;
            const summaryData = isSummaryVisible ? selectedSummary : null;
            const isPending = item.status === 'pending';
            const badgeMeta = STATUS_BADGES[item.status];
            const patientName =
              item.patient_name ?? `Bệnh nhân ${item.patient_id}`;

            return (
              <WarmCard key={item.id} testID={`doctor-pending-item-${item.id}`}>
                <View style={[styles.recordTopRow, { gap: theme.spacing.smd }]}>
                  <AvatarBadge variant="patient" name={patientName} size={44} />
                  <View style={styles.recordBody}>
                    <View style={styles.recordHeader}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.patientName,
                          {
                            color: theme.colors.text,
                            fontSize: theme.typography.body,
                            fontFamily: theme.typography.fontFamily.extrabold,
                            fontWeight: theme.typography.fontWeight.extrabold,
                          },
                        ]}
                      >
                        {patientName}
                      </Text>
                      <StatusBadge
                        label={badgeMeta.label}
                        tone={badgeMeta.tone}
                      />
                    </View>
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
                      Mã hồ sơ: {item.id} • Mã BN: {item.patient_id}
                    </Text>
                  </View>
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
                  Mẫu phiếu: {item.template_name ?? item.template_id}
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
                  Ngày gửi: {formatFriendlyDateTime(item.created_at)}
                </Text>

                {summaryData ? (
                  <WarmCard
                    variant="summary"
                    testID={`doctor-pending-summary-card-${item.id}`}
                    style={{ marginTop: theme.spacing.sm }}
                  >
                    <Text
                      style={[
                        styles.summaryTitle,
                        {
                          color: theme.colors.primary,
                          fontSize: theme.typography.label,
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
                      Bác sĩ phụ trách:{' '}
                      {summaryData.assigned_doctor_name ?? 'Chưa tiếp nhận'}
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
                      Chỉ dẫn:{' '}
                      {summaryData.instructions ?? 'Chưa có chỉ dẫn y tế'}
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
                    label="Xem tóm tắt"
                    variant="surface"
                    size="compact"
                    loading={loadingSummaryId === item.id}
                    onPress={() => {
                      handleViewSummary(item.id);
                    }}
                    testID={`doctor-pending-summary-btn-${item.id}`}
                    style={styles.flexButton}
                  />
                  {isPending ? (
                    <LargeButton
                      label="Tiếp nhận ca"
                      size="compact"
                      loading={claimingId === item.id}
                      disabled={isOffline}
                      onPress={() => {
                        handleClaimRecord(item);
                      }}
                      testID={`doctor-pending-claim-btn-${item.id}`}
                      style={styles.flexButton}
                    />
                  ) : (
                    <LargeButton
                      label="Xem chi tiết ca"
                      variant="secondary"
                      size="compact"
                      onPress={() => handleOpenCaseDetail(item)}
                      testID={`doctor-pending-detail-btn-${item.id}`}
                      style={styles.flexButton}
                    />
                  )}
                </View>
              </WarmCard>
            );
          })}
        </View>
      )}

      <View
        style={[
          styles.paginationBar,
          { marginTop: theme.spacing.md, gap: theme.spacing.sm },
        ]}
      >
        <Text
          testID="doctor-pending-pagination-summary"
          style={[
            styles.paginationText,
            { color: theme.colors.textMuted, fontSize: theme.typography.label },
          ]}
        >
          {`Tổng: ${totalRecords} hồ sơ • Trang ${currentPage}/${totalPages}`}
        </Text>
        <View style={[styles.paginationButtons, { gap: theme.spacing.sm }]}>
          <LargeButton
            label="Trang trước"
            variant="surface"
            size="compact"
            disabled={currentPage <= 1 || queueQuery.isFetching}
            onPress={() =>
              setApplied(prev => ({
                ...prev,
                page: Math.max(1, prev.page - 1),
              }))
            }
            testID="doctor-pending-prev-page"
            style={styles.flexButton}
          />
          <LargeButton
            label="Trang sau"
            variant="surface"
            size="compact"
            disabled={currentPage >= totalPages || queueQuery.isFetching}
            onPress={() =>
              setApplied(prev => ({
                ...prev,
                page: Math.min(totalPages, prev.page + 1),
              }))
            }
            testID="doctor-pending-next-page"
            style={styles.flexButton}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    gap: 2,
  },
  headerTitle: {
    lineHeight: 26,
  },
  headerSubtitle: {
    lineHeight: 18,
  },
  quickNavRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  sectionLabel: {
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  inlineLimitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  chip: {
    minHeight: 40,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipText: {
    lineHeight: 18,
  },
  filterActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  flexButton: {
    flex: 1,
  },
  recordTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recordBody: {
    flex: 1,
    minWidth: 0,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  patientName: {
    flex: 1,
  },
  metaText: {
    lineHeight: 20,
  },
  tightTop: {
    marginTop: 2,
  },
  summaryTitle: {
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  paginationBar: {
    gap: 8,
  },
  paginationText: {
    fontWeight: '600',
    textAlign: 'center',
  },
  paginationButtons: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  patientFilterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  patientFilterBannerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  patientFilterBannerText: {
    flex: 1,
    fontWeight: '600',
    lineHeight: 20,
  },
  clearFilterButton: {
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
