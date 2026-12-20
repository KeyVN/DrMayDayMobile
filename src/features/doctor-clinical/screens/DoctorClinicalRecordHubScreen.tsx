import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AcuteDiagnosis,
  ChronicDiagnosis,
  ClinicalDraftRecord,
  ClinicalRecordType,
  DiseaseCourseManifestation,
  ExamRecord,
} from '../../../contracts/doctorClinicalV3.contract';
import type {
  MedicalRecordDetail,
  MedicalRecordStatus,
} from '../../../contracts/medicalRecord.contract';
import { ApiError } from '../../../core/api/apiClient';
import type {
  DoctorClinicalRouteParams,
  DoctorWorkspaceStackParamList,
} from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  ErrorBanner,
  FormField,
  KeyValueRow,
  LargeButton,
  ScreenContainer,
  SegmentedControl,
  StateView,
  ToastBanner,
  WarmCard,
  type SegmentedOption,
} from '../../../core/ui';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getDoctorCaseDetail,
  getDoctorCaseErrorMessage,
} from '../../doctor/api/doctorCaseDetailRepository';
import { claimDoctorMedicalRecord } from '../../doctor/api/doctorPendingRepository';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../api/clinicalCatalogRepository';
import {
  createExam,
  getDoctorClinicalErrorMessage,
  getExamsByRecord,
  updateExam,
  updateMedicalRecordAdministrative,
  upsertChronicDiagnosis,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { PatientStrip } from '../components/PatientStrip';

function formatAcuteDiagnosisSummary(
  diag?: Partial<AcuteDiagnosis>,
): string | null {
  if (!diag) {
    return null;
  }
  const labels: string[] = [];
  if (diag.diagnosed_anaphylactic_shock) {
    labels.push('Sốc phản vệ');
  }
  if (diag.diagnosed_anaphylaxis) {
    labels.push('Phản vệ');
  }
  if (diag.diagnosed_severe_acute_urticaria) {
    labels.push('Mày đay cấp nặng');
  }
  if (diag.diagnosed_common_acute_urticaria) {
    labels.push('Mày đay cấp thông thường');
  }
  return labels.length > 0 ? labels.join(' · ') : null;
}

function navigateToWorkspaceRoute(
  navigation: DoctorClinicalRecordHubScreenProps['navigation'],
  screen: 'DoctorCaseDetail',
  params: { medicalRecordId: string; patientId?: string },
): void {
  const selfRoutes = navigation.getState?.()?.routeNames;
  if (!selfRoutes || selfRoutes.includes(screen)) {
    navigation.navigate(screen, params);
    return;
  }
  const parent = navigation.getParent?.();
  if (parent) {
    (parent as { navigate: (routeName: string, p: unknown) => void }).navigate(
      'DoctorTabs',
      {
        screen: 'DoctorWorkspaceTab',
        params: { screen, params },
      },
    );
    return;
  }
  navigation.navigate(screen, params);
}

export type DoctorClinicalRecordHubScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorClinicalRecordHub'
>;

type SerumChoice = 'yes' | 'no' | '';

interface ChecklistSectionItem {
  numberLabel: string;
  routeName: ClinicalStepRouteName;
  title: string;
  description: string;
  draftKey: string;
  manOnly?: boolean;
}

const SERUM_OPTIONS: ReadonlyArray<SegmentedOption<'yes' | 'no'>> = [
  { value: 'yes', label: 'Có', testID: 'record-hub-serum-yes' },
  { value: 'no', label: 'Không', testID: 'record-hub-serum-no' },
];

const MANIFESTATION_OPTIONS: ReadonlyArray<
  SegmentedOption<DiseaseCourseManifestation>
> = [
  {
    value: 'Chi san phu',
    label: 'Chỉ sẩn phù',
    testID: 'record-hub-manifest-wheal',
  },
  {
    value: 'Chi phu mach',
    label: 'Chỉ phù mạch',
    testID: 'record-hub-manifest-angio',
  },
  {
    value: 'San phu + phu mach',
    label: 'Cả hai',
    testID: 'record-hub-manifest-both',
  },
];

function buildChecklistItems(
  recordType: ClinicalRecordType,
): ChecklistSectionItem[] {
  const isCap = recordType === 'CAP';
  const items: ChecklistSectionItem[] = [
    {
      numberLabel: '3',
      routeName: 'DoctorHistory',
      title: 'Bệnh sử & tiền sử',
      description: 'Đợt trước, điều trị trước, bản thân, gia đình',
      draftKey: 'history',
    },
    {
      numberLabel: '4',
      routeName: 'DoctorPhysicalExam',
      title: 'Khám thực thể',
      description: isCap
        ? 'Sinh hiệu, khám da & triệu chứng toàn thân cấp'
        : 'Dấu hiệu sinh tồn, da & cơ quan khác',
      draftKey: 'physicalExam',
    },
    {
      numberLabel: '5',
      routeName: 'DoctorLabs',
      title: 'Cận lâm sàng',
      description: isCap
        ? 'HIS + công thức máu, CRP, Tryptase'
        : 'HIS + XN đặc hiệu (ASST, BAT, Anti-TPO)',
      draftKey: 'labs',
    },
    {
      numberLabel: '6',
      routeName: 'DoctorCinduTest',
      title: 'Test CIndU',
      description: '7 nhóm test kích thích & thang điểm',
      draftKey: 'cindu',
      manOnly: true,
    },
    {
      numberLabel: isCap ? '6' : '7',
      routeName: 'DoctorDiagnosis',
      title: 'Chẩn đoán xác định',
      description: isCap
        ? 'Mức độ cấp tính, phản vệ, yếu tố khởi phát'
        : 'Chẩn đoán chính, phân nhóm CSU / CIndU',
      draftKey: 'diagnosis',
    },
    {
      numberLabel: isCap ? '7' : '8',
      routeName: 'DoctorTreatment',
      title: 'Điều trị',
      description: isCap
        ? 'Xử trí cấp, kháng H1 & hướng dẫn theo dõi'
        : 'Kháng H1 bậc thang & chỉ dẫn ngừng thuốc',
      draftKey: 'treatment',
    },
    {
      numberLabel: isCap ? '8' : '9a',
      routeName: 'DoctorPhotos',
      title: 'Ảnh tổn thương',
      description: 'Theo dõi diễn tiến theo lần khám',
      draftKey: 'photos',
    },
    {
      numberLabel: isCap ? '9' : '9b',
      routeName: 'DoctorFollowUp',
      title: 'Hẹn khám & tóm tắt',
      description: 'Ngày hẹn, tóm tắt, dặn dò & ký xác nhận',
      draftKey: 'followUp',
    },
  ];
  return items.filter(item => !(isCap && item.manOnly));
}

function inferRecordType(
  exams: ExamRecord[],
  detail?: MedicalRecordDetail | null,
): ClinicalRecordType {
  if (exams.length > 0) {
    return exams[0].record_type;
  }
  const tpl = detail?.template_name?.toLowerCase() ?? '';
  if (tpl.includes('cấp')) {
    return 'CAP';
  }
  return 'MAN';
}

const RECORD_STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

/**
 * Doctor Clinical Record Hub (`#record` in V3 mockup).
 * Hosts `PatientStrip`, `ClinicalStepNavBar`, Group 1 (Serum storage),
 * Group 2 (Onset weeks & manifestation orientation), Groups 3-9 checklist,
 * and legacy Dynamic Form bridge.
 */
export function DoctorClinicalRecordHubScreen({
  route,
  navigation,
}: DoctorClinicalRecordHubScreenProps): React.JSX.Element {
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
  const [createdExam, setCreatedExam] = useState<ExamRecord | null>(null);
  const [serumChoice, setSerumChoice] = useState<SerumChoice>('');
  const [onsetWeeksInput, setOnsetWeeksInput] = useState<string>('');
  const [onsetError, setOnsetError] = useState<string | null>(null);
  const [manifestation, setManifestation] = useState<
    DiseaseCourseManifestation | ''
  >('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hydratedExamId, setHydratedExamId] = useState<string | null>(null);
  const autoExamAttemptedForRecordRef = useRef<string | null>(null);
  const autoCreateExamPromiseRef = useRef<Promise<ExamRecord> | null>(null);
  const createdExamIdRef = useRef<{ recordId: string; examId: string } | null>(
    null,
  );

  const examsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
    queryFn: () => getExamsByRecord(medicalRecordId),
  });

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

  const exams = useMemo(() => {
    const base = examsQuery.data ?? [];
    if (createdExam && !base.some(e => e.exam_id === createdExam.exam_id)) {
      return [...base, createdExam];
    }
    return base;
  }, [examsQuery.data, createdExam]);

  const activeExam = useMemo(() => {
    if (routeExamId) {
      const matched = exams.find(e => e.exam_id === routeExamId);
      if (matched) {
        return matched;
      }
    }
    if (exams.length === 0) {
      return undefined;
    }
    return [...exams].sort(
      (a, b) => (b.visit_number ?? 0) - (a.visit_number ?? 0),
    )[0];
  }, [exams, routeExamId]);

  const detail = detailQuery.data;
  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';
  const activeExamId = activeExam?.exam_id ?? routeExamId;
  const recordType = inferRecordType(exams, detail);
  const resolvedStatus: MedicalRecordStatus =
    detail?.status ?? (activeExam ? 'in_progress' : 'pending');
  const resolvedAssignedDoctorId =
    detail?.assigned_doctor_id ?? routeAssignedDoctorId ?? null;
  const isAssignedToCurrentDoctor = Boolean(
    resolvedAssignedDoctorId &&
      currentDoctorId &&
      resolvedAssignedDoctorId === currentDoctorId,
  );

  useEffect(() => {
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    const unsubscribeFocus = navigation.addListener?.('focus', () => {
      setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    });
    const unsubscribeDraft = clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
    return () => {
      unsubscribeFocus?.();
      unsubscribeDraft();
    };
  }, [medicalRecordId, navigation]);

  useEffect(() => {
    const currentDraft = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(currentDraft);

    const group1 = currentDraft?.sections?.group1_storage as
      | { serum_sample_collected?: boolean }
      | undefined;
    const group2 = currentDraft?.sections?.group2_orientation as
      | {
          onset_duration_weeks?: number | null;
          disease_course_manifestation?: DiseaseCourseManifestation | null;
        }
      | undefined;

    if (activeExam && hydratedExamId !== activeExam.exam_id) {
      setHydratedExamId(activeExam.exam_id);
      if (group1?.serum_sample_collected !== undefined) {
        setSerumChoice(group1.serum_sample_collected ? 'yes' : 'no');
      } else if (activeExam.serum_sample_collected != null) {
        setSerumChoice(activeExam.serum_sample_collected ? 'yes' : 'no');
      }
    } else if (
      !activeExam &&
      group1?.serum_sample_collected !== undefined &&
      serumChoice === ''
    ) {
      setSerumChoice(group1.serum_sample_collected ? 'yes' : 'no');
    }

    if (group2?.onset_duration_weeks != null && onsetWeeksInput === '') {
      setOnsetWeeksInput(String(group2.onset_duration_weeks));
    } else if (onsetWeeksInput === '' && detail?.answers) {
      const onsetAnswer = detail.answers.find(
        a =>
          a.question_id.includes('onset') ||
          a.question_id.includes('khoi-phat'),
      );
      if (onsetAnswer?.answer_value && /^\d+$/.test(onsetAnswer.answer_value)) {
        setOnsetWeeksInput(onsetAnswer.answer_value);
      }
    }

    if (group2?.disease_course_manifestation && manifestation === '') {
      setManifestation(group2.disease_course_manifestation);
    }
  }, [
    medicalRecordId,
    activeExam,
    hydratedExamId,
    detail,
    serumChoice,
    onsetWeeksInput,
    manifestation,
  ]);

  const finalizeHubOpSynced = (opKey: string) => {
    const afterRemove = clinicalDraftStore.removePendingOp(
      medicalRecordId,
      opKey,
    );
    if (
      afterRemove &&
      (afterRemove.pendingOps?.length ?? 0) === 0 &&
      afterRemove.syncState !== 'synced'
    ) {
      setDraftState(clinicalDraftStore.markDraftSynced(medicalRecordId));
      return;
    }
    setDraftState(afterRemove);
  };

  const autoCreateExamMutation = useMutation({
    mutationFn: () => createExam({ record_id: medicalRecordId }),
    onSuccess: created => {
      setCreatedExam(created);
      createdExamIdRef.current = {
        recordId: medicalRecordId,
        examId: created.exam_id,
      };
      setActionError(null);
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      });
    },
    onError: error => {
      setActionError(getDoctorClinicalErrorMessage(error));
    },
  });

  const { mutateAsync: triggerAutoCreateExam } = autoCreateExamMutation;

  useEffect(() => {
    if (
      isOffline ||
      !detailQuery.isFetched ||
      detailQuery.isError ||
      !examsQuery.isFetched ||
      examsQuery.isError ||
      resolvedStatus !== 'in_progress' ||
      !isAssignedToCurrentDoctor ||
      exams.length > 0 ||
      Boolean(routeExamId) ||
      Boolean(createdExam) ||
      autoExamAttemptedForRecordRef.current === medicalRecordId
    ) {
      return;
    }

    autoExamAttemptedForRecordRef.current = medicalRecordId;
    const promise = triggerAutoCreateExam();
    autoCreateExamPromiseRef.current = promise;
    promise
      .catch(() => {
        // Error state is handled by autoCreateExamMutation.onError
      })
      .finally(() => {
        if (autoCreateExamPromiseRef.current === promise) {
          autoCreateExamPromiseRef.current = null;
        }
      });
  }, [
    isOffline,
    detailQuery.isFetched,
    detailQuery.isError,
    examsQuery.isFetched,
    examsQuery.isError,
    resolvedStatus,
    isAssignedToCurrentDoctor,
    exams.length,
    routeExamId,
    createdExam,
    medicalRecordId,
    triggerAutoCreateExam,
  ]);

  const claimMutation = useMutation({
    mutationFn: () => claimDoctorMedicalRecord(medicalRecordId),
    onSuccess: () => {
      autoExamAttemptedForRecordRef.current = null;
      setActionError(null);
      setToastMessage('Đã tiếp nhận hồ sơ bệnh án.');
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
      });
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      });
      queryClient.invalidateQueries({
        queryKey: ['doctor', 'schedule'],
      });
    },
    onError: error => {
      setActionError(getDoctorCaseErrorMessage(error));
    },
  });

  const serumMutation = useMutation({
    mutationFn: async (collected: boolean) => {
      let targetExamId =
        activeExamId ??
        (createdExamIdRef.current?.recordId === medicalRecordId
          ? createdExamIdRef.current.examId
          : undefined);
      if (!targetExamId && autoCreateExamPromiseRef.current) {
        const created = await autoCreateExamPromiseRef.current;
        setCreatedExam(created);
        createdExamIdRef.current = {
          recordId: medicalRecordId,
          examId: created.exam_id,
        };
        targetExamId = created.exam_id;
      }
      if (!targetExamId) {
        const created = await createExam({
          record_id: medicalRecordId,
          serum_sample_collected: collected,
        });
        setCreatedExam(created);
        createdExamIdRef.current = {
          recordId: medicalRecordId,
          examId: created.exam_id,
        };
        return created;
      }
      return updateExam(targetExamId, { serum_sample_collected: collected });
    },
    onSuccess: updated => {
      setActionError(null);
      finalizeHubOpSynced('hub:serum');
      setToastMessage(
        updated.serum_sample_collected
          ? 'Đã lưu: Có lưu huyết thanh.'
          : 'Đã lưu: Không lưu huyết thanh.',
      );
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      });
    },
    onError: (error, collected) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const fallbackExamId =
        activeExamId ??
        (createdExamIdRef.current?.recordId === medicalRecordId
          ? createdExamIdRef.current.examId
          : null);
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'hub:serum',
          type: 'update_exam',
          examId: fallbackExamId,
          payload: { serum_sample_collected: collected },
        },
        { syncState: 'sync_error', errorMessage: msg },
      );
      setDraftState(errored);
    },
  });

  const onsetMutation = useMutation({
    mutationFn: (weeks: number) =>
      updateMedicalRecordAdministrative(medicalRecordId, {
        onset_duration_weeks: weeks,
      }),
    onSuccess: () => {
      setActionError(null);
      finalizeHubOpSynced('hub:onset');
      setToastMessage('Đã cập nhật thời gian khởi phát.');
    },
    onError: (error, weeks) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'hub:onset',
          type: 'update_record_admin',
          payload: { onset_duration_weeks: weeks },
        },
        { syncState: 'sync_error', errorMessage: msg },
      );
      setDraftState(errored);
    },
  });

  const manifestationMutation = useMutation({
    mutationFn: (value: DiseaseCourseManifestation) =>
      upsertChronicDiagnosis({
        record_id: medicalRecordId,
        disease_course_manifestation: value,
      }),
    onSuccess: () => {
      setActionError(null);
      finalizeHubOpSynced('hub:manifestation');
      setToastMessage('Đã lưu định hướng biểu hiện bệnh.');
    },
    onError: (error, value) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'hub:manifestation',
          type: 'upsert_chronic_diagnosis',
          payload: { disease_course_manifestation: value },
        },
        { syncState: 'sync_error', errorMessage: msg },
      );
      setDraftState(errored);
    },
  });

  const isLoading =
    (detailQuery.isLoading || examsQuery.isLoading) &&
    !detail &&
    exams.length === 0;

  if (isLoading) {
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-clinical-record-hub-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải không gian bệnh án..."
          testID="record-hub-loading"
        />
      </ScreenContainer>
    );
  }

  const recordNotFound =
    !detailQuery.isLoading &&
    !examsQuery.isLoading &&
    !detail &&
    exams.length === 0;

  if (detailQuery.isError || examsQuery.isError || recordNotFound) {
    const err = detailQuery.error ?? examsQuery.error;
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-clinical-record-hub-screen"
        isOffline={isOffline}
      >
        <StateView
          status="error"
          errorMessage={
            err
              ? getDoctorClinicalErrorMessage(err)
              : 'Không tìm thấy hồ sơ bệnh án.'
          }
          onRetry={() => {
            detailQuery.refetch();
            examsQuery.refetch();
          }}
          testID="record-hub-error"
        />
      </ScreenContainer>
    );
  }

  const patientName =
    detail?.patient_name ??
    (resolvedPatientId ? `Bệnh nhân ${resolvedPatientId}` : 'Bệnh nhân');
  const isOtherDoctorAssigned = Boolean(
    resolvedAssignedDoctorId &&
      currentDoctorId &&
      resolvedAssignedDoctorId !== currentDoctorId,
  );
  const isLocked =
    resolvedStatus === 'completed' || resolvedStatus === 'cancelled';
  const isPending = resolvedStatus === 'pending';
  const isEditBlocked = isLocked || isOtherDoctorAssigned || isPending;

  const showWhealButton =
    recordType !== 'MAN' || manifestation !== 'Chi phu mach';
  const showAngioedemaButton =
    recordType !== 'MAN' || manifestation !== 'Chi san phu';
  const hiddenSteps: ClinicalStepRouteName[] =
    recordType === 'MAN'
      ? manifestation === 'Chi san phu'
        ? ['DoctorAngioedema']
        : manifestation === 'Chi phu mach'
        ? ['DoctorWheal']
        : []
      : [];

  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  const checklistItems = buildChecklistItems(recordType);
  const completedSteps: ClinicalStepRouteName[] = checklistItems
    .filter(item => Boolean(draftState?.sections?.[item.draftKey]))
    .map(item => item.routeName);
  if (draftState?.sections?.wheal) {
    completedSteps.push('DoctorWheal');
  }
  if (draftState?.sections?.angioedema) {
    completedSteps.push('DoctorAngioedema');
  }
  if (
    serumChoice !== '' ||
    onsetWeeksInput.trim() !== '' ||
    Boolean(draftState?.sections?.group1_storage)
  ) {
    completedSteps.push('DoctorClinicalRecordHub');
  }

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  const handleSelectSerum = (nextChoice: 'yes' | 'no') => {
    if (isEditBlocked) {
      return;
    }
    setSerumChoice(nextChoice);
    const collected = nextChoice === 'yes';
    let nextDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'group1_storage',
      { serum_sample_collected: collected },
      { syncState: 'local_draft' },
    );

    if (isOffline) {
      nextDraft = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'hub:serum',
          type: 'update_exam',
          examId: activeExamId ?? null,
          payload: { serum_sample_collected: collected },
        },
        { syncState: 'local_draft' },
      );
      setDraftState(nextDraft);
      setToastMessage('Đã lưu nháp cục bộ (ngoại tuyến).');
      return;
    }
    setDraftState(nextDraft);
    serumMutation.mutate(collected);
  };

  const handleSaveOnsetWeeks = () => {
    if (isEditBlocked) {
      return;
    }
    const parsed = Number(onsetWeeksInput.trim());
    if (!Number.isFinite(parsed) || parsed < 0 || !onsetWeeksInput.trim()) {
      setOnsetError('Nhập số tuần hợp lệ (>= 0).');
      return;
    }
    setOnsetError(null);
    const rounded = Math.round(parsed);
    let nextDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'group2_orientation',
      {
        ...(draftState?.sections?.group2_orientation as
          | Record<string, unknown>
          | undefined),
        onset_duration_weeks: rounded,
      },
      { syncState: 'local_draft' },
    );

    if (isOffline) {
      nextDraft = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'hub:onset',
          type: 'update_record_admin',
          payload: { onset_duration_weeks: rounded },
        },
        { syncState: 'local_draft' },
      );
      setDraftState(nextDraft);
      setToastMessage('Đã lưu nháp cục bộ (ngoại tuyến).');
      return;
    }
    setDraftState(nextDraft);
    onsetMutation.mutate(rounded);
  };

  const handleSelectManifestation = (value: DiseaseCourseManifestation) => {
    if (isEditBlocked) {
      return;
    }
    setManifestation(value);
    let nextDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'group2_orientation',
      {
        ...(draftState?.sections?.group2_orientation as
          | Record<string, unknown>
          | undefined),
        disease_course_manifestation: value,
      },
      { syncState: 'local_draft' },
    );

    if (recordType !== 'MAN') {
      setDraftState(nextDraft);
      setToastMessage('Đã lưu nháp cục bộ.');
      return;
    }

    if (isOffline) {
      nextDraft = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'hub:manifestation',
          type: 'upsert_chronic_diagnosis',
          payload: { disease_course_manifestation: value },
        },
        { syncState: 'local_draft' },
      );
      setDraftState(nextDraft);
      setToastMessage('Đã lưu nháp cục bộ (ngoại tuyến).');
      return;
    }
    setDraftState(nextDraft);
    manifestationMutation.mutate(value);
  };

  const diagnosisDraft = draftState?.sections?.diagnosis as
    | (Partial<ChronicDiagnosis> & Partial<AcuteDiagnosis>)
    | undefined;
  const classificationText =
    diagnosisDraft?.primary_diagnosis ??
    formatAcuteDiagnosisSummary(diagnosisDraft) ??
    (recordType === 'CAP'
      ? 'CAP · Mày đay cấp tính'
      : 'MAN · Mày đay mạn tính');

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-clinical-record-hub-screen"
      isOffline={isOffline}
    >
      {/* Persistent Patient Strip */}
      <PatientStrip
        testID="record-hub-patient-strip"
        medicalRecordId={medicalRecordId}
        examId={activeExamId}
        patientName={patientName}
        patientCode={resolvedPatientId ? `BN-${resolvedPatientId}` : null}
        visitLabel={visitLabel}
        draftRecord={draftState}
        isOffline={isOffline}
        disableAutoSync={isEditBlocked}
        onSyncSuccess={() =>
          setDraftState(clinicalDraftStore.getDraft(medicalRecordId))
        }
        style={{ marginBottom: theme.spacing.sm }}
      />

      {/* Horizontal Step Navigation Bar */}
      <ClinicalStepNavBar
        testID="record-hub-step-nav"
        currentStep="DoctorClinicalRecordHub"
        completedSteps={completedSteps}
        hiddenSteps={hiddenSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorClinicalRecordHub') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="record-hub-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="record-hub-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Claim / Ownership / Lock Guards */}
      {isPending ? (
        <WarmCard
          testID="record-hub-claim-card"
          style={{ marginBottom: theme.spacing.sm }}
        >
          <AlertBox
            tone="warn"
            title="Hồ sơ đang chờ tiếp nhận"
            message="Vui lòng tiếp nhận ca khám trước khi lưu các nhóm lâm sàng."
            style={{ marginBottom: theme.spacing.sm }}
          />
          <LargeButton
            testID="record-hub-claim-button"
            label="Tiếp nhận ca khám"
            size="compact"
            loading={claimMutation.isPending}
            disabled={isOffline || claimMutation.isPending}
            onPress={() => claimMutation.mutate()}
          />
        </WarmCard>
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="record-hub-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật bệnh án này."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="record-hub-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ đã ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", toàn bộ thao tác chỉnh sửa đã bị khóa.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Record Code & Classification Summary */}
      <WarmCard
        testID="record-hub-summary-card"
        variant="summary"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <Text
          style={[
            styles.summaryHeading,
            {
              color: theme.colors.primary,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
            },
          ]}
        >
          Mã hồ sơ & phân loại
        </Text>
        <KeyValueRow label="Mã hồ sơ" value={`HS-${medicalRecordId}`} />
        <KeyValueRow label="Phân loại" value={classificationText} />
        <KeyValueRow
          label="Phiên khám"
          value={
            activeExamId
              ? `#${activeExamId} (${visitLabel})`
              : autoCreateExamMutation.isPending
              ? 'Đang khởi tạo phiên khám...'
              : 'Chưa có phiên khám'
          }
          showDivider={false}
        />
      </WarmCard>

      {/* Group 1: Storage */}
      <WarmCard
        testID="record-hub-group1-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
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
          1. Phần lưu trữ
        </Text>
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
          Lưu huyết thanh
        </Text>
        <SegmentedControl
          testID="record-hub-serum-control"
          options={SERUM_OPTIONS}
          value={serumChoice}
          disabled={isEditBlocked || serumMutation.isPending}
          onChange={val => {
            if (val === 'yes' || val === 'no') {
              handleSelectSerum(val);
            }
          }}
        />
      </WarmCard>

      {/* Group 2: Etiology / Manifestation Orientation */}
      <WarmCard
        testID="record-hub-group2-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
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
          2. Định hướng chẩn đoán căn nguyên
        </Text>

        <FormField
          testID="record-hub-onset-weeks-input"
          label="Thời gian từ khởi phát"
          prefillBadge="BN nhập"
          unitLabel="tuần"
          keyboardType="numeric"
          placeholder="Nhập số tuần..."
          value={onsetWeeksInput}
          onChangeText={text => {
            setOnsetWeeksInput(text);
            if (onsetError) {
              setOnsetError(null);
            }
          }}
          errorMessage={onsetError}
          editable={!isEditBlocked}
          containerStyle={{ marginBottom: theme.spacing.sm }}
        />

        <LargeButton
          testID="record-hub-save-onset-button"
          label="Lưu thời gian khởi phát"
          variant="surface"
          size="compact"
          loading={onsetMutation.isPending}
          disabled={isEditBlocked || onsetMutation.isPending}
          onPress={handleSaveOnsetWeeks}
          style={{ marginBottom: theme.spacing.smd }}
        />

        {recordType === 'MAN' ? (
          <View style={{ marginBottom: theme.spacing.smd }}>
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
              Biểu hiện trong quá trình bệnh
            </Text>
            <SegmentedControl
              testID="record-hub-manifestation-control"
              options={MANIFESTATION_OPTIONS}
              value={manifestation}
              columns={3}
              disabled={isEditBlocked || manifestationMutation.isPending}
              onChange={val => {
                if (val) {
                  handleSelectManifestation(val);
                }
              }}
            />
          </View>
        ) : (
          <AlertBox
            tone="info"
            title="Hồ sơ cấp tính (CAP)"
            message="Đợt cấp (< 6 tuần): tập trung xác định sẩn phù, dị nguyên nghi ngờ và dấu hiệu phản vệ."
            style={{ marginBottom: theme.spacing.smd }}
          />
        )}

        <View style={[styles.ctaRow, { gap: theme.spacing.sm }]}>
          {showWhealButton ? (
            <LargeButton
              testID="record-hub-open-wheal-button"
              label="Đặc điểm sẩn phù"
              variant="surface"
              size="compact"
              onPress={() => navigation.navigate('DoctorWheal', forwardParams)}
              style={styles.ctaCol}
            />
          ) : null}
          {showAngioedemaButton ? (
            <LargeButton
              testID="record-hub-open-angioedema-button"
              label="Đặc điểm phù mạch"
              variant="surface"
              size="compact"
              onPress={() =>
                navigation.navigate('DoctorAngioedema', forwardParams)
              }
              style={styles.ctaCol}
            />
          ) : null}
        </View>
      </WarmCard>

      {/* Groups 3-9 Checklist */}
      <WarmCard
        testID="record-hub-checklist-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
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
          3–9. Các nhóm tiếp theo
        </Text>

        {checklistItems.map((item, idx) => {
          const isDone = Boolean(draftState?.sections?.[item.draftKey]);
          const isLast = idx === checklistItems.length - 1;
          return (
            <Pressable
              key={item.routeName}
              testID={`record-hub-checklist-${item.routeName}`}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => navigation.navigate(item.routeName, forwardParams)}
              style={({ pressed }) => [
                styles.taskRow,
                {
                  minHeight: theme.touchTarget.min,
                  opacity: pressed ? 0.8 : 1,
                },
                !isLast && {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.colors.borderSubtle,
                },
              ]}
            >
              <View
                style={[
                  styles.checkBadge,
                  {
                    backgroundColor: isDone
                      ? theme.colors.primary
                      : theme.colors.surface,
                    borderColor: isDone
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
              >
                {isDone ? (
                  <AppIcon
                    name="check"
                    size={13}
                    color={theme.colors.onPrimary}
                  />
                ) : (
                  <Text
                    style={[
                      styles.checkNumberText,
                      {
                        color: theme.colors.textMuted,
                        fontFamily: theme.typography.fontFamily.bold,
                      },
                    ]}
                  >
                    {item.numberLabel}
                  </Text>
                )}
              </View>
              <View style={styles.taskBody}>
                <Text
                  style={[
                    styles.taskTitle,
                    {
                      color: theme.colors.text,
                      fontFamily: theme.typography.fontFamily.extrabold,
                      fontWeight: theme.typography.fontWeight.extrabold,
                    },
                  ]}
                >
                  {item.title}
                </Text>
                <Text
                  style={[
                    styles.taskDesc,
                    {
                      color: theme.colors.textMuted,
                      fontFamily: theme.typography.fontFamily.regular,
                    },
                  ]}
                >
                  {item.description}
                </Text>
              </View>
              <AppIcon
                name="chevron-right"
                size={18}
                color={theme.colors.chevron}
              />
            </Pressable>
          );
        })}
      </WarmCard>

      {/* Legacy Dynamic Form Compatibility Bridge */}
      <WarmCard variant="subtle" style={{ marginBottom: theme.spacing.md }}>
        <Text
          style={[
            styles.legacyNote,
            {
              color: theme.colors.textMuted,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          Tương thích phiếu khám template động & chốt hồ sơ truyền thống:
        </Text>
        <LargeButton
          testID="record-hub-open-legacy-form-button"
          label="Phiếu khai báo Dynamic Form"
          variant="surface"
          size="compact"
          onPress={() =>
            navigateToWorkspaceRoute(navigation, 'DoctorCaseDetail', {
              medicalRecordId,
              patientId: resolvedPatientId || undefined,
            })
          }
        />
      </WarmCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryHeading: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 7,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  ctaCol: {
    flex: 1,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  checkBadge: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkNumberText: {
    fontSize: 12,
  },
  taskBody: {
    flex: 1,
    minWidth: 0,
  },
  taskTitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  taskDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  legacyNote: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
});
