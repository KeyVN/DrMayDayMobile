import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ClinicalDraftRecord,
  ExamRecord,
  PatientExamHistoryItem,
  UpdateExamPayload,
} from '../../../contracts/doctorClinicalV3.contract';
import type { MedicalRecordStatus } from '../../../contracts/medicalRecord.contract';
import { ApiError } from '../../../core/api/apiClient';
import type {
  DoctorClinicalRouteParams,
  DoctorWorkspaceStackParamList,
} from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import {
  isOfflineReadOnlyMode,
  useNetworkStatus,
} from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  DatePickerField,
  ErrorBanner,
  FormField,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  ToastBanner,
  WarmCard,
} from '../../../core/ui';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getDoctorCaseDetail,
} from '../../doctor/api/doctorCaseDetailRepository';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../api/clinicalCatalogRepository';
import {
  createExam,
  getDoctorClinicalErrorMessage,
  getExamsByRecord,
  getPatientExamHistory,
  updateExam,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorFollowUpScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorFollowUp'
>;

interface FollowUpDraftShape {
  follow_up_date?: string | null;
  visit_summary?: string | null;
  next_visit_plan?: string | null;
  instructions?: string | null;
}

export function isValidIsoDateString(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return false;
  }
  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function formatDisplayDate(iso?: string | null): string {
  if (!iso) {
    return 'Chưa rõ ngày';
  }
  const datePart = iso.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return iso;
}

function buildCompletedSteps(
  draft: ClinicalDraftRecord | null,
): ClinicalStepRouteName[] {
  const sections = draft?.sections ?? {};
  const map: Array<[string, ClinicalStepRouteName]> = [
    ['group1_storage', 'DoctorClinicalRecordHub'],
    ['wheal', 'DoctorWheal'],
    ['angioedema', 'DoctorAngioedema'],
    ['history', 'DoctorHistory'],
    ['physicalExam', 'DoctorPhysicalExam'],
    ['labs', 'DoctorLabs'],
    ['cindu', 'DoctorCinduTest'],
    ['diagnosis', 'DoctorDiagnosis'],
    ['treatment', 'DoctorTreatment'],
    ['photos', 'DoctorPhotos'],
    ['followUp', 'DoctorFollowUp'],
  ];
  return map
    .filter(([key]) => Boolean(sections[key]))
    .map(([, route]) => route);
}

/**
 * Doctor Follow-up & Visit Summary Screen (`#followup` in V3 mockup).
 * Captures `follow_up_date`, `visit_summary`, `next_visit_plan`, `instructions`
 * via `examRepository.updateExam`, persists `'followUp'` draft, and renders
 * patient visit history timeline via `getPatientExamHistory`.
 */
export function DoctorFollowUpScreen({
  route,
  navigation,
}: DoctorFollowUpScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const currentDoctorId = useSessionStore(state => state.user?.id ?? null);
  const {
    medicalRecordId,
    patientId: routePatientId,
    examId: routeExamId,
    assignedDoctorId: routeAssignedDoctorId,
  } = route.params;

  const [draftState, setDraftState] = useState<ClinicalDraftRecord | null>(() =>
    clinicalDraftStore.getDraft(medicalRecordId),
  );
  const [followUpDate, setFollowUpDate] = useState<string>('');
  const [visitSummary, setVisitSummary] = useState<string>('');
  const [nextVisitPlan, setNextVisitPlan] = useState<string>('');
  const [instructions, setInstructions] = useState<string>('');
  const [dateError, setDateError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
    queryFn: async () => {
      try {
        return await getDoctorCaseDetail(medicalRecordId);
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

  const examsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
    queryFn: () => getExamsByRecord(medicalRecordId),
  });

  const exams: ExamRecord[] = useMemo(
    () => examsQuery.data ?? [],
    [examsQuery.data],
  );
  const activeExam = useMemo(() => {
    if (routeExamId) {
      const matched = exams.find(e => e.exam_id === routeExamId);
      if (matched) {
        return matched;
      }
    }
    return [...exams].sort(
      (a, b) => (b.visit_number ?? 0) - (a.visit_number ?? 0),
    )[0];
  }, [exams, routeExamId]);

  const detail = detailQuery.data;
  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';
  const activeExamId = activeExam?.exam_id ?? routeExamId;
  const recordType = activeExam?.record_type ?? 'MAN';

  const historyQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.patientExamHistory(resolvedPatientId),
    queryFn: () => getPatientExamHistory(resolvedPatientId),
    enabled: Boolean(resolvedPatientId),
  });

  useEffect(() => {
    const hydrateToken = `${medicalRecordId}:${activeExam?.exam_id ?? 'none'}`;
    if (hydratedKey === hydrateToken) {
      return;
    }
    if (examsQuery.isLoading) {
      return;
    }
    setHydratedKey(hydrateToken);

    const existingDraft = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(existingDraft);
    const followUpDraft = existingDraft?.sections?.followUp as
      | FollowUpDraftShape
      | undefined;

    setFollowUpDate(
      followUpDraft?.follow_up_date ?? activeExam?.follow_up_date ?? '',
    );
    setVisitSummary(
      followUpDraft?.visit_summary ?? activeExam?.visit_summary ?? '',
    );
    setNextVisitPlan(
      followUpDraft?.next_visit_plan ?? activeExam?.next_visit_plan ?? '',
    );
    setInstructions(
      followUpDraft?.instructions ??
        activeExam?.instructions ??
        detail?.instructions ??
        '',
    );
  }, [
    medicalRecordId,
    activeExam,
    detail?.instructions,
    examsQuery.isLoading,
    hydratedKey,
  ]);

  const resolvedStatus: MedicalRecordStatus =
    detail?.status ?? (activeExam ? 'in_progress' : 'pending');
  const resolvedAssignedDoctorId =
    detail?.assigned_doctor_id ?? routeAssignedDoctorId ?? null;
  const isOtherDoctorAssigned = Boolean(
    resolvedAssignedDoctorId &&
      currentDoctorId &&
      resolvedAssignedDoctorId !== currentDoctorId,
  );
  const isLocked =
    resolvedStatus === 'completed' || resolvedStatus === 'cancelled';
  const isEditBlocked = isLocked || isOtherDoctorAssigned;

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  useEffect(() => {
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    return clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
  }, [medicalRecordId]);

  const buildPayload = (): UpdateExamPayload => ({
    follow_up_date: followUpDate.trim() || null,
    visit_summary: visitSummary.trim() || null,
    next_visit_plan: nextVisitPlan.trim() || null,
    instructions: instructions.trim() || null,
  });

  const saveDraft = (syncState: 'synced' | 'local_draft' | 'sync_error') => {
    const nextDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'followUp',
      {
        ...buildPayload(),
        examId: activeExamId ?? null,
      },
      { syncState },
    );
    setDraftState(nextDraft);
  };

  const saveMutation = useMutation({
    mutationFn: async (input: {
      payload: UpdateExamPayload;
      navigateNext: boolean;
    }) => {
      if (activeExamId) {
        return updateExam(activeExamId, input.payload);
      }
      return createExam({
        record_id: medicalRecordId,
        ...input.payload,
      });
    },
    onSuccess: (_saved, variables) => {
      setActionError(null);
      clinicalDraftStore.removePendingOp(medicalRecordId, 'followup:exam');
      const remaining = clinicalDraftStore.getPendingOps(medicalRecordId);
      saveDraft(remaining.length > 0 ? 'local_draft' : 'synced');
      setToastMessage('Đã lưu thông tin hẹn khám & tóm tắt.');
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      });
      if (resolvedPatientId) {
        queryClient.invalidateQueries({
          queryKey:
            DOCTOR_CLINICAL_QUERY_KEYS.patientExamHistory(resolvedPatientId),
        });
      }
      if (variables.navigateNext) {
        navigation.navigate('DoctorRecordReviewSign', forwardParams);
      }
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      saveDraft('sync_error');
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'followup:exam',
          type: 'update_exam',
          examId: activeExamId ?? null,
          payload: variables.payload as Record<string, unknown>,
        },
        { syncState: 'sync_error', errorMessage: msg },
      );
      setDraftState(errored);
    },
  });

  const handleSaveOrContinue = (navigateNext: boolean) => {
    const trimmedDate = followUpDate.trim();
    if (trimmedDate.length > 0 && !isValidIsoDateString(trimmedDate)) {
      setDateError('Ngày hẹn tái khám phải có định dạng YYYY-MM-DD hợp lệ.');
      return;
    }
    setDateError(null);
    setActionError(null);

    if (isEditBlocked) {
      if (navigateNext) {
        navigation.navigate('DoctorRecordReviewSign', forwardParams);
      }
      return;
    }

    const payload = buildPayload();
    const effectiveOffline = isOffline || isOfflineReadOnlyMode();
    if (effectiveOffline) {
      saveDraft('local_draft');
      const queued = clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
        opKey: 'followup:exam',
        type: 'update_exam',
        examId: activeExamId ?? null,
        payload: payload as Record<string, unknown>,
      });
      setDraftState(queued);
      setToastMessage(
        'Đang ngoại tuyến — đã lưu nháp hẹn khám cục bộ (local_draft).',
      );
      if (navigateNext) {
        navigation.navigate('DoctorRecordReviewSign', forwardParams);
      }
      return;
    }

    saveDraft('local_draft');
    saveMutation.mutate({
      payload,
      navigateNext,
    });
  };

  const sortedHistory = useMemo<PatientExamHistoryItem[]>(() => {
    const list = historyQuery.data ?? [];
    return [...list].sort((a, b) => {
      const dateCmp = (b.exam_date ?? '').localeCompare(a.exam_date ?? '');
      if (dateCmp !== 0) {
        return dateCmp;
      }
      return (b.visit_number ?? 0) - (a.visit_number ?? 0);
    });
  }, [historyQuery.data]);

  const patientName =
    detail?.patient_name ??
    (resolvedPatientId ? `Bệnh nhân ${resolvedPatientId}` : 'Bệnh nhân');
  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  if (examsQuery.isLoading && exams.length === 0) {
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-follow-up-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải thông tin hẹn khám..."
          testID="followup-loading"
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-follow-up-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="followup-patient-strip"
        medicalRecordId={medicalRecordId}
        examId={activeExamId}
        patientName={patientName}
        patientCode={resolvedPatientId ? `BN-${resolvedPatientId}` : null}
        visitLabel={visitLabel}
        draftRecord={draftState}
        isOffline={isOffline}
        disableAutoSync={isEditBlocked}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <ClinicalStepNavBar
        testID="followup-step-nav"
        currentStep="DoctorFollowUp"
        completedSteps={buildCompletedSteps(draftState)}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorFollowUp') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="followup-toast"
          visible
          message={toastMessage}
          tone={isOffline ? 'ink' : 'success'}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="followup-error-banner"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isEditBlocked ? (
        <AlertBox
          testID="followup-readonly-guard"
          tone={isOtherDoctorAssigned ? 'red' : 'info'}
          title={
            isOtherDoctorAssigned
              ? 'Không có quyền chỉnh sửa (1009)'
              : 'Hồ sơ chỉ đọc (1010)'
          }
          message={
            isOtherDoctorAssigned
              ? 'Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật thông tin hẹn khám.'
              : 'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa.'
          }
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <WarmCard style={{ marginBottom: theme.spacing.sm }}>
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
          Hẹn khám lại
        </Text>
        <DatePickerField
          testID="followup-date-input"
          label="Ngày hẹn"
          clearable
          value={followUpDate}
          onChange={text => {
            setFollowUpDate(text);
            if (dateError) {
              setDateError(null);
            }
          }}
          errorMessage={dateError}
          editable={!isEditBlocked}
        />
      </WarmCard>

      <WarmCard style={{ marginBottom: theme.spacing.sm }}>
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
          Tóm tắt sơ bộ buổi khám
        </Text>
        <FormField
          testID="followup-summary-input"
          label="Tóm tắt buổi khám"
          multiline
          numberOfLines={3}
          value={visitSummary}
          onChangeText={setVisitSummary}
          editable={!isEditBlocked}
          style={styles.multilineInput}
        />
      </WarmCard>

      <WarmCard style={{ marginBottom: theme.spacing.sm }}>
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
          Hướng xử trí lần sau
        </Text>
        <FormField
          testID="followup-next-plan-input"
          label="Kế hoạch lần khám tới"
          multiline
          numberOfLines={3}
          value={nextVisitPlan}
          onChangeText={setNextVisitPlan}
          editable={!isEditBlocked}
          style={styles.multilineInput}
        />
      </WarmCard>

      <WarmCard style={{ marginBottom: theme.spacing.md }}>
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
          Dặn dò bệnh nhân
        </Text>
        <FormField
          testID="followup-instructions-input"
          label="Lời dặn cho bệnh nhân"
          placeholder="Theo dõi triệu chứng hằng ngày, dùng thuốc đúng chỉ định..."
          helperText="Nội dung này có thể được hiển thị lại cho bệnh nhân."
          multiline
          numberOfLines={3}
          value={instructions}
          onChangeText={setInstructions}
          editable={!isEditBlocked}
          style={styles.multilineInput}
        />
      </WarmCard>

      <View
        testID="followup-history-section"
        style={{ marginBottom: theme.spacing.md }}
      >
        <SectionHeader
          title="Lịch sử khám"
          rightAccessory={
            <StatusBadge label={`${sortedHistory.length} lần`} tone="neutral" />
          }
          style={{ marginBottom: theme.spacing.xs }}
        />

        {sortedHistory.length === 0 ? (
          <WarmCard variant="subtle">
            <Text
              style={[
                styles.emptyHistoryText,
                { color: theme.colors.textMuted },
              ]}
            >
              Chưa có lịch sử các lần khám trước.
            </Text>
          </WarmCard>
        ) : (
          sortedHistory.map(item => {
            const titleText =
              item.visit_number && item.visit_number > 1
                ? `Tái khám #${item.visit_number}`
                : 'Khám lần đầu';
            const metaText = item.follow_up_date
              ? `Hẹn tái khám: ${formatDisplayDate(item.follow_up_date)}`
              : item.exam_session_type === 'TAI_KHAM'
              ? 'Tái khám định kỳ'
              : 'Phiên khám lâm sàng';

            return (
              <View
                key={`${item.record_id}-${item.exam_id}`}
                testID={`followup-history-item-${item.exam_id}`}
                style={[
                  styles.visitRow,
                  { borderLeftColor: theme.colors.primary },
                ]}
              >
                <View
                  style={[
                    styles.visitDot,
                    { backgroundColor: theme.colors.primary },
                  ]}
                />
                <View style={styles.visitHeader}>
                  <Text
                    style={[
                      styles.visitDateText,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    {formatDisplayDate(item.exam_date)}
                  </Text>
                  <StatusBadge label={item.record_type} tone="teal" />
                </View>
                <Text
                  style={[
                    styles.visitTitle,
                    {
                      color: theme.colors.text,
                      fontFamily: theme.typography.fontFamily.bold,
                      fontWeight: theme.typography.fontWeight.bold,
                    },
                  ]}
                >
                  {titleText}
                </Text>
                <Text
                  style={[
                    styles.visitMetaText,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {metaText}
                </Text>
              </View>
            );
          })
        )}
      </View>

      {!isEditBlocked ? (
        <LargeButton
          testID="followup-save-button"
          label="Lưu nháp / cập nhật hẹn khám"
          variant="surface"
          size="compact"
          loading={saveMutation.isPending}
          disabled={saveMutation.isPending}
          onPress={() => handleSaveOrContinue(false)}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <LargeButton
        testID="followup-next-button"
        label="Xem tóm tắt trước khi ký"
        variant="primary"
        loading={saveMutation.isPending}
        disabled={saveMutation.isPending}
        onPress={() => handleSaveOrContinue(true)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    fontSize: 15,
    marginBottom: 10,
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  visitRow: {
    borderLeftWidth: 2,
    paddingLeft: 15,
    paddingBottom: 16,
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
  visitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  visitTitle: {
    fontSize: 14,
    marginBottom: 2,
  },
  emptyHistoryText: {
    fontSize: 13,
  },
  visitDateText: {
    fontSize: 11,
  },
  visitMetaText: {
    fontSize: 12,
  },
});
