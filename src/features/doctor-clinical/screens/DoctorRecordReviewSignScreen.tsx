import React, {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PrescriptionRecord } from '../../../contracts/clinical.contract';
import type {
  AcuteDiagnosis,
  ChronicDiagnosis,
  ClinicalDraftRecord,
  ClinicalRecordType,
  DoctorSignAuditReceipt,
  ExamRecord,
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
  AppIcon,
  ErrorBanner,
  FormField,
  KeyValueRow,
  LargeButton,
  ScreenContainer,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import { KeyboardScrollContext } from '../../../core/ui/useKeyboardAvoidance';
import {
  clinicalQueryKeys,
  getPrescriptions,
} from '../../clinical/api/clinicalRepository';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getDoctorCaseDetail,
} from '../../doctor/api/doctorCaseDetailRepository';
import { getUas7History, UAS7_QUERY_KEYS } from '../../uas7/api/uas7Repository';
import { calculateSevenDayTotal } from '../../uas7/utils/uas7Calculator';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import { doctorSignAdapter } from '../adapters/doctorSignAdapter';
import { promsLocalAdapter } from '../adapters/promsLocalAdapter';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../api/clinicalCatalogRepository';
import {
  getDoctorClinicalErrorMessage,
  getExamProms,
  getExamsByRecord,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { PatientStrip } from '../components/PatientStrip';

export type SignWorkflowStep = 'summary' | 'sign' | 'done';

export interface DoctorRecordReviewSignScreenProps
  extends NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorRecordReviewSign'
  > {
  /**
   * Optional expected 4-digit PIN (Assumption UX verification seam).
   */
  expectedPin?: string;
}

function formatDisplayDate(iso?: string | null): string {
  if (!iso) {
    return 'Chưa hẹn';
  }
  const datePart = iso.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return iso;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) {
    return '—';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  const hh = String(parsed.getHours()).padStart(2, '0');
  const min = String(parsed.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} · ${hh}:${min}`;
}

function computeGroupCompletion(
  recordType: ClinicalRecordType,
  draft: ClinicalDraftRecord | null,
  activeExam: ExamRecord | undefined,
  prescriptionsCount: number,
): { done: number; total: number } {
  const sections = draft?.sections ?? {};
  const hasGroup1 =
    Boolean(sections.group1_storage) ||
    activeExam?.serum_sample_collected !== undefined;
  const hasGroup2 =
    Boolean(sections.group2_orientation) ||
    Boolean(sections.wheal) ||
    Boolean(sections.angioedema) ||
    Boolean(activeExam?.clinical_findings);
  const hasHistory =
    Boolean(sections.history) ||
    Boolean(sections.selfHistory) ||
    Boolean(sections.allergyContext);
  const hasPhysical = Boolean(sections.physicalExam);
  const hasLabs = Boolean(sections.labs);
  const hasCindu = Boolean(sections.cindu);
  const hasDiagnosis = Boolean(sections.diagnosis);
  const hasTreatment = Boolean(sections.treatment) || prescriptionsCount > 0;
  const hasFollowUp =
    Boolean(sections.followUp) || Boolean(activeExam?.follow_up_date);

  if (recordType === 'CAP') {
    const done = [
      hasGroup1,
      hasGroup2,
      hasHistory,
      hasPhysical,
      hasLabs,
      hasDiagnosis,
      hasTreatment,
      hasFollowUp,
    ].filter(Boolean).length;
    return { done, total: 8 };
  }

  const done = [
    hasGroup1,
    hasGroup2,
    hasHistory,
    hasPhysical,
    hasLabs,
    hasCindu,
    hasDiagnosis,
    hasTreatment,
    hasFollowUp,
  ].filter(Boolean).length;
  return { done, total: 9 };
}

function summarizeDiagnosis(
  draft: ClinicalDraftRecord | null,
  recordType: ClinicalRecordType,
): { title: string; subtitle: string } {
  const diag = draft?.sections?.diagnosis as
    | (Partial<ChronicDiagnosis> &
        Partial<AcuteDiagnosis> & { summary?: string })
    | undefined;
  if (!diag) {
    return {
      title:
        recordType === 'CAP'
          ? 'Mày đay cấp tính (CAP)'
          : 'Chưa ghi nhận chẩn đoán',
      subtitle: 'Có thể quay lại bước Chẩn đoán để xác nhận chi tiết.',
    };
  }
  const acuteLabels: string[] = [];
  if (diag.diagnosed_anaphylactic_shock) {
    acuteLabels.push('Sốc phản vệ');
  }
  if (diag.diagnosed_anaphylaxis) {
    acuteLabels.push('Phản vệ');
  }
  if (diag.diagnosed_severe_acute_urticaria) {
    acuteLabels.push('Mày đay cấp nặng');
  }
  if (diag.diagnosed_common_acute_urticaria) {
    acuteLabels.push('Mày đay cấp thông thường');
  }
  const acuteTitle = acuteLabels.length > 0 ? acuteLabels.join(' · ') : null;
  const title =
    diag.primary_diagnosis ||
    acuteTitle ||
    diag.summary ||
    (recordType === 'CAP' ? 'Mày đay cấp tính (CAP)' : 'Chẩn đoán lâm sàng');

  const details: string[] = [];
  if (diag.csu_subtype) {
    details.push(diag.csu_subtype);
  }
  if (diag.dermographism) {
    details.push('Da vẽ nổi');
  }
  if (diag.cold_urticaria) {
    details.push('Mày đay do lạnh');
  }
  if (diag.cholinergic_urticaria) {
    details.push('Cholinergic');
  }
  if (diag.adrenergic_urticaria) {
    details.push('Adrenergic');
  }
  if (diag.aquagenic_urticaria) {
    details.push('Do nước');
  }
  if (diag.solar_urticaria) {
    details.push('Do ánh sáng');
  }
  if (diag.other_inducible_urticaria) {
    details.push(diag.other_inducible_urticaria_details || 'CIndU khác');
  }
  if (diag.suspected_trigger_name) {
    details.push(`Yếu tố nghi ngờ: ${diag.suspected_trigger_name}`);
  }
  return {
    title,
    subtitle: details.join(' · ') || 'Đã xác nhận chẩn đoán lâm sàng',
  };
}

function summarizeTreatment(
  prescriptions: ReadonlyArray<PrescriptionRecord>,
  draft: ClinicalDraftRecord | null,
): string {
  const firstItems = prescriptions.flatMap(rx => rx.items);
  if (firstItems.length > 0) {
    return firstItems
      .slice(0, 3)
      .map(
        item =>
          `${item.medicine_name} ${item.dosage} · ${item.frequency} · ${item.duration}`,
      )
      .join('\n');
  }
  const txDraft = draft?.sections?.treatment as
    | {
        summary?: string;
        note?: string;
        prescription_count?: number;
        selected_group?: string | null;
        stop_enabled?: boolean;
        stop_instructions?: Array<{ thuoc_can_ngung?: string }>;
        is_local_draft?: boolean;
      }
    | undefined;
  if (txDraft?.summary || txDraft?.note) {
    return txDraft.summary ?? txDraft.note ?? '';
  }
  if (txDraft) {
    const parts: string[] = [];
    if (
      typeof txDraft.prescription_count === 'number' &&
      txDraft.prescription_count > 0
    ) {
      parts.push(`Đã ghi ${txDraft.prescription_count} đơn điều trị`);
    }
    if (txDraft.selected_group) {
      parts.push(`Nhóm: ${txDraft.selected_group}`);
    }
    if (txDraft.stop_enabled) {
      const stopCount = txDraft.stop_instructions?.length ?? 0;
      parts.push(
        stopCount > 0
          ? `Chỉ dẫn ngừng ${stopCount} thuốc trước lần khám sau`
          : 'Có chỉ dẫn ngừng thuốc trước lần khám sau',
      );
    }
    if (txDraft.is_local_draft) {
      parts.push('(nháp cục bộ)');
    }
    if (parts.length > 0) {
      return parts.join(' · ');
    }
  }
  return 'Chưa có đơn thuốc được kê.';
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

function navigateToWorkspaceRoute(
  navigation: DoctorRecordReviewSignScreenProps['navigation'],
  screen: 'DoctorHome' | 'DoctorPreExamSummary',
  params?: DoctorClinicalRouteParams,
): void {
  const selfRoutes = navigation.getState?.()?.routeNames;
  if (!selfRoutes || selfRoutes.includes(screen)) {
    if (screen === 'DoctorHome') {
      navigation.navigate('DoctorHome');
    } else if (params) {
      navigation.navigate('DoctorPreExamSummary', params);
    }
    return;
  }
  const parent = navigation.getParent?.();
  if (parent) {
    (parent as { navigate: (routeName: string, p: unknown) => void }).navigate(
      'DoctorTabs',
      {
        screen: 'DoctorWorkspaceTab',
        params: params ? { screen, params } : { screen },
      },
    );
    return;
  }
  if (screen === 'DoctorHome') {
    navigation.navigate('DoctorHome');
  } else if (params) {
    navigation.navigate('DoctorPreExamSummary', params);
  }
}

interface PinDigitInputProps extends TextInputProps {
  inputRef: (el: ComponentRef<typeof TextInput> | null) => void;
}

function PinDigitInput({
  inputRef,
  onFocus,
  onBlur,
  ...rest
}: PinDigitInputProps): React.JSX.Element {
  const localRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const keyboardScroll = useContext(KeyboardScrollContext);

  return (
    <TextInput
      {...rest}
      ref={el => {
        localRef.current = el;
        inputRef(el);
      }}
      onFocus={event => {
        keyboardScroll.registerFocusedNode(localRef.current);
        onFocus?.(event);
      }}
      onBlur={event => {
        keyboardScroll.unregisterFocusedNode(localRef.current);
        onBlur?.(event);
      }}
    />
  );
}

/**
 * 3-step state-machine screen (`summary` -> `sign` -> `done`) for final clinical
 * review, 4-digit PIN verification, and closing a medical record via `doctorSignAdapter`.
 */
export function DoctorRecordReviewSignScreen({
  route,
  navigation,
  expectedPin,
}: DoctorRecordReviewSignScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);
  const currentDoctorId = sessionUser?.id ?? null;
  const {
    medicalRecordId,
    patientId: routePatientId,
    examId: routeExamId,
    assignedDoctorId: routeAssignedDoctorId,
  } = route.params;

  const [existingReceipt, setExistingReceipt] =
    useState<DoctorSignAuditReceipt | null>(() =>
      doctorSignAdapter.getAuditReceipt(medicalRecordId),
    );
  const [draftRecord, setDraftRecord] = useState<ClinicalDraftRecord | null>(
    () => clinicalDraftStore.getDraft(medicalRecordId),
  );

  useEffect(() => {
    const syncLocalState = () => {
      setExistingReceipt(doctorSignAdapter.getAuditReceipt(medicalRecordId));
      setDraftRecord(clinicalDraftStore.getDraft(medicalRecordId));
    };
    syncLocalState();
    const unsubscribeStore = clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftRecord(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
    const unsubscribeFocus = navigation.addListener?.('focus', syncLocalState);
    return () => {
      unsubscribeStore();
      unsubscribeFocus?.();
    };
  }, [medicalRecordId, navigation]);

  const [step, setStep] = useState<SignWorkflowStep>('summary');
  const [signedReceipt, setSignedReceipt] =
    useState<DoctorSignAuditReceipt | null>(existingReceipt);
  const [doctorName, setDoctorName] = useState<string>(
    sessionUser?.fullName ?? existingReceipt?.doctorName ?? '',
  );
  const [practiceLicenseCode, setPracticeLicenseCode] = useState<string>(
    existingReceipt?.practiceLicenseCode ?? '',
  );
  const [signatureData, setSignatureData] = useState<string | null>(
    existingReceipt?.signatureData ?? null,
  );
  const [pinDigits, setPinDigits] = useState<[string, string, string, string]>([
    '',
    '',
    '',
    '',
  ]);
  const [signError, setSignError] = useState<string | null>(null);
  const pinRefs = useRef<Array<ComponentRef<typeof TextInput> | null>>([
    null,
    null,
    null,
    null,
  ]);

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

  const prescriptionsQuery = useQuery({
    queryKey: clinicalQueryKeys.prescriptions(medicalRecordId),
    queryFn: async () => {
      try {
        return await getPrescriptions(medicalRecordId);
      } catch {
        return [];
      }
    },
  });

  const uas7Query = useQuery({
    queryKey: UAS7_QUERY_KEYS.history({
      patient_id: routePatientId,
      medical_record_id: medicalRecordId,
    }),
    queryFn: async () => {
      try {
        return await getUas7History({
          patient_id: routePatientId,
          medical_record_id: medicalRecordId,
        });
      } catch {
        return [];
      }
    },
  });

  const detail = detailQuery.data;
  const exams = useMemo(() => examsQuery.data ?? [], [examsQuery.data]);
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

  useEffect(() => {
    if (
      !doctorName &&
      (sessionUser?.fullName || detail?.assigned_doctor_name)
    ) {
      setDoctorName(
        sessionUser?.fullName ?? detail?.assigned_doctor_name ?? '',
      );
    }
  }, [detail?.assigned_doctor_name, doctorName, sessionUser?.fullName]);

  useEffect(() => {
    if (detail?.status === 'completed' && existingReceipt) {
      setSignedReceipt(existingReceipt);
      setStep('done');
    }
  }, [detail?.status, existingReceipt]);

  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';
  const activeExamId = activeExam?.exam_id ?? routeExamId;
  const recordType: ClinicalRecordType =
    activeExam?.record_type ??
    (detail?.template_name?.toLowerCase().includes('cấp') ? 'CAP' : 'MAN');

  const promsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examProms(activeExamId ?? ''),
    queryFn: () => getExamProms(activeExamId!),
    enabled: Boolean(activeExamId) && recordType === 'MAN',
  });

  useEffect(() => {
    if (!promsQuery.data) {
      return;
    }
    promsLocalAdapter.syncFromBackend(medicalRecordId, promsQuery.data);
  }, [medicalRecordId, promsQuery.data]);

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

  const followUpDraft = draftRecord?.sections?.followUp as
    | { follow_up_date?: string | null; instructions?: string | null }
    | undefined;
  const followUpDate =
    followUpDraft?.follow_up_date ?? activeExam?.follow_up_date ?? null;
  const finalInstructions =
    followUpDraft?.instructions ??
    activeExam?.instructions ??
    detail?.instructions ??
    null;

  const prescriptions = prescriptionsQuery.data ?? [];
  const localProms = promsLocalAdapter.getScores(medicalRecordId, activeExamId);
  const hasBackendProms = Boolean(
    promsQuery.data &&
      (promsQuery.data.uct_score != null ||
        promsQuery.data.aect_score != null ||
        promsQuery.data.dlqi_score != null ||
        promsQuery.data.cu_q2ol_score != null),
  );
  const hasPendingPromsOp = clinicalDraftStore
    .getPendingOps(medicalRecordId)
    .some(
      op =>
        op.type === 'upsert_proms' &&
        (!op.examId || op.examId === activeExamId),
    );
  const promsScores =
    hasBackendProms && !hasPendingPromsOp
      ? {
          uct: promsQuery.data?.uct_score ?? localProms?.uct ?? null,
          aect: promsQuery.data?.aect_score ?? localProms?.aect ?? null,
          dlqi: promsQuery.data?.dlqi_score ?? localProms?.dlqi ?? null,
          cuQ2ol: promsQuery.data?.cu_q2ol_score ?? localProms?.cuQ2ol ?? null,
        }
      : localProms;
  const uas7Score = useMemo(() => {
    const entries = uas7Query.data ?? [];
    if (entries.length === 0) {
      return null;
    }
    return calculateSevenDayTotal(entries);
  }, [uas7Query.data]);

  const diagnosisSummary = summarizeDiagnosis(draftRecord, recordType);
  const treatmentSummary = summarizeTreatment(prescriptions, draftRecord);
  const groupCompletion = computeGroupCompletion(
    recordType,
    draftRecord,
    activeExam,
    prescriptions.length,
  );

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  const signMutation = useMutation({
    mutationFn: async () => {
      if (!signatureData) {
        throw new Error('Vui lòng chạm vào vùng chữ ký để xác nhận.');
      }
      const pinValue = pinDigits.join('');
      return doctorSignAdapter.signAndCloseRecord({
        medicalRecordId,
        doctorId: currentDoctorId,
        doctorName,
        practiceLicenseCode,
        signatureData,
        pin: pinValue,
        expectedPin,
        instructions: finalInstructions,
      });
    },
    onSuccess: receipt => {
      setSignError(null);
      setSignedReceipt(receipt);
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
      });
      setStep('done');
    },
    onError: error => {
      setSignError(getDoctorClinicalErrorMessage(error));
    },
  });

  const handlePinDigitChange = (index: number, rawText: string) => {
    const digitsOnly = rawText.replace(/\D/g, '');
    if (index === 0 && digitsOnly.length === 4) {
      setPinDigits([
        digitsOnly[0],
        digitsOnly[1],
        digitsOnly[2],
        digitsOnly[3],
      ]);
      return;
    }
    const char = digitsOnly.slice(-1);
    setPinDigits(prev => {
      const next: [string, string, string, string] = [...prev] as [
        string,
        string,
        string,
        string,
      ];
      next[index] = char;
      return next;
    });
    if (char && index < 3) {
      pinRefs.current[index + 1]?.focus?.();
    }
  };

  const patientName =
    detail?.patient_name ??
    (resolvedPatientId ? `Bệnh nhân ${resolvedPatientId}` : 'Bệnh nhân');
  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  if (detailQuery.isLoading && !detail) {
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-record-review-sign-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tổng hợp dữ liệu bệnh án..."
          testID="review-sign-loading"
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-record-review-sign-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="review-sign-patient-strip"
        medicalRecordId={medicalRecordId}
        examId={activeExamId}
        patientName={patientName}
        patientCode={resolvedPatientId ? `BN-${resolvedPatientId}` : null}
        visitLabel={visitLabel}
        draftRecord={draftRecord}
        isOffline={isOffline}
        disableAutoSync={
          isLocked || isOtherDoctorAssigned || resolvedStatus === 'pending'
        }
        rightAccessory={
          <StatusBadge
            testID="review-sign-status-badge"
            label={
              step === 'done' || resolvedStatus === 'completed'
                ? 'Đã hoàn tất'
                : 'Chờ ký'
            }
            tone={
              step === 'done' || resolvedStatus === 'completed' ? 'ok' : 'wait'
            }
          />
        }
        style={{ marginBottom: theme.spacing.sm }}
      />

      <ClinicalStepNavBar
        testID="review-sign-step-nav"
        currentStep="DoctorRecordReviewSign"
        completedSteps={buildCompletedSteps(draftRecord)}
        recordType={recordType}
        onSelectStep={navStep => {
          if (navStep.routeName !== 'DoctorRecordReviewSign') {
            navigation.navigate(navStep.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {step === 'summary' ? (
        <View testID="review-sign-step-summary">
          {isOtherDoctorAssigned ? (
            <AlertBox
              testID="summary-guard-1009"
              tone="red"
              title="Không có quyền ký hồ sơ (1009)"
              message="Chỉ bác sĩ phụ trách hồ sơ mới được phép ký và đóng bệnh án."
              style={{ marginBottom: theme.spacing.sm }}
            />
          ) : null}

          {isLocked ? (
            <AlertBox
              testID="summary-guard-1010"
              tone="info"
              title="Hồ sơ đã khóa (1010)"
              message="Hồ sơ này đã hoàn tất hoặc đã hủy, không thể ký lại."
              style={{ marginBottom: theme.spacing.sm }}
            />
          ) : null}

          <WarmCard
            testID="summary-diagnosis-card"
            style={{ marginBottom: theme.spacing.sm }}
          >
            <Text
              style={[styles.cardEyebrow, { color: theme.colors.textMuted }]}
            >
              Chẩn đoán
            </Text>
            <Text
              style={[
                styles.cardHeadline,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              {diagnosisSummary.title}
            </Text>
            <Text
              style={[styles.cardSubText, { color: theme.colors.textMuted }]}
            >
              {diagnosisSummary.subtitle}
            </Text>
          </WarmCard>

          <WarmCard
            testID="summary-treatment-card"
            style={{ marginBottom: theme.spacing.sm }}
          >
            <Text
              style={[styles.cardEyebrow, { color: theme.colors.textMuted }]}
            >
              Điều trị
            </Text>
            <Text style={[styles.cardBodyText, { color: theme.colors.text }]}>
              {treatmentSummary}
            </Text>
          </WarmCard>

          <WarmCard
            testID="summary-followup-card"
            style={{ marginBottom: theme.spacing.sm }}
          >
            <Text
              style={[styles.cardEyebrow, { color: theme.colors.textMuted }]}
            >
              Theo dõi
            </Text>
            <Text style={[styles.cardSubText, { color: theme.colors.text }]}>
              {`UAS7 ${uas7Score ?? '—'} · UCT ${
                promsScores?.uct ?? '—'
              } · tái khám ${formatDisplayDate(followUpDate)}`}
            </Text>
          </WarmCard>

          <AlertBox
            testID="summary-completion-alert"
            tone={
              groupCompletion.done === groupCompletion.total ? 'info' : 'warn'
            }
            message={
              groupCompletion.done === groupCompletion.total
                ? `${groupCompletion.done}/${groupCompletion.total} nhóm bắt buộc đã hoàn tất. Không còn trường bắt buộc bị thiếu.`
                : `${groupCompletion.done}/${groupCompletion.total} nhóm đã hoàn tất. Một số nhóm không bắt buộc còn trống — bạn vẫn có thể tiếp tục ký nếu đã kiểm tra đủ lâm sàng.`
            }
            style={{ marginBottom: theme.spacing.md }}
          />

          <View style={styles.ctaRow}>
            <LargeButton
              testID="summary-edit-button"
              label="Sửa lại"
              variant="surface"
              onPress={() =>
                navigation.navigate('DoctorDiagnosis', forwardParams)
              }
              style={styles.ctaHalf}
            />
            <LargeButton
              testID="summary-continue-button"
              label="Tiếp tục ký"
              variant="primary"
              disabled={isLocked || isOtherDoctorAssigned}
              onPress={() => {
                setSignError(null);
                setStep('sign');
              }}
              style={styles.ctaHalf}
            />
          </View>
        </View>
      ) : null}

      {step === 'sign' ? (
        <View testID="review-sign-step-sign">
          <AlertBox
            testID="sign-assumption-alert"
            tone="warn"
            title="Assumption:"
            message="Chữ ký/PIN chỉ minh họa UX. Cơ chế ký điện tử thật phải theo hạ tầng và quy định của bệnh viện."
            style={{ marginBottom: theme.spacing.sm }}
          />

          <ErrorBanner
            testID="sign-error-banner"
            message={
              signError ??
              (isOffline || isOfflineReadOnlyMode()
                ? 'Đang ngoại tuyến — không thể ký và hoàn tất bệnh án khi mất kết nối mạng.'
                : null)
            }
            style={{ marginBottom: theme.spacing.sm }}
          />

          <WarmCard style={{ marginBottom: theme.spacing.md }}>
            <Text
              style={[
                styles.cardHeadline,
                styles.signHeadingGap,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Xác nhận bác sĩ
            </Text>

            <FormField
              testID="sign-doctor-name-input"
              label="Họ tên"
              value={doctorName}
              onChangeText={setDoctorName}
              containerStyle={{ marginBottom: theme.spacing.sm }}
            />

            <FormField
              testID="sign-license-input"
              label="Mã hành nghề"
              value={practiceLicenseCode}
              onChangeText={setPracticeLicenseCode}
              containerStyle={{ marginBottom: theme.spacing.sm }}
            />

            <Text
              style={[
                styles.fieldLabel,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.semibold,
                  fontWeight: theme.typography.fontWeight.semibold,
                },
              ]}
            >
              Chữ ký
            </Text>
            <Pressable
              testID="sign-signature-pad"
              accessibilityRole="button"
              accessibilityLabel="Chạm để ký xác nhận"
              onPress={() => {
                const signer = doctorName.trim() || 'doctor';
                setSignatureData(`signed:${signer}:${Date.now()}`);
                setSignError(null);
              }}
              style={[
                styles.signaturePad,
                {
                  borderColor: signatureData
                    ? theme.colors.primary
                    : theme.colors.grabber,
                  backgroundColor: signatureData
                    ? theme.colors.primarySoft
                    : theme.colors.surface,
                  borderRadius: theme.radii.md,
                  marginBottom: theme.spacing.md,
                },
              ]}
            >
              <AppIcon
                name={signatureData ? 'check-circle' : 'pen-tool'}
                size={18}
                color={
                  signatureData ? theme.colors.primary : theme.colors.textMuted
                }
              />
              <Text
                style={[
                  styles.signaturePadText,
                  {
                    color: signatureData
                      ? theme.colors.primary
                      : theme.colors.textMuted,
                  },
                ]}
              >
                {signatureData
                  ? `Đã ký xác nhận (${doctorName.trim() || 'Bác sĩ'})`
                  : '✎ Chạm để ký'}
              </Text>
            </Pressable>

            <Text
              style={[
                styles.fieldLabel,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.semibold,
                  fontWeight: theme.typography.fontWeight.semibold,
                },
              ]}
            >
              Mã PIN xác nhận (4 chữ số)
            </Text>
            <View style={styles.pinRow}>
              {[0, 1, 2, 3].map(idx => (
                <PinDigitInput
                  key={idx}
                  inputRef={el => {
                    pinRefs.current[idx] = el;
                  }}
                  testID={`sign-pin-${idx}`}
                  value={pinDigits[idx]}
                  onChangeText={text => handlePinDigitChange(idx, text)}
                  keyboardType="number-pad"
                  maxLength={idx === 0 ? 4 : 1}
                  secureTextEntry
                  accessibilityLabel={`Chữ số PIN thứ ${idx + 1}`}
                  style={[
                    styles.pinBox,
                    {
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.inputBackground,
                      color: theme.colors.text,
                      borderRadius: theme.radii.input,
                    },
                  ]}
                />
              ))}
            </View>
          </WarmCard>

          <LargeButton
            testID="sign-submit-button"
            label="Ký & hoàn tất bệnh án"
            variant="primary"
            loading={signMutation.isPending}
            disabled={
              isOffline ||
              isOfflineReadOnlyMode() ||
              isLocked ||
              isOtherDoctorAssigned ||
              signMutation.isPending
            }
            onPress={() => signMutation.mutate()}
            style={{ marginBottom: theme.spacing.sm }}
          />

          <LargeButton
            testID="sign-back-button"
            label="Quay lại tóm tắt"
            variant="surface"
            size="compact"
            disabled={signMutation.isPending}
            onPress={() => setStep('summary')}
          />
        </View>
      ) : null}

      {step === 'done' ? (
        <View testID="review-sign-step-done" style={styles.doneContainer}>
          <View
            style={[
              styles.doneBubble,
              { backgroundColor: theme.colors.successSurface },
            ]}
          >
            <AppIcon name="check" size={32} color={theme.colors.success} />
          </View>
          <Text
            style={[
              styles.doneTitle,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            Bệnh án đã hoàn tất
          </Text>
          <Text
            style={[styles.doneSubtitle, { color: theme.colors.textMuted }]}
          >
            {`Hồ sơ ${patientName} đã được xác nhận.${
              followUpDate
                ? ` Lịch tái khám ${formatDisplayDate(
                    followUpDate,
                  )} đã được ghi nhận.`
                : ''
            }`}
          </Text>

          {signedReceipt ? (
            <WarmCard
              testID="done-receipt-card"
              variant="subtle"
              style={[styles.fullWidth, { marginBottom: theme.spacing.md }]}
            >
              <KeyValueRow
                label="Mã biên nhận"
                value={`SIGN-${signedReceipt.medicalRecordId}`}
              />
              <KeyValueRow
                label="Bác sĩ xác nhận"
                value={signedReceipt.doctorName}
              />
              <KeyValueRow
                label="Mã hành nghề"
                value={signedReceipt.practiceLicenseCode}
              />
              <KeyValueRow
                label="Thời điểm ký"
                value={formatDateTime(signedReceipt.signedAt)}
              />
              <KeyValueRow
                label="Xác thực PIN"
                value={
                  signedReceipt.pinVerificationMode === 'exact_match'
                    ? 'Đã đối khớp PIN'
                    : 'Xác thực định dạng 4 số (UX Assumption)'
                }
                showDivider={false}
              />
            </WarmCard>
          ) : null}

          <LargeButton
            testID="done-home-button"
            label="Về trang chủ"
            variant="primary"
            onPress={() => navigateToWorkspaceRoute(navigation, 'DoctorHome')}
            style={[styles.fullWidth, { marginBottom: theme.spacing.sm }]}
          />
          <LargeButton
            testID="done-reopen-button"
            label="Mở lại hồ sơ"
            variant="surface"
            onPress={() =>
              navigateToWorkspaceRoute(
                navigation,
                'DoctorPreExamSummary',
                forwardParams,
              )
            }
            style={styles.fullWidth}
          />
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  cardEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  cardHeadline: {
    fontSize: 16,
    marginBottom: 4,
  },
  cardSubText: {
    fontSize: 13,
  },
  cardBodyText: {
    fontSize: 13,
    lineHeight: 20,
  },
  signHeadingGap: {
    marginBottom: 12,
  },
  signaturePadText: {
    fontWeight: '700',
  },
  fullWidth: {
    width: '100%',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ctaHalf: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 13,
    marginBottom: 8,
  },
  signaturePad: {
    minHeight: 100,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    padding: 12,
  },
  pinRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pinBox: {
    flex: 1,
    minHeight: 52,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
  },
  doneContainer: {
    alignItems: 'center',
    paddingTop: 24,
  },
  doneBubble: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  doneTitle: {
    fontSize: 20,
    marginBottom: 8,
    textAlign: 'center',
  },
  doneSubtitle: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 18,
  },
});
