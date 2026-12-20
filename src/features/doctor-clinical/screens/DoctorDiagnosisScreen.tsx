import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CHRONIC_PRIMARY_DIAGNOSES,
  CINDU_FLAG_KEYS,
  CSU_SUBTYPES,
  type AcuteDiagnosis,
  type ChronicDiagnosis,
  type ChronicPrimaryDiagnosis,
  type CinduFlagKey,
  type ClinicalDraftRecord,
  type ClinicalRecordType,
  type CsuSubtype,
  type DiseaseCourseManifestation,
  type ExamRecord,
  type LabResultRecord,
  type StimulationTestSessionDetail,
  type UpsertAcuteDiagnosisPayload,
  type UpsertChronicDiagnosisPayload,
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
  FilterChip,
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
} from '../../doctor/api/doctorCaseDetailRepository';
import { getUas7History, UAS7_QUERY_KEYS } from '../../uas7/api/uas7Repository';
import { calculateSevenDayTotal } from '../../uas7/utils/uas7Calculator';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import { promsLocalAdapter } from '../adapters/promsLocalAdapter';
import {
  DOCTOR_CLINICAL_QUERY_KEYS,
  getLabResults,
  getStimulationTestSession,
} from '../api/clinicalCatalogRepository';
import {
  getDoctorClinicalErrorMessage,
  getExamProms,
  getExamsByRecord,
  upsertAcuteDiagnosis,
  upsertChronicDiagnosis,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorDiagnosisScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorDiagnosis'
>;

type YesNoChoice = 'yes' | 'no' | '';

type CinduFlagsState = Record<CinduFlagKey, boolean>;

const DEFAULT_CINDU_FLAGS: CinduFlagsState = {
  dermographism: false,
  cholinergic_urticaria: false,
  cold_urticaria: false,
  adrenergic_urticaria: false,
  aquagenic_urticaria: false,
  solar_urticaria: false,
  other_inducible_urticaria: false,
};

const PRIMARY_DIAGNOSIS_OPTIONS: ReadonlyArray<{
  value: ChronicPrimaryDiagnosis;
  label: string;
  description: string;
}> = [
  {
    value: 'CSU',
    label: 'CSU',
    description: 'Mày đay tự phát mạn tính',
  },
  {
    value: 'CIndU',
    label: 'CIndU',
    description: 'Mày đay cảm ứng (vật lý)',
  },
  {
    value: 'CSU + CIndU',
    label: 'CSU + CIndU',
    description: 'Kết hợp tự phát và cảm ứng',
  },
  {
    value: 'Phu mach don thuan',
    label: 'Phù mạch đơn thuần',
    description: 'Không kèm sẩn phù điển hình',
  },
];

const CSU_SUBTYPE_LABELS: Record<CsuSubtype, string> = {
  'CSU Type I': 'Type I (tự dị ứng)',
  'CSU Type IIb': 'Type IIb (tự miễn)',
  'Chong lap Type I + Type IIb': 'Chồng lấp Type I + Type IIb',
  'Khong xac dinh': 'Không xác định',
};

const CINDU_FLAG_LABELS: Record<CinduFlagKey, string> = {
  dermographism: 'Da vẽ nổi',
  cholinergic_urticaria: 'Cholinergic',
  cold_urticaria: 'Do lạnh',
  adrenergic_urticaria: 'Adrenergic',
  aquagenic_urticaria: 'Do nước',
  solar_urticaria: 'Do ánh sáng',
  other_inducible_urticaria: 'Khác',
};

type AcuteSeverityFlagKey =
  | 'diagnosed_anaphylactic_shock'
  | 'diagnosed_anaphylaxis'
  | 'diagnosed_severe_acute_urticaria'
  | 'diagnosed_common_acute_urticaria';

const ACUTE_DIAGNOSIS_FLAGS: ReadonlyArray<{
  key: AcuteSeverityFlagKey;
  label: string;
}> = [
  { key: 'diagnosed_anaphylactic_shock', label: 'Sốc phản vệ' },
  { key: 'diagnosed_anaphylaxis', label: 'Phản vệ' },
  { key: 'diagnosed_severe_acute_urticaria', label: 'Mày đay cấp nặng' },
  {
    key: 'diagnosed_common_acute_urticaria',
    label: 'Mày đay cấp thông thường',
  },
];

const TRIGGER_GROUP_OPTIONS = [
  'Thuốc',
  'Thức ăn',
  'Côn trùng',
  'Nhiễm trùng',
  'Khác',
] as const;

const YES_NO_OPTIONS: ReadonlyArray<SegmentedOption<'no' | 'yes'>> = [
  { value: 'no', label: 'Không' },
  { value: 'yes', label: 'Có' },
];

const RECORD_STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

const STEP_DRAFT_MAP: ReadonlyArray<{
  routeName: ClinicalStepRouteName;
  draftKey: string;
}> = [
  { routeName: 'DoctorClinicalRecordHub', draftKey: 'group1_storage' },
  { routeName: 'DoctorWheal', draftKey: 'wheal' },
  { routeName: 'DoctorAngioedema', draftKey: 'angioedema' },
  { routeName: 'DoctorHistory', draftKey: 'history' },
  { routeName: 'DoctorPhysicalExam', draftKey: 'physicalExam' },
  { routeName: 'DoctorLabs', draftKey: 'labs' },
  { routeName: 'DoctorCinduTest', draftKey: 'cindu' },
  { routeName: 'DoctorDiagnosis', draftKey: 'diagnosis' },
  { routeName: 'DoctorTreatment', draftKey: 'treatment' },
  { routeName: 'DoctorPhotos', draftKey: 'photos' },
  { routeName: 'DoctorFollowUp', draftKey: 'followUp' },
];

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

function formatAsstSummary(
  labResults?: LabResultRecord | null,
  draftLabs?: Record<string, unknown>,
): string {
  const rawAsst =
    labResults?.test_huyet_thanh_tu_than ??
    (draftLabs?.test_huyet_thanh_tu_than as string | undefined);
  const diameter =
    labResults?.asst_duong_kinh_mm ??
    (draftLabs?.asst_duong_kinh_mm as number | undefined);

  if (rawAsst === 'Duong tinh') {
    return diameter != null ? `Dương tính (${diameter} mm)` : 'Dương tính';
  }
  if (rawAsst === 'Am tinh') {
    return 'Âm tính';
  }
  if (rawAsst === 'Chua lam') {
    return 'Chưa làm';
  }
  return 'Chưa ghi nhận';
}

function formatAntiTpoSummary(
  labResults?: LabResultRecord | null,
  draftLabs?: Record<string, unknown>,
): string {
  const antiTpo =
    labResults?.anti_tpo ?? (draftLabs?.anti_tpo as number | undefined);
  if (antiTpo != null) {
    return antiTpo > 34 ? `${antiTpo} IU/mL (Tăng)` : `${antiTpo} IU/mL`;
  }
  const igeTpo =
    labResults?.ige_khang_tpo_ket_qua ??
    (draftLabs?.ige_khang_tpo_ket_qua as string | undefined);
  if (igeTpo === 'Duong tinh') {
    return 'Dương tính';
  }
  if (igeTpo === 'Am tinh') {
    return 'Âm tính';
  }
  return 'Chưa ghi nhận';
}

function formatCinduSummary(
  session?: StimulationTestSessionDetail | null,
  draftCindu?: Record<string, unknown>,
): string {
  const results = session?.results ?? [];
  const positives = results
    .filter(item => item.result === 'Duong tinh')
    .map(
      item =>
        item.test_type_name || item.other_trigger_name || item.test_type_id,
    );

  if (positives.length > 0) {
    return positives.join(' + ');
  }
  if (results.length > 0) {
    return 'Âm tính các test đã làm';
  }
  const draftPositives = draftCindu?.positiveTests as string[] | undefined;
  if (Array.isArray(draftPositives) && draftPositives.length > 0) {
    return draftPositives.join(' + ');
  }
  return 'Chưa ghi nhận';
}

/**
 * Doctor Diagnosis Screen (`#diagnosis` in V3 mockup).
 * Aggregates UAS7/UCT, ASST, Anti-TPO & CIndU decision-support summary
 * and routes between chronic (`MAN`) and acute (`CAP`) diagnostic forms.
 */
export function DoctorDiagnosisScreen({
  route,
  navigation,
}: DoctorDiagnosisScreenProps): React.JSX.Element {
  const theme = useTheme();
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
  const [hydratedDraft, setHydratedDraft] = useState(false);

  // Chronic (MAN) state
  const [primaryDiagnosis, setPrimaryDiagnosis] = useState<
    ChronicPrimaryDiagnosis | ''
  >('');
  const [csuSubtype, setCsuSubtype] = useState<CsuSubtype | ''>('');
  const [cinduFlags, setCinduFlags] =
    useState<CinduFlagsState>(DEFAULT_CINDU_FLAGS);
  const cinduFlagsRef = useRef<CinduFlagsState>(DEFAULT_CINDU_FLAGS);
  const [otherCinduDetails, setOtherCinduDetails] = useState('');

  // Acute (CAP) state
  const [acuteFlags, setAcuteFlags] = useState<
    Record<AcuteSeverityFlagKey, boolean>
  >({
    diagnosed_anaphylactic_shock: false,
    diagnosed_anaphylaxis: false,
    diagnosed_severe_acute_urticaria: false,
    diagnosed_common_acute_urticaria: false,
  });
  const acuteFlagsRef = useRef<Record<AcuteSeverityFlagKey, boolean>>({
    diagnosed_anaphylactic_shock: false,
    diagnosed_anaphylaxis: false,
    diagnosed_severe_acute_urticaria: false,
    diagnosed_common_acute_urticaria: false,
  });
  const [hospitalized, setHospitalized] = useState<YesNoChoice>('');
  const [suspectedTriggerThisEpisode, setSuspectedTriggerThisEpisode] =
    useState<YesNoChoice>('');
  const [suspectedTriggerGroup, setSuspectedTriggerGroup] = useState('');
  const [suspectedTriggerName, setSuspectedTriggerName] = useState('');
  const [previousReaction, setPreviousReaction] = useState<YesNoChoice>('');
  const [allergyHistoryDetails, setAllergyHistoryDetails] = useState('');
  const [anaphylaxisHistoryDetails, setAnaphylaxisHistoryDetails] =
    useState('');

  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  const exams = useMemo(() => examsQuery.data ?? [], [examsQuery.data]);
  const activeExam = useMemo(() => {
    if (routeExamId) {
      const matched = exams.find(item => item.exam_id === routeExamId);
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

  const uas7Query = useQuery({
    queryKey: UAS7_QUERY_KEYS.history({
      patient_id: resolvedPatientId,
      medical_record_id: medicalRecordId,
    }),
    queryFn: () =>
      getUas7History({
        patient_id: resolvedPatientId,
        medical_record_id: medicalRecordId,
      }),
    enabled: Boolean(resolvedPatientId),
  });

  const labResultsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.labResults(activeExamId ?? ''),
    queryFn: async () => {
      try {
        return await getLabResults(activeExamId!);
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
    enabled: Boolean(activeExamId),
  });

  const stimulationSessionQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.stimulationSession(
      medicalRecordId,
      activeExamId ?? '',
    ),
    queryFn: async () => {
      try {
        return await getStimulationTestSession(medicalRecordId, activeExamId!);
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
    enabled: Boolean(activeExamId) && recordType === 'MAN',
  });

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

  useEffect(() => {
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    return clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
  }, [medicalRecordId]);

  // Hydrate initial form state from clinicalDraftStore
  useEffect(() => {
    if (hydratedDraft) {
      return;
    }
    const stored = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(stored);
    const diagSection = stored?.sections?.diagnosis as
      | (Partial<ChronicDiagnosis> & Partial<AcuteDiagnosis>)
      | undefined;

    if (diagSection) {
      if (
        diagSection.primary_diagnosis &&
        CHRONIC_PRIMARY_DIAGNOSES.includes(diagSection.primary_diagnosis)
      ) {
        setPrimaryDiagnosis(diagSection.primary_diagnosis);
      }
      if (
        diagSection.csu_subtype &&
        CSU_SUBTYPES.includes(diagSection.csu_subtype)
      ) {
        setCsuSubtype(diagSection.csu_subtype);
      }
      const nextFlags: CinduFlagsState = { ...DEFAULT_CINDU_FLAGS };
      for (const key of CINDU_FLAG_KEYS) {
        nextFlags[key] = Boolean(diagSection[key]);
      }
      cinduFlagsRef.current = nextFlags;
      setCinduFlags(nextFlags);
      if (diagSection.other_inducible_urticaria_details) {
        setOtherCinduDetails(diagSection.other_inducible_urticaria_details);
      }

      const nextAcuteFlags = {
        diagnosed_anaphylactic_shock: Boolean(
          diagSection.diagnosed_anaphylactic_shock,
        ),
        diagnosed_anaphylaxis: Boolean(diagSection.diagnosed_anaphylaxis),
        diagnosed_severe_acute_urticaria: Boolean(
          diagSection.diagnosed_severe_acute_urticaria,
        ),
        diagnosed_common_acute_urticaria: Boolean(
          diagSection.diagnosed_common_acute_urticaria,
        ),
      };
      acuteFlagsRef.current = nextAcuteFlags;
      setAcuteFlags(nextAcuteFlags);
      if (diagSection.hospitalized != null) {
        setHospitalized(diagSection.hospitalized ? 'yes' : 'no');
      }
      if (diagSection.suspected_trigger_this_episode != null) {
        setSuspectedTriggerThisEpisode(
          diagSection.suspected_trigger_this_episode ? 'yes' : 'no',
        );
      }
      if (diagSection.suspected_trigger_group) {
        setSuspectedTriggerGroup(diagSection.suspected_trigger_group);
      }
      if (diagSection.suspected_trigger_name) {
        setSuspectedTriggerName(diagSection.suspected_trigger_name);
      }
      if (diagSection.previous_reaction != null) {
        setPreviousReaction(diagSection.previous_reaction ? 'yes' : 'no');
      }
      if (diagSection.allergy_history_details) {
        setAllergyHistoryDetails(diagSection.allergy_history_details);
      }
      if (diagSection.anaphylaxis_history_details) {
        setAnaphylaxisHistoryDetails(diagSection.anaphylaxis_history_details);
      }
    }
    setHydratedDraft(true);
  }, [hydratedDraft, medicalRecordId]);

  const chronicMutation = useMutation({
    mutationFn: (payload: UpsertChronicDiagnosisPayload) =>
      upsertChronicDiagnosis(payload),
    onSuccess: saved => {
      setActionError(null);
      const afterRemove = clinicalDraftStore.removePendingOp(
        medicalRecordId,
        'diagnosis:main',
      );
      const remainingOps = afterRemove?.pendingOps?.length ?? 0;
      const nextDraft = clinicalDraftStore.saveDraftSection(
        medicalRecordId,
        'diagnosis',
        saved,
        { syncState: remainingOps > 0 ? 'local_draft' : 'synced' },
      );
      setDraftState(nextDraft);
      setToastMessage('Đã lưu chẩn đoán xác định (MAN).');
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const opPayload: Record<string, unknown> = { ...variables };
      delete opPayload.record_id;
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'diagnosis:main',
          type: 'upsert_chronic_diagnosis',
          examId: activeExamId ?? null,
          payload: opPayload,
        },
        { syncState: 'sync_error', errorMessage: msg },
      );
      setDraftState(errored);
    },
  });

  const acuteMutation = useMutation({
    mutationFn: (payload: UpsertAcuteDiagnosisPayload) =>
      upsertAcuteDiagnosis(payload),
    onSuccess: saved => {
      setActionError(null);
      const afterRemove = clinicalDraftStore.removePendingOp(
        medicalRecordId,
        'diagnosis:main',
      );
      const remainingOps = afterRemove?.pendingOps?.length ?? 0;
      const nextDraft = clinicalDraftStore.saveDraftSection(
        medicalRecordId,
        'diagnosis',
        saved,
        { syncState: remainingOps > 0 ? 'local_draft' : 'synced' },
      );
      setDraftState(nextDraft);
      setToastMessage('Đã lưu chẩn đoán xác định (CAP).');
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const opPayload: Record<string, unknown> = { ...variables };
      delete opPayload.record_id;
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'diagnosis:main',
          type: 'upsert_acute_diagnosis',
          examId: activeExamId ?? null,
          payload: opPayload,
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
        testID="doctor-diagnosis-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải dữ liệu chẩn đoán..."
          testID="diagnosis-loading"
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
        testID="doctor-diagnosis-screen"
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
          testID="diagnosis-error"
        />
      </ScreenContainer>
    );
  }

  const patientName =
    detail?.patient_name ??
    (resolvedPatientId ? `Bệnh nhân ${resolvedPatientId}` : 'Bệnh nhân');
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
  const isPending = resolvedStatus === 'pending';
  const isEditBlocked = isLocked || isOtherDoctorAssigned || isPending;

  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  const completedSteps: ClinicalStepRouteName[] = STEP_DRAFT_MAP.filter(item =>
    Boolean(draftState?.sections?.[item.draftKey]),
  ).map(item => item.routeName);

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  // Decision-support summary values
  const uas7Entries = uas7Query.data ?? [];
  const uas7Total =
    uas7Entries.length > 0 ? calculateSevenDayTotal(uas7Entries) : null;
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
  const uctScore =
    hasBackendProms && !hasPendingPromsOp
      ? promsQuery.data?.uct_score ?? localProms?.uct ?? null
      : localProms?.uct ?? null;
  const uas7UctText =
    uas7Total !== null || uctScore !== null
      ? `${uas7Total ?? '—'} / ${uctScore ?? '—'}`
      : 'Chưa ghi nhận';

  const draftLabs = draftState?.sections?.labs as
    | Record<string, unknown>
    | undefined;
  const draftCindu = draftState?.sections?.cindu as
    | Record<string, unknown>
    | undefined;
  const asstSummary = formatAsstSummary(labResultsQuery.data, draftLabs);
  const antiTpoSummary = formatAntiTpoSummary(labResultsQuery.data, draftLabs);
  const cinduSummary = formatCinduSummary(
    stimulationSessionQuery.data,
    draftCindu,
  );

  const hasCsuComponent =
    primaryDiagnosis === 'CSU' || primaryDiagnosis === 'CSU + CIndU';

  const buildChronicPayload = (
    overrides?: Partial<{
      primary: ChronicPrimaryDiagnosis | '';
      subtype: CsuSubtype | '';
      flags: CinduFlagsState;
      otherDetails: string;
    }>,
  ): UpsertChronicDiagnosisPayload => {
    const nextPrimary = overrides?.primary ?? primaryDiagnosis;
    const nextHasCsu = nextPrimary === 'CSU' || nextPrimary === 'CSU + CIndU';
    const nextSubtype = overrides?.subtype ?? csuSubtype;
    const nextFlags = overrides?.flags ?? cinduFlags;
    const nextOther = overrides?.otherDetails ?? otherCinduDetails;
    const group2 = draftState?.sections?.group2_orientation as
      | { disease_course_manifestation?: DiseaseCourseManifestation | null }
      | undefined;
    const existingDiag = draftState?.sections?.diagnosis as
      | Partial<ChronicDiagnosis>
      | undefined;

    return {
      record_id: medicalRecordId,
      primary_diagnosis: nextPrimary || null,
      csu_subtype: nextHasCsu ? nextSubtype || null : null,
      dermographism: nextFlags.dermographism,
      cholinergic_urticaria: nextFlags.cholinergic_urticaria,
      cold_urticaria: nextFlags.cold_urticaria,
      adrenergic_urticaria: nextFlags.adrenergic_urticaria,
      aquagenic_urticaria: nextFlags.aquagenic_urticaria,
      solar_urticaria: nextFlags.solar_urticaria,
      other_inducible_urticaria: nextFlags.other_inducible_urticaria,
      other_inducible_urticaria_details: nextFlags.other_inducible_urticaria
        ? nextOther.trim() || null
        : null,
      disease_course_manifestation:
        existingDiag?.disease_course_manifestation ??
        group2?.disease_course_manifestation ??
        null,
    };
  };

  const buildAcutePayload = (
    overrides?: Partial<{
      flags: Record<AcuteSeverityFlagKey, boolean>;
      hosp: YesNoChoice;
      trigEp: YesNoChoice;
      trigGroup: string;
      trigName: string;
      prevReact: YesNoChoice;
      allergyDetails: string;
      anaphylaxisDetails: string;
    }>,
  ): UpsertAcuteDiagnosisPayload => {
    const nextFlags = overrides?.flags ?? acuteFlags;
    const nextHosp = overrides?.hosp ?? hospitalized;
    const nextTrigEp = overrides?.trigEp ?? suspectedTriggerThisEpisode;
    const nextTrigGroup = overrides?.trigGroup ?? suspectedTriggerGroup;
    const nextTrigName = overrides?.trigName ?? suspectedTriggerName;
    const nextPrev = overrides?.prevReact ?? previousReaction;
    const nextAllergy = overrides?.allergyDetails ?? allergyHistoryDetails;
    const nextAna = overrides?.anaphylaxisDetails ?? anaphylaxisHistoryDetails;

    return {
      record_id: medicalRecordId,
      diagnosed_anaphylactic_shock: nextFlags.diagnosed_anaphylactic_shock,
      diagnosed_anaphylaxis: nextFlags.diagnosed_anaphylaxis,
      diagnosed_severe_acute_urticaria:
        nextFlags.diagnosed_severe_acute_urticaria,
      diagnosed_common_acute_urticaria:
        nextFlags.diagnosed_common_acute_urticaria,
      hospitalized: nextHosp === '' ? null : nextHosp === 'yes',
      suspected_trigger_this_episode:
        nextTrigEp === '' ? null : nextTrigEp === 'yes',
      suspected_trigger_group: nextTrigGroup.trim() || null,
      suspected_trigger_name: nextTrigName.trim() || null,
      previous_reaction: nextPrev === '' ? null : nextPrev === 'yes',
      allergy_history_details: nextAllergy.trim() || null,
      anaphylaxis_history_details: nextAna.trim() || null,
    };
  };

  const persistLocalDiagnosisDraft = (
    payload: UpsertChronicDiagnosisPayload | UpsertAcuteDiagnosisPayload,
  ) => {
    const updated = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'diagnosis',
      payload,
      { syncState: 'local_draft' },
    );
    setDraftState(updated);
  };

  const handleSelectPrimaryDiagnosis = (value: ChronicPrimaryDiagnosis) => {
    if (isEditBlocked) {
      return;
    }
    const nextHasCsu = value === 'CSU' || value === 'CSU + CIndU';
    const nextSubtype = nextHasCsu ? csuSubtype : '';
    setPrimaryDiagnosis(value);
    if (!nextHasCsu) {
      setCsuSubtype('');
    }
    persistLocalDiagnosisDraft(
      buildChronicPayload({ primary: value, subtype: nextSubtype }),
    );
  };

  const handleSelectCsuSubtype = (value: CsuSubtype) => {
    if (isEditBlocked) {
      return;
    }
    setCsuSubtype(value);
    persistLocalDiagnosisDraft(buildChronicPayload({ subtype: value }));
  };

  const handleToggleCinduFlag = (key: CinduFlagKey) => {
    if (isEditBlocked) {
      return;
    }
    const nextFlags = {
      ...cinduFlagsRef.current,
      [key]: !cinduFlagsRef.current[key],
    };
    cinduFlagsRef.current = nextFlags;
    setCinduFlags(nextFlags);
    persistLocalDiagnosisDraft(buildChronicPayload({ flags: nextFlags }));
  };

  const handleToggleAcuteFlag = (key: AcuteSeverityFlagKey) => {
    if (isEditBlocked) {
      return;
    }
    const nextFlags = {
      ...acuteFlagsRef.current,
      [key]: !acuteFlagsRef.current[key],
    };
    acuteFlagsRef.current = nextFlags;
    setAcuteFlags(nextFlags);
    persistLocalDiagnosisDraft(buildAcutePayload({ flags: nextFlags }));
  };

  const handleSaveDiagnosis = () => {
    if (isEditBlocked) {
      return;
    }
    setActionError(null);

    if (recordType === 'CAP') {
      const payload = buildAcutePayload();
      persistLocalDiagnosisDraft(payload);
      if (isOffline) {
        const opPayload: Record<string, unknown> = { ...payload };
        delete opPayload.record_id;
        const queued = clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
          opKey: 'diagnosis:main',
          type: 'upsert_acute_diagnosis',
          examId: activeExamId ?? null,
          payload: opPayload,
        });
        setDraftState(queued);
        setToastMessage('Đã lưu nháp cục bộ (ngoại tuyến).');
        return;
      }
      acuteMutation.mutate(payload);
      return;
    }

    if (!primaryDiagnosis) {
      setActionError('Vui lòng chọn chẩn đoán chính trước khi lưu.');
      return;
    }
    const payload = buildChronicPayload();
    persistLocalDiagnosisDraft(payload);
    if (isOffline) {
      const opPayload: Record<string, unknown> = { ...payload };
      delete opPayload.record_id;
      const queued = clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
        opKey: 'diagnosis:main',
        type: 'upsert_chronic_diagnosis',
        examId: activeExamId ?? null,
        payload: opPayload,
      });
      setDraftState(queued);
      setToastMessage('Đã lưu nháp cục bộ (ngoại tuyến).');
      return;
    }
    chronicMutation.mutate(payload);
  };

  const handleGoToTreatment = () => {
    navigation.navigate('DoctorTreatment', forwardParams);
  };

  const isSaving = chronicMutation.isPending || acuteMutation.isPending;

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-diagnosis-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="diagnosis-patient-strip"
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
        testID="diagnosis-step-nav"
        currentStep="DoctorDiagnosis"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorDiagnosis') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="diagnosis-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="diagnosis-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isPending ? (
        <AlertBox
          testID="diagnosis-guard-pending"
          tone="warn"
          title="Hồ sơ đang chờ tiếp nhận"
          message="Vui lòng tiếp nhận ca khám tại Tổng quan bệnh án trước khi lưu chẩn đoán."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="diagnosis-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật chẩn đoán."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="diagnosis-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ đã ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", toàn bộ thao tác chỉnh sửa đã bị khóa.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Decision Support Summary Card */}
      <WarmCard
        testID="diagnosis-summary-card"
        variant="summary"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <Text
          style={[
            styles.summaryTitle,
            {
              color: theme.colors.primary,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
            },
          ]}
        >
          Tóm tắt dữ liệu hỗ trợ quyết định
        </Text>
        <KeyValueRow label="UAS7 / UCT" value={uas7UctText} />
        <KeyValueRow label="ASST" value={asstSummary} />
        <KeyValueRow label="Anti-TPO" value={antiTpoSummary} />
        <KeyValueRow label="CIndU" value={cinduSummary} showDivider={false} />
      </WarmCard>

      <AlertBox
        testID="diagnosis-disclaimer-alert"
        tone="info"
        message="Hệ thống chỉ tóm tắt dữ liệu. Chẩn đoán cuối cùng do bác sĩ xác nhận."
        style={{ marginBottom: theme.spacing.md }}
      />

      {recordType === 'MAN' ? (
        <>
          <WarmCard
            testID="diagnosis-man-primary-card"
            style={{ marginBottom: theme.spacing.sm }}
          >
            <Text
              style={[
                styles.sectionHeading,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Chẩn đoán chính
            </Text>
            <View style={{ gap: theme.spacing.sm }}>
              {PRIMARY_DIAGNOSIS_OPTIONS.map(option => {
                const selected = primaryDiagnosis === option.value;
                return (
                  <Pressable
                    key={option.value}
                    testID={`diagnosis-primary-${option.value}`}
                    disabled={isEditBlocked}
                    onPress={() => handleSelectPrimaryDiagnosis(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected,
                      disabled: isEditBlocked,
                    }}
                    style={({ pressed }) => [
                      styles.diagOption,
                      {
                        minHeight: theme.touchTarget.button,
                        borderRadius: theme.radii.md,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: isEditBlocked
                          ? theme.colors.disabledBackground
                          : selected
                          ? theme.colors.primarySoft
                          : theme.colors.surface,
                        opacity: pressed && !isEditBlocked ? 0.88 : 1,
                      },
                    ]}
                  >
                    <View style={styles.diagOptionRow}>
                      <View style={styles.diagOptionBody}>
                        <Text
                          style={[
                            styles.diagOptionTitle,
                            {
                              color: selected
                                ? theme.colors.primary
                                : theme.colors.text,
                              fontFamily: theme.typography.fontFamily.extrabold,
                              fontWeight: theme.typography.fontWeight.extrabold,
                            },
                          ]}
                        >
                          {option.label}
                        </Text>
                        <Text
                          style={[
                            styles.diagOptionDesc,
                            {
                              color: theme.colors.textMuted,
                              fontFamily: theme.typography.fontFamily.regular,
                            },
                          ]}
                        >
                          {option.description}
                        </Text>
                      </View>
                      {selected ? (
                        <AppIcon
                          name="check-circle"
                          size={20}
                          color={theme.colors.primary}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </WarmCard>

          {hasCsuComponent ? (
            <WarmCard
              testID="diagnosis-csu-subtype-section"
              style={{ marginBottom: theme.spacing.sm }}
            >
              <Text
                style={[
                  styles.sectionHeading,
                  {
                    color: theme.colors.text,
                    fontFamily: theme.typography.fontFamily.extrabold,
                    fontWeight: theme.typography.fontWeight.extrabold,
                  },
                ]}
              >
                Phân nhóm CSU
              </Text>
              <View style={{ gap: theme.spacing.sm }}>
                {CSU_SUBTYPES.map(subtype => {
                  const selected = csuSubtype === subtype;
                  return (
                    <Pressable
                      key={subtype}
                      testID={`diagnosis-subtype-${subtype}`}
                      disabled={isEditBlocked}
                      onPress={() => handleSelectCsuSubtype(subtype)}
                      accessibilityRole="radio"
                      accessibilityState={{
                        selected,
                        disabled: isEditBlocked,
                      }}
                      style={({ pressed }) => [
                        styles.diagOption,
                        {
                          minHeight: theme.touchTarget.button,
                          borderRadius: theme.radii.md,
                          borderColor: selected
                            ? theme.colors.primary
                            : theme.colors.border,
                          backgroundColor: isEditBlocked
                            ? theme.colors.disabledBackground
                            : selected
                            ? theme.colors.primarySoft
                            : theme.colors.surface,
                          opacity: pressed && !isEditBlocked ? 0.88 : 1,
                        },
                      ]}
                    >
                      <View style={styles.diagOptionRow}>
                        <Text
                          style={[
                            styles.diagOptionTitle,
                            {
                              color: selected
                                ? theme.colors.primary
                                : theme.colors.text,
                              fontFamily: selected
                                ? theme.typography.fontFamily.extrabold
                                : theme.typography.fontFamily.semibold,
                              fontWeight: selected
                                ? theme.typography.fontWeight.extrabold
                                : theme.typography.fontWeight.semibold,
                            },
                          ]}
                        >
                          {CSU_SUBTYPE_LABELS[subtype]}
                        </Text>
                        {selected ? (
                          <AppIcon
                            name="check"
                            size={18}
                            color={theme.colors.primary}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </WarmCard>
          ) : null}

          <WarmCard
            testID="diagnosis-cindu-flags-card"
            style={{ marginBottom: theme.spacing.md }}
          >
            <Text
              style={[
                styles.sectionHeading,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              CIndU kèm theo (chọn nhiều)
            </Text>
            <View style={[styles.chipWrap, { gap: theme.spacing.sm }]}>
              {CINDU_FLAG_KEYS.map(flagKey => (
                <FilterChip
                  key={flagKey}
                  testID={`diagnosis-cindu-${flagKey}`}
                  label={CINDU_FLAG_LABELS[flagKey]}
                  selected={cinduFlags[flagKey]}
                  tone="ink"
                  disabled={isEditBlocked}
                  onPress={() => handleToggleCinduFlag(flagKey)}
                />
              ))}
            </View>

            {cinduFlags.other_inducible_urticaria ? (
              <FormField
                testID="diagnosis-other-cindu-input"
                label="Chi tiết mày đay cảm ứng khác"
                placeholder="Nhập loại mày đay cảm ứng khác..."
                value={otherCinduDetails}
                editable={!isEditBlocked}
                onChangeText={text => {
                  setOtherCinduDetails(text);
                  persistLocalDiagnosisDraft(
                    buildChronicPayload({ otherDetails: text }),
                  );
                }}
                containerStyle={{ marginTop: theme.spacing.md }}
              />
            ) : null}
          </WarmCard>
        </>
      ) : (
        <>
          <WarmCard
            testID="diagnosis-cap-severity-card"
            style={{ marginBottom: theme.spacing.sm }}
          >
            <Text
              style={[
                styles.sectionHeading,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Phân loại chẩn đoán cấp tính (CAP)
            </Text>
            <View
              style={[
                styles.chipWrap,
                { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
              ]}
            >
              {ACUTE_DIAGNOSIS_FLAGS.map(item => (
                <FilterChip
                  key={item.key}
                  testID={`diagnosis-cap-flag-${item.key}`}
                  label={item.label}
                  selected={acuteFlags[item.key]}
                  tone="ink"
                  disabled={isEditBlocked}
                  onPress={() => handleToggleAcuteFlag(item.key)}
                />
              ))}
            </View>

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
              Nhập viện điều trị?
            </Text>
            <SegmentedControl
              testID="diagnosis-cap-hospitalized-control"
              options={[
                {
                  value: 'no',
                  label: 'Không',
                  testID: 'diagnosis-cap-hospitalized-no',
                },
                {
                  value: 'yes',
                  label: 'Có',
                  testID: 'diagnosis-cap-hospitalized-yes',
                },
              ]}
              value={hospitalized}
              disabled={isEditBlocked}
              onChange={val => {
                if (val === 'yes' || val === 'no') {
                  setHospitalized(val);
                  persistLocalDiagnosisDraft(buildAcutePayload({ hosp: val }));
                }
              }}
            />
          </WarmCard>

          <WarmCard
            testID="diagnosis-cap-trigger-card"
            style={{ marginBottom: theme.spacing.md }}
          >
            <Text
              style={[
                styles.sectionHeading,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Yếu tố khởi phát & tiền sử phản ứng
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
              Có yếu tố khởi phát nghi ngờ đợt này?
            </Text>
            <SegmentedControl
              testID="diagnosis-cap-trigger-control"
              options={[
                {
                  value: 'no',
                  label: 'Không',
                  testID: 'diagnosis-cap-trigger-no',
                },
                {
                  value: 'yes',
                  label: 'Có',
                  testID: 'diagnosis-cap-trigger-yes',
                },
              ]}
              value={suspectedTriggerThisEpisode}
              disabled={isEditBlocked}
              onChange={val => {
                if (val === 'yes' || val === 'no') {
                  setSuspectedTriggerThisEpisode(val);
                  persistLocalDiagnosisDraft(
                    buildAcutePayload({ trigEp: val }),
                  );
                }
              }}
              style={{ marginBottom: theme.spacing.md }}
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
              Nhóm tác nhân nghi ngờ
            </Text>
            <View
              style={[
                styles.chipWrap,
                { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
              ]}
            >
              {TRIGGER_GROUP_OPTIONS.map(group => (
                <FilterChip
                  key={group}
                  testID={`diagnosis-cap-trigger-group-${group}`}
                  label={group}
                  selected={suspectedTriggerGroup === group}
                  tone="teal"
                  disabled={isEditBlocked}
                  onPress={() => {
                    const next = suspectedTriggerGroup === group ? '' : group;
                    setSuspectedTriggerGroup(next);
                    persistLocalDiagnosisDraft(
                      buildAcutePayload({ trigGroup: next }),
                    );
                  }}
                />
              ))}
            </View>

            <FormField
              testID="diagnosis-cap-trigger-name-input"
              label="Tên tác nhân nghi ngờ"
              value={suspectedTriggerName}
              editable={!isEditBlocked}
              onChangeText={text => {
                setSuspectedTriggerName(text);
                persistLocalDiagnosisDraft(
                  buildAcutePayload({ trigName: text }),
                );
              }}
              containerStyle={{ marginBottom: theme.spacing.md }}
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
              Tiền sử phản ứng trước đây?
            </Text>
            <SegmentedControl
              testID="diagnosis-cap-previous-reaction-control"
              options={YES_NO_OPTIONS}
              value={previousReaction}
              disabled={isEditBlocked}
              onChange={val => {
                if (val === 'yes' || val === 'no') {
                  setPreviousReaction(val);
                  persistLocalDiagnosisDraft(
                    buildAcutePayload({ prevReact: val }),
                  );
                }
              }}
              style={{ marginBottom: theme.spacing.md }}
            />

            <FormField
              testID="diagnosis-cap-allergy-details-input"
              label="Chi tiết tiền sử dị ứng"
              placeholder="Mô tả các phản ứng dị ứng trước đó..."
              value={allergyHistoryDetails}
              editable={!isEditBlocked}
              onChangeText={text => {
                setAllergyHistoryDetails(text);
                persistLocalDiagnosisDraft(
                  buildAcutePayload({ allergyDetails: text }),
                );
              }}
              containerStyle={{ marginBottom: theme.spacing.md }}
            />

            <FormField
              testID="diagnosis-cap-anaphylaxis-details-input"
              label="Chi tiết tiền sử phản vệ"
              placeholder="Ghi chú nếu từng có sốc / phản vệ..."
              value={anaphylaxisHistoryDetails}
              editable={!isEditBlocked}
              onChangeText={text => {
                setAnaphylaxisHistoryDetails(text);
                persistLocalDiagnosisDraft(
                  buildAcutePayload({ anaphylaxisDetails: text }),
                );
              }}
            />
          </WarmCard>
        </>
      )}

      <View style={{ gap: theme.spacing.sm }}>
        <LargeButton
          testID="diagnosis-save-button"
          label="Lưu chẩn đoán xác định"
          variant="surface"
          loading={isSaving}
          disabled={isEditBlocked || isSaving}
          onPress={handleSaveDiagnosis}
        />
        <LargeButton
          testID="diagnosis-next-treatment-button"
          label="Tiếp: Điều trị"
          variant="primary"
          onPress={handleGoToTreatment}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryTitle: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  sectionHeading: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 11,
  },
  fieldLabel: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 7,
  },
  diagOption: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    justifyContent: 'center',
  },
  diagOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  diagOptionBody: {
    flex: 1,
  },
  diagOptionTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  diagOptionDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
