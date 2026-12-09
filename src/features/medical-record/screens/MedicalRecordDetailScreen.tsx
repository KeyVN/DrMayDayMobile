import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { RecordAnswerInput } from '../../../contracts/medicalRecord.contract';
import type { DynamicFormAnswerValue } from '../../../contracts/template.contract';
import { ApiError } from '../../../core/api/apiClient';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { LargeButton } from '../../../core/ui/LargeButton';
import { OfflineBanner } from '../../../core/ui/OfflineBanner';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { DynamicFormWizard } from '../../dynamic-form/components/DynamicFormWizard';
import { useTemplateCache } from '../../dynamic-form/hooks/useTemplateCache';
import { patientRecordRepository } from '../api/patientRecordRepository';
import { MedicalRecordStatusBadge } from '../components/MedicalRecordStatusBadge';
import {
  PATIENT_RECORD_QUERY_KEYS,
  saveRecordDetailToMmkvCache,
  useMedicalRecordDetailCache,
} from '../hooks/usePatientRecordCache';
import {
  formatMedicalRecordDate,
  getMedicalRecordStatusMeta,
  isMedicalRecordLockedForPatientEdit,
} from '../utils/medicalRecordStatus';

export type MedicalRecordDetailScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'MedicalRecordDetail'
>;

function mapAnswersToUpsert(
  answers: DynamicFormAnswerValue[],
): RecordAnswerInput[] {
  return answers.map(item => ({
    question_id: item.question_id,
    question_option_id: item.question_option_id ?? null,
    answer_text: item.answer_text ?? null,
    answer_value: item.answer_value ?? null,
  }));
}

export function MedicalRecordDetailScreen({
  navigation,
  route,
}: MedicalRecordDetailScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { medicalRecordId } = route.params;

  const [actionError, setActionError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(
    null,
  );

  const {
    detail,
    isLoading,
    isError,
    error,
    isOffline,
    refetch,
  } = useMedicalRecordDetailCache(medicalRecordId);

  const templateCache = useTemplateCache(
    detail && !detail.template ? detail.template_id : '',
  );
  const resolvedTemplate = detail?.template ?? templateCache.template;

  const upsertMutation = useMutation({
    mutationFn: (answers: DynamicFormAnswerValue[]) =>
      patientRecordRepository.upsertMedicalRecordAnswers(medicalRecordId, {
        answers: mapAnswersToUpsert(answers),
      }),
    onSuccess: updated => {
      saveRecordDetailToMmkvCache(updated);
      setActionError(null);
      setSaveSuccessMessage('Đã cập nhật câu trả lời bệnh án.');
      queryClient
        .invalidateQueries({
          queryKey: PATIENT_RECORD_QUERY_KEYS.detail(medicalRecordId),
        })
        .catch(() => undefined);
    },
    onError: err => {
      setSaveSuccessMessage(null);
      if (err instanceof ApiError && err.code === '1010') {
        setActionError(
          'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời (Mã 1010).',
        );
        return;
      }
      setActionError(
        err instanceof Error
          ? err.message
          : 'Không thể cập nhật câu trả lời.',
      );
    },
  });

  const handleUpsertAnswers = async (answers: DynamicFormAnswerValue[]) => {
    setActionError(null);
    setSaveSuccessMessage(null);
    if (isOffline) {
      setActionError(
        'Đang ngoại tuyến — không thể cập nhật câu trả lời khi mất kết nối mạng.',
      );
      return;
    }
    if (detail && isMedicalRecordLockedForPatientEdit(detail.status)) {
      setActionError(
        'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời (Mã 1010).',
      );
      return;
    }
    try {
      await upsertMutation.mutateAsync(answers);
    } catch {
      // Error state is handled by upsertMutation.onError
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer
        testID="patient-record-detail-screen"
        edges={['left', 'right']}
        isOffline={isOffline}
        showOfflineBanner
      >
        <StateView
          testID="detail-state"
          status="loading"
          loadingMessage="Đang tải chi tiết bệnh án..."
        />
      </ScreenContainer>
    );
  }

  if (isError || !detail) {
    return (
      <ScreenContainer
        testID="patient-record-detail-screen"
        edges={['left', 'right']}
        isOffline={isOffline}
        showOfflineBanner
      >
        <StateView
          testID="detail-state"
          status="error"
          errorMessage={error?.message ?? 'Không thể tải chi tiết bệnh án.'}
          onRetry={() => {
            refetch().catch(() => undefined);
          }}
        />
      </ScreenContainer>
    );
  }

  const isLocked = isMedicalRecordLockedForPatientEdit(detail.status);
  const statusMeta = getMedicalRecordStatusMeta(detail.status, theme);

  return (
    <ScreenContainer
      testID="patient-record-detail-screen"
      edges={['left', 'right']}
      scrollable={false}
      isOffline={isOffline}
      showOfflineBanner={false}
    >
      <OfflineBanner
        testID="detail-offline-banner"
        isOffline={isOffline}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <View
        testID="detail-summary-card"
        style={[
          styles.summaryCard,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            marginBottom: theme.spacing.sm,
          },
        ]}
      >
        <View style={[styles.summaryInner, { borderRadius: theme.radii.md }]}>
          <View
            style={[
              styles.accentBar,
              { backgroundColor: statusMeta.accentColor },
            ]}
          />
          <View style={[styles.summaryBody, { padding: theme.spacing.md }]}>
            <View style={[styles.summaryHeader, { gap: theme.spacing.sm }]}>
              <Text
                style={[
                  styles.title,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    lineHeight: theme.typography.lineHeight.label,
                    fontWeight: theme.typography.fontWeight.semibold,
                  },
                ]}
              >
                {detail.template_name ?? 'Hồ sơ bệnh án'}
              </Text>
              <MedicalRecordStatusBadge
                status={detail.status}
                testID="detail-status-badge"
              />
            </View>

            <Text
              style={[
                styles.tabularNums,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  marginTop: theme.spacing.xs,
                },
              ]}
            >
              {`Mã: ${detail.id} • Ngày tạo: ${formatMedicalRecordDate(detail.created_at)}`}
            </Text>

            <Text
              style={{
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                marginTop: theme.spacing.xxs,
              }}
            >
              {detail.assigned_doctor_name
                ? `Bác sĩ phụ trách: ${detail.assigned_doctor_name}`
                : 'Chưa có bác sĩ tiếp nhận'}
            </Text>

            {detail.instructions ? (
              <Text
                testID="detail-instructions"
                style={{
                  color: theme.colors.text,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontWeight: theme.typography.fontWeight.medium,
                  marginTop: theme.spacing.xs,
                }}
              >
                {`Chỉ dẫn y tế: ${detail.instructions}`}
              </Text>
            ) : null}

            <View
              style={[
                styles.clinicalActions,
                { gap: theme.spacing.sm, marginTop: theme.spacing.smd },
              ]}
            >
              <LargeButton
                testID="detail-view-lab-btn"
                label="Xét nghiệm"
                variant="outline"
                size="compact"
                onPress={() =>
                  navigation.navigate('PatientLabResult', {
                    medicalRecordId: detail.id,
                  })
                }
                style={styles.clinicalBtn}
              />
              <LargeButton
                testID="detail-view-prescription-btn"
                label="Đơn thuốc"
                variant="outline"
                size="compact"
                onPress={() =>
                  navigation.navigate('PatientPrescription', {
                    medicalRecordId: detail.id,
                  })
                }
                style={styles.clinicalBtn}
              />
            </View>
          </View>
        </View>
      </View>

      {isLocked ? (
        <View
          testID="detail-locked-banner"
          style={[
            styles.noticeBanner,
            {
              backgroundColor: theme.colors.warningSurface,
              borderColor: theme.colors.warningBorder,
              borderRadius: theme.radii.sm,
              padding: theme.spacing.sm,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          <Text
            style={{
              color: theme.colors.warning,
              fontSize: theme.typography.caption,
              lineHeight: theme.typography.lineHeight.caption,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {detail.status === 'completed'
              ? 'Bệnh án đã hoàn tất — chỉ xem, không thể chỉnh sửa câu trả lời.'
              : 'Bệnh án đã hủy — chỉ xem, không thể chỉnh sửa câu trả lời.'}
          </Text>
        </View>
      ) : null}

      <ErrorBanner
        testID="detail-error-banner"
        message={actionError}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {saveSuccessMessage ? (
        <View
          testID="detail-success-banner"
          style={[
            styles.noticeBanner,
            {
              backgroundColor: theme.colors.successSurface,
              borderColor: theme.colors.successBorder,
              borderRadius: theme.radii.sm,
              padding: theme.spacing.sm,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          <Text
            style={{
              color: theme.colors.success,
              fontSize: theme.typography.caption,
              lineHeight: theme.typography.lineHeight.caption,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {saveSuccessMessage}
          </Text>
        </View>
      ) : null}

      {resolvedTemplate ? (
        <DynamicFormWizard
          template={resolvedTemplate}
          role="patient"
          medicalRecordId={detail.id}
          initialAnswers={detail.answers}
          readOnly={isLocked || isOffline}
          isSubmitting={upsertMutation.isPending}
          submitLabel="Cập nhật câu trả lời"
          onSubmit={handleUpsertAnswers}
        />
      ) : (
        <StateView
          testID="detail-template-fallback"
          status="empty"
          emptyTitle="Chưa tải được mẫu biểu mẫu"
          emptyDescription={`Đã lưu ${detail.answers.length} câu trả lời cho hồ sơ này.`}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderWidth: 1,
  },
  summaryInner: {
    flexDirection: 'row',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
  accentBar: {
    width: 3,
  },
  summaryBody: {
    flex: 1,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  clinicalActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  clinicalBtn: {
    flex: 1,
  },
  noticeBanner: {
    borderWidth: 1,
  },
});
