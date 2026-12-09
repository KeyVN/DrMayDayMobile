import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  MedicalRecordDetail,
  MedicalRecordStatus,
  RecordAnswerInput,
} from '../../../../contracts/medicalRecord.contract';
import type { DynamicFormAnswerValue } from '../../../../contracts/template.contract';
import type {
  ClinicalFlowParamList,
  DoctorWorkspaceStackParamList,
} from '../../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../../core/ui/ErrorBanner';
import { FormField } from '../../../../core/ui/FormField';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { StateView } from '../../../../core/ui/StateView';
import { DynamicFormWizard } from '../../../dynamic-form/components/DynamicFormWizard';
import { LesionProgressGallery } from '../../../lesion/components/LesionProgressGallery';
import { Uas7ChartCard } from '../../../uas7/components/Uas7ChartCard';
import {
  closeDoctorCase,
  DOCTOR_CASE_QUERY_KEYS,
  getCaseLesionPhotos,
  getDoctorCaseDetail,
  getDoctorCaseErrorMessage,
  getPatientMedicalRecordHistory,
  upsertDoctorCaseAnswers,
} from '../../api/doctorCaseDetailRepository';

export type DoctorCaseDetailScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorCaseDetail'
>;

const STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

interface CaseBadgePalette {
  backgroundColor: string;
  borderColor: string;
  textColor: string;
}

function getCaseBadgePalette(
  status: MedicalRecordStatus,
  theme: ThemeTokens,
): CaseBadgePalette {
  const palettes: Record<MedicalRecordStatus, CaseBadgePalette> = {
    draft: {
      backgroundColor: theme.colors.surfaceSubtle,
      borderColor: theme.colors.border,
      textColor: theme.colors.textMuted,
    },
    pending: {
      backgroundColor: theme.colors.warningSurface,
      borderColor: theme.colors.warningBorder,
      textColor: theme.colors.warning,
    },
    in_progress: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
      textColor: theme.colors.onPrimary,
    },
    completed: {
      backgroundColor: theme.colors.successSurface,
      borderColor: theme.colors.successBorder,
      textColor: theme.colors.success,
    },
    cancelled: {
      backgroundColor: theme.colors.dangerSurface,
      borderColor: theme.colors.dangerBorder,
      textColor: theme.colors.danger,
    },
  };
  return palettes[status];
}

function mapDetailAnswersToWizard(
  detail: MedicalRecordDetail,
): DynamicFormAnswerValue[] {
  return detail.answers.map(ans => ({
    question_id: ans.question_id,
    question_option_id: ans.question_option_id ?? null,
    answer_text: ans.answer_text ?? null,
    answer_value: ans.answer_value ?? null,
    attachments: ans.attachments,
  }));
}

function mapWizardAnswersToPayload(
  answers: DynamicFormAnswerValue[],
): RecordAnswerInput[] {
  return answers.map(ans => ({
    question_id: ans.question_id,
    question_option_id: ans.question_option_id ?? null,
    answer_text: ans.answer_text ?? null,
    answer_value: ans.answer_value ?? null,
  }));
}

export function DoctorCaseDetailScreen({
  route,
  navigation,
}: DoctorCaseDetailScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const { medicalRecordId, patientId: routePatientId } = route.params;

  const currentDoctorId = useSessionStore(state => state.user?.id ?? null);

  const [instructions, setInstructions] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
    queryFn: () => getDoctorCaseDetail(medicalRecordId),
  });

  const detail = detailQuery.data;
  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';

  useEffect(() => {
    if (detail) {
      setInstructions(detail.instructions ?? '');
    }
  }, [detail]);

  const historyQuery = useQuery({
    queryKey: DOCTOR_CASE_QUERY_KEYS.history(resolvedPatientId),
    queryFn: () =>
      getPatientMedicalRecordHistory({
        patient_id: resolvedPatientId,
        page: 1,
        limit: 10,
      }),
    enabled: Boolean(resolvedPatientId),
  });

  const lesionPhotosQuery = useQuery({
    queryKey: DOCTOR_CASE_QUERY_KEYS.lesionPhotos(medicalRecordId),
    queryFn: () => getCaseLesionPhotos(medicalRecordId),
    enabled: Boolean(medicalRecordId),
  });

  const upsertMutation = useMutation({
    mutationFn: (answers: DynamicFormAnswerValue[]) =>
      upsertDoctorCaseAnswers(
        medicalRecordId,
        { answers: mapWizardAnswersToPayload(answers) },
        currentDoctorId,
      ),
    onSuccess: updated => {
      queryClient.setQueryData(
        DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
        updated,
      );
      setActionError(null);
      setActionSuccess('Đã lưu câu trả lời phiếu khám bác sĩ.');
    },
    onError: error => {
      setActionSuccess(null);
      setActionError(getDoctorCaseErrorMessage(error));
    },
  });

  const closeMutation = useMutation({
    mutationFn: (status: 'completed' | 'cancelled') =>
      closeDoctorCase(
        medicalRecordId,
        {
          status,
          instructions: instructions.trim() || null,
        },
        currentDoctorId,
      ),
    onSuccess: updated => {
      queryClient.setQueryData(
        DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
        updated,
      );
      if (updated.patient_id) {
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CASE_QUERY_KEYS.history(updated.patient_id),
        });
      }
      setActionError(null);
      setActionSuccess(
        updated.status === 'completed'
          ? 'Đã chốt bệnh án thành công. Hồ sơ đã được khóa chỉnh sửa.'
          : 'Đã hủy bệnh án thành công.',
      );
    },
    onError: error => {
      setActionSuccess(null);
      setActionError(getDoctorCaseErrorMessage(error));
    },
  });

  const isLocked =
    detail?.status === 'completed' || detail?.status === 'cancelled';

  const isAssignedDoctor = Boolean(
    detail?.assigned_doctor_id &&
      currentDoctorId &&
      detail.assigned_doctor_id === currentDoctorId,
  );

  const isFormReadOnly =
    isLocked || isOffline || (Boolean(detail?.assigned_doctor_id) && !isAssignedDoctor);

  const initialWizardAnswers = useMemo(
    () => (detail ? mapDetailAnswersToWizard(detail) : []),
    [detail],
  );

  const handleOpenClinicalFlow = (screen: keyof ClinicalFlowParamList) => {
    if (!detail) {
      return;
    }
    const rootNav = navigation.getParent?.()?.getParent?.() ?? navigation;
    (
      rootNav as {
        navigate: (routeName: string, params: unknown) => void;
      }
    ).navigate('ClinicalFlow', {
      screen,
      params: {
        medicalRecordId: detail.id,
        assignedDoctorId: detail.assigned_doctor_id ?? '',
      },
    });
  };

  if (detailQuery.isLoading) {
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-case-detail-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải chi tiết ca khám..."
          testID="doctor-case-detail-loading"
        />
      </ScreenContainer>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-case-detail-screen"
        isOffline={isOffline}
      >
        <StateView
          status="error"
          errorMessage={
            detailQuery.error
              ? getDoctorCaseErrorMessage(detailQuery.error)
              : 'Không tìm thấy hồ sơ bệnh án.'
          }
          onRetry={() => {
            detailQuery.refetch();
          }}
          testID="doctor-case-detail-error"
        />
      </ScreenContainer>
    );
  }

  const caseBadgePalette = getCaseBadgePalette(detail.status, theme);

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-case-detail-screen"
      isOffline={isOffline}
    >
      {/* Summary Header Card */}
      <View
        testID="doctor-case-summary-card"
        style={[
          styles.card,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <Text
            style={[
              styles.title,
              { color: theme.colors.text, fontSize: theme.typography.title },
            ]}
          >
            {detail.patient_name ?? `Bệnh nhân ${detail.patient_id}`}
          </Text>
          <View style={styles.badgeGroup}>
            {isFormReadOnly ? (
              <View
                testID="doctor-case-readonly-badge"
                style={[
                  styles.badge,
                  {
                    backgroundColor: theme.colors.infoSurface,
                    borderColor: theme.colors.infoBorder,
                    borderRadius: theme.radii.sm,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    {
                      color: theme.colors.info,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  Chỉ đọc
                </Text>
              </View>
            ) : null}
            <View
              testID="doctor-case-status-badge"
              style={[
                styles.badge,
                {
                  backgroundColor: caseBadgePalette.backgroundColor,
                  borderColor: caseBadgePalette.borderColor,
                  borderRadius: theme.radii.sm,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    color: caseBadgePalette.textColor,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                {STATUS_LABELS[detail.status]}
              </Text>
            </View>
          </View>
        </View>

        <Text
          testID="doctor-case-record-id"
          style={[
            styles.metaText,
            { color: theme.colors.textMuted, fontSize: theme.typography.body },
          ]}
        >
          Mã bệnh án: {detail.id} • Mẫu: {detail.template_name ?? detail.template_id}
        </Text>
        <Text
          testID="doctor-case-assigned-doctor"
          style={[
            styles.metaText,
            { color: theme.colors.textMuted, fontSize: theme.typography.caption },
          ]}
        >
          Bác sĩ phụ trách:{' '}
          {detail.assigned_doctor_name ??
            detail.assigned_doctor_id ??
            'Chưa phân công'}
        </Text>
        {detail.completed_at ? (
          <Text
            testID="doctor-case-completed-at"
            style={[
              styles.metaText,
              {
                color: theme.colors.primary,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            Thời gian chốt/hủy: {detail.completed_at}
          </Text>
        ) : null}
      </View>

      {actionError ? (
        <ErrorBanner
          testID="doctor-case-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {actionSuccess ? (
        <View
          testID="doctor-case-action-success"
          style={[
            styles.successBanner,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.success,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.successText,
              { color: theme.colors.success, fontSize: theme.typography.body },
            ]}
          >
            {actionSuccess}
          </Text>
        </View>
      ) : null}

      {!isAssignedDoctor && !isLocked ? (
        <View
          testID="doctor-case-not-assigned-banner"
          style={[
            styles.infoBanner,
            {
              backgroundColor: theme.colors.infoSurface,
              borderColor: theme.colors.infoBorder,
              borderLeftColor: theme.colors.info,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          <View style={[styles.infoTitleRow, { marginBottom: theme.spacing.xs }]}>
            <AppIcon name="eye" size={18} color={theme.colors.info} />
            <Text
              style={[
                styles.infoTitleText,
                {
                  color: theme.colors.info,
                  fontSize: theme.typography.label,
                },
              ]}
            >
              Chế độ chỉ xem
            </Text>
          </View>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.body,
              lineHeight: theme.typography.lineHeight.body,
            }}
          >
            Chỉ bác sĩ phụ trách hồ sơ mới có quyền cập nhật phiếu khám hoặc chốt/hủy bệnh án.
          </Text>
        </View>
      ) : null}

      {/* Clinical Flow Actions */}
      <View
        style={[
          styles.card,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Cận lâm sàng & Đơn thuốc
        </Text>
        <View style={[styles.buttonRow, { gap: theme.spacing.sm }]}>
          <LargeButton
            testID="doctor-case-open-lab-button"
            label="Chỉ định XN"
            variant="secondary"
            size="compact"
            disabled={isOffline || !detail.assigned_doctor_id}
            onPress={() => handleOpenClinicalFlow('LabRequest')}
            style={styles.buttonCol}
          />
          <LargeButton
            testID="doctor-case-open-rx-button"
            label="Kê đơn thuốc"
            variant="secondary"
            size="compact"
            disabled={isOffline || !detail.assigned_doctor_id}
            onPress={() => handleOpenClinicalFlow('Prescription')}
            style={styles.buttonCol}
          />
        </View>
      </View>

      {/* Dynamic Form Wizard (Doctor mode) */}
      <View
        style={[
          styles.sectionBlock,
          { marginBottom: theme.spacing.md },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.title,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Phiếu khám bệnh án
        </Text>
        {detail.template ? (
          <DynamicFormWizard
            template={detail.template}
            role="doctor"
            medicalRecordId={detail.id}
            initialAnswers={initialWizardAnswers}
            readOnly={isFormReadOnly}
            isSubmitting={upsertMutation.isPending}
            submitLabel="Lưu đánh giá bác sĩ"
            onSubmit={answers => upsertMutation.mutateAsync(answers).then(() => undefined)}
          />
        ) : (
          <StateView
            status="empty"
            emptyTitle="Không có mẫu phiếu khám"
            emptyDescription="Không tìm thấy cấu trúc Template cho bệnh án này."
            testID="doctor-case-template-empty"
          />
        )}
      </View>

      {/* UAS7 Chart */}
      <View style={{ marginBottom: theme.spacing.md }}>
        <Uas7ChartCard
          patientId={detail.patient_id}
          medicalRecordId={detail.id}
          title="Biểu đồ UAS7"
          testID="doctor-case-uas7-chart"
        />
      </View>

      {/* Lesion Progress Gallery */}
      <View style={{ marginBottom: theme.spacing.md }}>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.title,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Ảnh tiến triển tổn thương da
        </Text>
        {lesionPhotosQuery.isLoading ? (
          <StateView
            status="loading"
            loadingMessage="Đang tải ảnh tổn thương..."
            testID="doctor-case-lesion-loading"
          />
        ) : (
          <LesionProgressGallery
            photos={lesionPhotosQuery.data ?? []}
            readOnly
            testID="doctor-case-lesion-gallery"
          />
        )}
      </View>

      {/* Medical Record History (medrec13) */}
      <View
        testID="doctor-case-history-section"
        style={[
          styles.card,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Lịch sử khám bệnh nhân
        </Text>
        {historyQuery.isLoading ? (
          <StateView
            status="loading"
            loadingMessage="Đang tải lịch sử khám..."
            testID="doctor-case-history-loading"
          />
        ) : (historyQuery.data?.items.length ?? 0) === 0 ? (
          <StateView
            status="empty"
            emptyTitle="Chưa có lịch sử khám"
            emptyDescription="Bệnh nhân chưa có hồ sơ bệnh án nào trước đây."
            testID="doctor-case-history-empty"
          />
        ) : (
          historyQuery.data?.items.map(item => (
            <View
              key={item.id}
              testID={`doctor-case-history-item-${item.id}`}
              style={[
                styles.historyItem,
                {
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.borderSubtle,
                  borderRadius: theme.radii.sm,
                  padding: theme.spacing.sm,
                  marginBottom: theme.spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  styles.historyTitle,
                  { color: theme.colors.text, fontSize: theme.typography.body },
                ]}
              >
                {item.template_name ?? item.template_id} ({STATUS_LABELS[item.status]})
              </Text>
              <Text
                style={[
                  styles.historyMeta,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                Mã: {item.id} • Ngày tạo: {item.created_at}
              </Text>
              {item.instructions ? (
                <Text
                  style={[
                    styles.historyMeta,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  Chỉ dẫn: {item.instructions}
                </Text>
              ) : null}
            </View>
          ))
        )}
      </View>

      {/* Instructions & Close/Cancel Medical Record (medrec11) */}
      <View
        testID="doctor-case-close-section"
        style={[
          styles.card,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
            marginBottom: theme.spacing.lg,
          },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Chỉ dẫn y tế & Chốt/Hủy bệnh án
        </Text>

        <FormField
          testID="doctor-case-instructions-input"
          label="Chỉ dẫn y tế cho bệnh nhân"
          value={instructions}
          onChangeText={setInstructions}
          placeholder="Nhập dặn dò điều trị, tái khám, kiêng cữ..."
          multiline
          numberOfLines={3}
          editable={!isLocked && !isOffline && !closeMutation.isPending}
          style={styles.instructionsInput}
        />

        {isLocked ? (
          <View
            style={[
              styles.lockedBox,
              {
                backgroundColor: theme.colors.infoSurface,
                borderColor: theme.colors.infoBorder,
                borderRadius: theme.radii.sm,
                padding: theme.spacing.smd,
                marginTop: theme.spacing.sm,
              },
            ]}
          >
            <Text
              testID="doctor-case-locked-notice"
              style={[
                styles.lockedText,
                {
                  color: theme.colors.info,
                  fontSize: theme.typography.label,
                },
              ]}
            >
              Hồ sơ đã ở trạng thái "{STATUS_LABELS[detail.status]}" và tự động khóa chỉnh sửa.
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.buttonRow,
              { marginTop: theme.spacing.md, gap: theme.spacing.sm },
            ]}
          >
            <LargeButton
              testID="doctor-case-complete-button"
              label="Chốt bệnh án"
              size="compact"
              loading={closeMutation.isPending}
              disabled={isOffline || closeMutation.isPending}
              onPress={() => closeMutation.mutate('completed')}
              style={styles.buttonCol}
            />
            <LargeButton
              testID="doctor-case-cancel-button"
              label="Hủy bệnh án"
              variant="danger"
              size="compact"
              loading={closeMutation.isPending}
              disabled={isOffline || closeMutation.isPending}
              onPress={() => closeMutation.mutate('cancelled')}
              style={styles.buttonCol}
            />
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  badgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontWeight: '700',
    flex: 1,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  badgeText: {
    fontWeight: '700',
  },
  metaText: {
    marginTop: 2,
  },
  infoBanner: {
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  infoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoTitleText: {
    flex: 1,
    fontWeight: '600',
  },
  sectionBlock: {
    width: '100%',
  },
  sectionTitle: {
    fontWeight: '700',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  buttonCol: {
    flex: 1,
  },
  successBanner: {
    borderWidth: 1,
  },
  successText: {
    fontWeight: '600',
  },
  historyItem: {
    borderWidth: 1,
  },
  historyTitle: {
    fontWeight: '600',
  },
  historyMeta: {
    marginTop: 2,
  },
  lockedBox: {
    borderWidth: 1,
  },
  lockedText: {
    fontWeight: '600',
  },
  instructionsInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
});
