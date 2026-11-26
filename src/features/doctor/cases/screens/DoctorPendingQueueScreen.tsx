import React, { useContext, useState } from 'react';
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
import { ErrorBanner } from '../../../../core/ui/ErrorBanner';
import { FormField } from '../../../../core/ui/FormField';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { StateView } from '../../../../core/ui/StateView';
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

const STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
};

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
    if (error.code === '1010') {
      return {
        title: 'Không thể tiếp nhận ca (Mã 1010)',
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
}: DoctorPendingQueueScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const [statusInput, setStatusInput] = useState<StatusFilterOption>('pending');
  const [patientIdInput, setPatientIdInput] = useState('');
  const [limitInput, setLimitInput] = useState<number>(5);
  const [applied, setApplied] = useState<AppliedQueueFilters>(INITIAL_FILTERS);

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
    setActionError(null);
    setSelectedSummary(null);
    setApplied({
      status: statusInput,
      patientId: patientIdInput.trim(),
      page: 1,
      limit: limitInput,
    });
  };

  const handleResetFilters = (): void => {
    setActionError(null);
    setSelectedSummary(null);
    setStatusInput('pending');
    setPatientIdInput('');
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

  const handleClaimRecord = async (item: MedicalRecordSummary): Promise<void> => {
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
      await queryClient.invalidateQueries({
        queryKey: ['doctor', 'pending-queue'],
      });
      navigation.navigate('DoctorCaseDetail', {
        medicalRecordId: claimed.id,
        patientId: claimed.patient_id,
      });
    } catch (error) {
      setActionError(formatActionError(error));
    } finally {
      setClaimingId(null);
    }
  };

  const handleOpenCaseDetail = (item: MedicalRecordSummary): void => {
    navigation.navigate('DoctorCaseDetail', {
      medicalRecordId: item.id,
      patientId: item.patient_id,
    });
  };

  const items = queueQuery.data?.items ?? [];
  const totalRecords = queueQuery.data?.total_records ?? 0;
  const currentPage = queueQuery.data?.page ?? applied.page;
  const totalPages =
    queueQuery.data?.total_pages ??
    Math.max(1, Math.ceil(totalRecords / applied.limit));

  return (
    <ScreenContainer testID="doctor-pending-queue-screen">
      <View style={[styles.headerContainer, { marginBottom: theme.spacing.md }]}>
        <Text
          style={[
            styles.heading,
            { color: theme.colors.text, fontSize: theme.typography.title },
          ]}
        >
          Hàng đợi tiếp nhận ca
        </Text>
        <View style={[styles.quickNavRow, { gap: theme.spacing.sm }]}>
          <LargeButton
            label="Tìm bệnh nhân"
            variant="outline"
            onPress={() => navigation.navigate('DoctorPatientsList')}
            testID="doctor-pending-go-patients-button"
            style={styles.flexButton}
          />
          <LargeButton
            label="+ Tạo bệnh nhân"
            variant="outline"
            disabled={isOffline}
            onPress={() => navigation.navigate('DoctorPatientCreate')}
            testID="doctor-pending-go-create-patient-button"
            style={styles.flexButton}
          />
        </View>
      </View>

      <View
        style={[
          styles.filterCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <FormField
          label="Lọc theo mã hoặc tên bệnh nhân"
          value={patientIdInput}
          onChangeText={setPatientIdInput}
          placeholder="Ví dụ: pat-001 hoặc Nguyễn Văn An"
          testID="doctor-pending-filter-patient-id"
          containerStyle={{ marginBottom: theme.spacing.md }}
        />

        <Text
          style={[
            styles.sectionLabel,
            {
              color: theme.colors.text,
              fontSize: theme.typography.label,
              marginBottom: theme.spacing.xs,
            },
          ]}
        >
          Trạng thái hồ sơ
        </Text>
        <View
          style={[
            styles.chipRow,
            { marginBottom: theme.spacing.md, gap: theme.spacing.xs },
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
                    minHeight: theme.touchTarget.min,
                    borderRadius: theme.radii.sm,
                    borderColor: selected
                      ? theme.colors.primary
                      : theme.colors.border,
                    backgroundColor: selected
                      ? theme.colors.primary
                      : theme.colors.background,
                    paddingHorizontal: theme.spacing.md,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selected
                        ? theme.colors.onPrimary
                        : theme.colors.text,
                      fontSize: theme.typography.label,
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text
          style={[
            styles.sectionLabel,
            {
              color: theme.colors.text,
              fontSize: theme.typography.label,
              marginBottom: theme.spacing.xs,
            },
          ]}
        >
          Số hồ sơ / trang
        </Text>
        <View
          style={[
            styles.chipRow,
            { marginBottom: theme.spacing.md, gap: theme.spacing.xs },
          ]}
        >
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
                    minHeight: theme.touchTarget.min,
                    borderRadius: theme.radii.sm,
                    borderColor: selected
                      ? theme.colors.primary
                      : theme.colors.border,
                    backgroundColor: selected
                      ? theme.colors.primary
                      : theme.colors.background,
                    paddingHorizontal: theme.spacing.md,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selected
                        ? theme.colors.onPrimary
                        : theme.colors.text,
                      fontSize: theme.typography.label,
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
            onPress={handleApplyFilters}
            testID="doctor-pending-filter-submit"
            style={styles.flexButton}
          />
          <LargeButton
            label="Đặt lại"
            variant="outline"
            onPress={handleResetFilters}
            testID="doctor-pending-filter-reset"
            style={styles.flexButton}
          />
        </View>
      </View>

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

            return (
              <View
                key={item.id}
                testID={`doctor-pending-item-${item.id}`}
                style={[
                  styles.recordCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    borderRadius: theme.radii.md,
                    padding: theme.spacing.md,
                  },
                ]}
              >
                <View style={styles.recordHeader}>
                  <Text
                    style={[
                      styles.patientName,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.body,
                      },
                    ]}
                  >
                    {item.patient_name ?? `Bệnh nhân ${item.patient_id}`}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: isPending
                          ? theme.colors.warningSurface
                          : theme.colors.successSurface,
                        borderColor: isPending
                          ? theme.colors.warning
                          : theme.colors.success,
                        borderRadius: theme.radii.sm,
                        paddingHorizontal: theme.spacing.sm,
                        paddingVertical: theme.spacing.xs,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color: isPending
                            ? theme.colors.warning
                            : theme.colors.success,
                          fontSize: theme.typography.caption,
                        },
                      ]}
                    >
                      {STATUS_LABELS[item.status]}
                    </Text>
                  </View>
                </View>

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
                  Mã hồ sơ: {item.id} • Mã BN: {item.patient_id}
                </Text>
                <Text
                  style={[
                    styles.metaText,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.label,
                      marginTop: theme.spacing.xs,
                    },
                  ]}
                >
                  Mẫu phiếu: {item.template_name ?? item.template_id}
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
                  Ngày gửi: {item.created_at}
                </Text>

                {summaryData ? (
                  <View
                    testID={`doctor-pending-summary-card-${item.id}`}
                    style={[
                      styles.summaryBox,
                      {
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.border,
                        borderRadius: theme.radii.sm,
                        padding: theme.spacing.sm,
                        marginTop: theme.spacing.sm,
                      },
                    ]}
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
                      Tóm tắt hồ sơ (medrec06)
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
                  </View>
                ) : null}

                <View
                  style={[
                    styles.cardActions,
                    { marginTop: theme.spacing.md, gap: theme.spacing.sm },
                  ]}
                >
                  <LargeButton
                    label="Xem tóm tắt"
                    variant="outline"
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
                      onPress={() => handleOpenCaseDetail(item)}
                      testID={`doctor-pending-detail-btn-${item.id}`}
                      style={styles.flexButton}
                    />
                  )}
                </View>
              </View>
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
            variant="outline"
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
            variant="outline"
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
  headerContainer: {
    gap: 8,
  },
  heading: {
    fontWeight: '700',
  },
  quickNavRow: {
    flexDirection: 'row',
  },
  filterCard: {
    borderWidth: 1,
  },
  sectionLabel: {
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipText: {
    fontWeight: '600',
  },
  filterActions: {
    flexDirection: 'row',
  },
  flexButton: {
    flex: 1,
  },
  recordCard: {
    borderWidth: 1,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  patientName: {
    fontWeight: '700',
    flex: 1,
  },
  statusBadge: {
    borderWidth: 1,
  },
  statusBadgeText: {
    fontWeight: '700',
  },
  metaText: {
    lineHeight: 20,
  },
  summaryBox: {
    borderWidth: 1,
  },
  summaryTitle: {
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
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
  },
});
