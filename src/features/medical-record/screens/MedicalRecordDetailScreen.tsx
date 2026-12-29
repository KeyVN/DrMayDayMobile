import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { RecordAnswerInput } from '../../../contracts/medicalRecord.contract';
import type {
  DynamicFormAnswerValue,
  Template,
} from '../../../contracts/template.contract';
import { ApiError } from '../../../core/api/apiClient';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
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
import { ACUTE_A_TEMPLATE_FALLBACK } from '../../dynamic-form/templates/acuteATemplateFallback';
import { CHRONIC_B_TEMPLATE_FALLBACK } from '../../dynamic-form/templates/chronicBTemplateFallback';
import { resolveSlideToneForTemplate } from '../../patient-screening/ui';
import {
  getRecordTypeLabel,
  patientRecordRepository,
} from '../api/patientRecordRepository';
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
  template?: Template | null,
): RecordAnswerInput[] {
  const skippedIds = new Set<string>();
  for (const section of template?.sections ?? []) {
    for (const q of section.questions ?? []) {
      if (q.question_type === 'label' || q.question_type === 'image_upload') {
        skippedIds.add(q.id);
      }
    }
  }
  return answers
    .filter(item => !skippedIds.has(item.question_id))
    .map(item => ({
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
  const styles = useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();
  const { medicalRecordId } = route.params;

  const [actionError, setActionError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(
    null,
  );

  const { detail, isLoading, isError, error, isOffline, refetch } =
    useMedicalRecordDetailCache(medicalRecordId);

  const resolvedTemplateId = useMemo(() => {
    if (!detail || detail.template) {
      return '';
    }
    const explicitId = detail.template_id?.trim();
    if (explicitId) {
      return explicitId;
    }
    const normalizedType = (detail.record_type ?? '').trim().toUpperCase();
    if (normalizedType === 'CAP' || normalizedType === 'ACUTE') {
      return ACUTE_A_TEMPLATE_FALLBACK.id;
    }
    if (normalizedType === 'MAN' || normalizedType === 'CHRONIC') {
      return CHRONIC_B_TEMPLATE_FALLBACK.id;
    }
    return '';
  }, [detail]);

  const templateCache = useTemplateCache(resolvedTemplateId);
  const resolvedTemplate = detail?.template ?? templateCache.template;

  const upsertMutation = useMutation({
    mutationFn: (answers: DynamicFormAnswerValue[]) =>
      patientRecordRepository.upsertMedicalRecordAnswers(
        medicalRecordId,
        {
          answers: mapAnswersToUpsert(answers, resolvedTemplate),
        },
        { template: resolvedTemplate },
      ),
    onSuccess: updated => {
      saveRecordDetailToMmkvCache(updated);
      setActionError(null);
      setSaveSuccessMessage('Đã cập nhật câu trả lời bệnh án.');
      queryClient
        .invalidateQueries({
          queryKey: PATIENT_RECORD_QUERY_KEYS.all,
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
          'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời.',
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
        'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời.',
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
  const displayCreatedDate = formatMedicalRecordDate(
    detail.created_at || detail.exam_date,
  );
  const recordTitle =
    detail.template_name?.trim() ||
    getRecordTypeLabel(detail.record_type) ||
    'Hồ sơ bệnh án';

  const headerContent = (
    <>
      <OfflineBanner
        testID="detail-offline-banner"
        isOffline={isOffline}
        style={styles.bannerSpacing}
      />

      <WarmCard
        testID="detail-summary-card"
        accentColor={statusMeta.accentColor}
        style={styles.bannerSpacing}
      >
        <View style={styles.summaryHeader}>
          <Text style={styles.title}>{recordTitle}</Text>
          <MedicalRecordStatusBadge
            status={detail.status}
            testID="detail-status-badge"
          />
        </View>

        <View style={styles.kvGroup}>
          <KeyValueRow
            label={
              displayCreatedDate !== '—' ? 'Mã hồ sơ · Ngày tạo' : 'Mã hồ sơ'
            }
            value={
              displayCreatedDate !== '—'
                ? `${detail.id} • ${displayCreatedDate}`
                : detail.id
            }
          />
          <KeyValueRow
            label="Bác sĩ phụ trách"
            value={detail.assigned_doctor_name ?? 'Chưa có bác sĩ tiếp nhận'}
            showDivider={Boolean(detail.instructions)}
          />
        </View>

        {detail.instructions ? (
          <View testID="detail-instructions" style={styles.instructionsBox}>
            <Text style={styles.instructionsText}>
              {`Chỉ dẫn y tế: ${detail.instructions}`}
            </Text>
          </View>
        ) : null}

        <View style={styles.clinicalActions}>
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
          style={styles.bannerSpacing}
        >
          <View style={styles.followUpHeader}>
            <AppIcon
              name="calendar"
              size={theme.icon.md}
              color={theme.colors.primary}
            />
            <Text style={styles.followUpTitle}>Lịch hẹn tái khám & Dặn dò</Text>
          </View>

          <View style={styles.kvGroup}>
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
              style={styles.instructionsBox}
            >
              <Text style={styles.instructionsText}>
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
              style={styles.preVisitBtn}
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
          style={styles.bannerSpacing}
        />
      ) : null}

      <ErrorBanner
        testID="detail-error-banner"
        message={actionError}
        style={styles.bannerSpacing}
      />

      {saveSuccessMessage ? (
        <AlertBox
          testID="detail-success-banner"
          tone="success"
          message={saveSuccessMessage}
          style={styles.bannerSpacing}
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
          key={`${detail.id}:${resolvedTemplate.id}:${detail.answers.length}`}
          template={resolvedTemplate}
          role="patient"
          slideTone={resolveSlideToneForTemplate(resolvedTemplate)}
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
            emptyTitle="Chưa có biểu mẫu chi tiết"
            emptyDescription={`Đã lưu ${detail.answers.length} câu trả lời cho hồ sơ này.`}
          />
        </>
      )}
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    bannerSpacing: {
      marginBottom: theme.spacing.sm,
    },
    summaryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    followUpHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    followUpTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    title: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    kvGroup: {
      marginTop: theme.spacing.xs,
    },
    instructionsBox: {
      borderWidth: 1,
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.infoTealBorder,
      borderRadius: theme.radii.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    instructionsText: {
      color: theme.colors.infoTealText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
    clinicalActions: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.smd,
    },
    clinicalBtn: {
      flex: 1,
    },
    preVisitBtn: {
      marginTop: theme.spacing.smd,
    },
  });
}
