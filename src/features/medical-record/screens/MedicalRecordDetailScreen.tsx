import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { RecordAnswerInput } from '../../../contracts/medicalRecord.contract';
import type { DynamicFormAnswerValue } from '../../../contracts/template.contract';
import { ApiError } from '../../../core/api/apiClient';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  ErrorBanner,
  KeyValueRow,
  LargeButton,
  OfflineBanner,
  ScreenContainer,
  StateView,
  WarmCard,
  formatDisplayDate,
} from '../../../core/ui';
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

  const { detail, isLoading, isError, error, isOffline, refetch } =
    useMedicalRecordDetailCache(medicalRecordId);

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
      if (
        err instanceof ApiError &&
        (err.code === '1005' || err.status === 409)
      ) {
        setActionError(
          'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời (Mã 1005).',
        );
        return;
      }
      setActionError(
        err instanceof Error ? err.message : 'Không thể cập nhật câu trả lời.',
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
        'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời (Mã 1005).',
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
  const hasFollowUpInfo = Boolean(
    detail.follow_up_date ||
      detail.visit_number ||
      detail.next_visit_plan ||
      detail.instructions ||
      detail.exam_id,
  );
  const formattedFollowUpDate = formatDisplayDate(detail.follow_up_date);

  const headerContent = (
    <>
      <OfflineBanner
        testID="detail-offline-banner"
        isOffline={isOffline}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <WarmCard
        testID="detail-summary-card"
        accentColor={statusMeta.accentColor}
        style={{ marginBottom: theme.spacing.sm }}
      >
        <View style={[styles.summaryHeader, { gap: theme.spacing.sm }]}>
          <Text
            style={[
              styles.title,
              {
                color: theme.colors.text,
                fontSize: theme.typography.label,
                lineHeight: theme.typography.lineHeight.label,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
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

        <View style={{ marginTop: theme.spacing.xs }}>
          <KeyValueRow
            label="Mã hồ sơ · Ngày tạo"
            value={`${detail.id} • ${formatMedicalRecordDate(
              detail.created_at,
            )}`}
          />
          <KeyValueRow
            label="Bác sĩ phụ trách"
            value={detail.assigned_doctor_name ?? 'Chưa có bác sĩ tiếp nhận'}
            showDivider={Boolean(detail.instructions)}
          />
        </View>

        {detail.instructions ? (
          <View
            testID="detail-instructions"
            style={[
              styles.instructionsBox,
              {
                backgroundColor: theme.colors.primarySoft,
                borderColor: theme.colors.infoTealBorder,
                borderRadius: theme.radii.sm,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing.xs,
                marginTop: theme.spacing.xs,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.infoTealText,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                fontFamily: theme.typography.fontFamily.medium,
                fontWeight: theme.typography.fontWeight.medium,
              }}
            >
              {`Chỉ dẫn y tế: ${detail.instructions}`}
            </Text>
          </View>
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
            variant="surface"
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
            variant="surface"
            size="compact"
            onPress={() =>
              navigation.navigate('PatientPrescription', {
                medicalRecordId: detail.id,
              })
            }
            style={styles.clinicalBtn}
          />
        </View>
      </WarmCard>

      {hasFollowUpInfo ? (
        <WarmCard
          testID="detail-follow-up-card"
          accentColor={theme.colors.primary}
          style={{ marginBottom: theme.spacing.sm }}
        >
          <View style={[styles.followUpHeader, { gap: theme.spacing.xs }]}>
            <AppIcon
              name="calendar"
              size={theme.icon.md}
              color={theme.colors.primary}
            />
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.label,
                lineHeight: theme.typography.lineHeight.label,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              }}
            >
              Lịch hẹn tái khám & Dặn dò
            </Text>
          </View>

          <View style={{ marginTop: theme.spacing.xs }}>
            {formattedFollowUpDate ? (
              <KeyValueRow
                label="Ngày hẹn tái khám"
                value={formattedFollowUpDate}
              />
            ) : null}
            {detail.visit_number ? (
              <KeyValueRow
                label="Lần khám"
                value={`Lần khám thứ ${detail.visit_number}`}
              />
            ) : null}
            {detail.next_visit_plan ? (
              <KeyValueRow
                label="Kế hoạch lần tới"
                value={detail.next_visit_plan}
                showDivider={Boolean(detail.instructions)}
              />
            ) : null}
          </View>

          {detail.instructions ? (
            <View
              testID="detail-follow-up-instructions"
              style={[
                styles.instructionsBox,
                {
                  backgroundColor: theme.colors.primarySoft,
                  borderColor: theme.colors.infoTealBorder,
                  borderRadius: theme.radii.sm,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xs,
                  marginTop: theme.spacing.xs,
                },
              ]}
            >
              <Text
                style={{
                  color: theme.colors.infoTealText,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontFamily: theme.typography.fontFamily.medium,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {`Dặn dò bác sĩ: ${detail.instructions}`}
              </Text>
            </View>
          ) : null}

          {detail.exam_id ? (
            <LargeButton
              testID="detail-previsit-report-btn"
              label="Gửi báo cáo trước tái khám (B.9)"
              variant="primary"
              size="compact"
              onPress={() =>
                navigation.navigate('PreVisitReport', {
                  examId: detail.exam_id as string,
                  medicalRecordId: detail.id,
                  followUpDate: detail.follow_up_date ?? null,
                })
              }
              style={{ marginTop: theme.spacing.smd }}
            />
          ) : null}
        </WarmCard>
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="detail-locked-banner"
          tone="warn"
          message={
            detail.status === 'completed'
              ? 'Bệnh án đã hoàn tất — chỉ xem, không thể chỉnh sửa câu trả lời.'
              : 'Bệnh án đã hủy — chỉ xem, không thể chỉnh sửa câu trả lời.'
          }
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <ErrorBanner
        testID="detail-error-banner"
        message={actionError}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {saveSuccessMessage ? (
        <AlertBox
          testID="detail-success-banner"
          tone="success"
          message={saveSuccessMessage}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}
    </>
  );

  return (
    <ScreenContainer
      testID="patient-record-detail-screen"
      edges={['left', 'right']}
      scrollable={!resolvedTemplate}
      isOffline={isOffline}
      showOfflineBanner={false}
    >
      {resolvedTemplate ? (
        <DynamicFormWizard
          template={resolvedTemplate}
          role="patient"
          medicalRecordId={detail.id}
          initialAnswers={detail.answers}
          readOnly={isLocked || isOffline}
          isSubmitting={upsertMutation.isPending}
          submitLabel="Cập nhật câu trả lời"
          headerContent={headerContent}
          onSubmit={handleUpsertAnswers}
        />
      ) : (
        <>
          {headerContent}
          <StateView
            testID="detail-template-fallback"
            status="empty"
            emptyTitle="Chưa tải được mẫu biểu mẫu"
            emptyDescription={`Đã lưu ${detail.answers.length} câu trả lời cho hồ sơ này.`}
          />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  followUpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flex: 1,
  },
  instructionsBox: {
    borderWidth: 1,
  },
  clinicalActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  clinicalBtn: {
    flex: 1,
  },
});
