import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PROMS_SCORE_BOUNDS,
  type ClinicalDraftRecord,
  type ClinicalRecordType,
  type ExamRecord,
  type PromsLocalScores,
  type PromsScaleKey,
  type StimulationTestResultInput,
  type StimulationTestResultItem,
  type StimulationTestSessionDetail,
  type TestTypeItem,
  type UpsertPromsPayload,
  type UpsertStimulationTestSessionPayload,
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
  ErrorBanner,
  FormField,
  LargeButton,
  MetricTile,
  ScreenContainer,
  SectionHeader,
  SegmentedControl,
  StateView,
  StatusBadge,
  ToastBanner,
  WarmCard,
  type SegmentedOption,
} from '../../../core/ui';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getDoctorCaseDetail,
} from '../../doctor/api/doctorCaseDetailRepository';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import { promsLocalAdapter } from '../adapters/promsLocalAdapter';
import {
  createStimulationTestResults,
  deleteStimulationTestResult,
  DOCTOR_CLINICAL_QUERY_KEYS,
  getStimulationTestSession,
  getTestTypes,
  updateStimulationTestResult,
  upsertStimulationTestSession,
} from '../api/clinicalCatalogRepository';
import {
  getDoctorClinicalErrorMessage,
  getExamProms,
  getExamsByRecord,
  upsertExamProms,
} from '../api/examRepository';
import {
  CLINICAL_STEPS,
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { DoctorStimulationTestSheet } from '../components/DoctorStimulationTestSheet';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorCinduTestScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorCinduTest'
>;

type BoolChoice = 'yes' | 'no' | '';

const STEP_DRAFT_KEYS: Partial<Record<ClinicalStepRouteName, string>> = {
  DoctorClinicalRecordHub: 'group1_storage',
  DoctorWheal: 'wheal',
  DoctorAngioedema: 'angioedema',
  DoctorHistory: 'history',
  DoctorPhysicalExam: 'physicalExam',
  DoctorLabs: 'labs',
  DoctorCinduTest: 'cindu',
  DoctorDiagnosis: 'diagnosis',
  DoctorTreatment: 'treatment',
  DoctorPhotos: 'photos',
  DoctorFollowUp: 'followUp',
};

function buildDiscontinuedOptions(
  prefix: string,
): ReadonlyArray<SegmentedOption<'yes' | 'no'>> {
  return [
    { value: 'yes', label: 'Có', testID: `${prefix}-yes` },
    { value: 'no', label: 'Không', testID: `${prefix}-no` },
  ];
}

const ANTIHISTAMINE_OPTIONS = buildDiscontinuedOptions('cindu-antihistamine');
const CORTICOSTEROID_OPTIONS = buildDiscontinuedOptions('cindu-corticosteroid');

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

function parseOptionalDays(
  raw: string,
  label: string,
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { value: null, error: `${label} phải là số ngày >= 0.` };
  }
  return { value: Math.round(parsed), error: null };
}

function validatePromsInput(
  scale: PromsScaleKey,
  raw: string,
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  const { min, max } = PROMS_SCORE_BOUNDS[scale];
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return {
      value: null,
      error: `Điểm ${scale} phải nằm trong khoảng ${min}–${max}.`,
    };
  }
  return { value: parsed, error: null };
}

function formatResultThreshold(
  item: StimulationTestResultItem,
  testType?: TestTypeItem,
): string {
  const parts: string[] = [];
  if (testType?.procedure_method) {
    parts.push(testType.procedure_method);
  }
  parts.push(item.result === 'Duong tinh' ? 'Dương tính' : 'Âm tính');
  if (item.numeric_threshold != null) {
    parts.push(
      item.unit
        ? `ngưỡng ${item.numeric_threshold} ${item.unit}`
        : `ngưỡng ${item.numeric_threshold}`,
    );
  } else if (item.text_threshold) {
    parts.push(`ngưỡng: ${item.text_threshold}`);
  }
  return parts.join(' · ');
}

function formatNrsLine(item: StimulationTestResultItem): string | null {
  const nrs: string[] = [];
  if (item.itch_nrs_score != null) {
    nrs.push(`Ngứa ${item.itch_nrs_score}/10`);
  }
  if (item.pain_nrs_score != null) {
    nrs.push(`Đau ${item.pain_nrs_score}/10`);
  }
  if (item.burning_nrs_score != null) {
    nrs.push(`Rát ${item.burning_nrs_score}/10`);
  }
  return nrs.length > 0 ? `NRS: ${nrs.join(' · ')}` : null;
}

/**
 * Doctor CIndU Provocation Test & PROMS Screen (`#cindu` in Warm Paper & Ink V3).
 * Displays only selected provocation tests (not all 7), manages pre-test drug discontinuation,
 * integrates `DoctorStimulationTestSheet` (`testSheet`), and edits/validates 4 PROMS scales.
 */
export function DoctorCinduTestScreen({
  route,
  navigation,
}: DoctorCinduTestScreenProps): React.JSX.Element {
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
  const [antiDiscontinued, setAntiDiscontinued] = useState<BoolChoice>('');
  const [antiDays, setAntiDays] = useState('');
  const [antiDaysError, setAntiDaysError] = useState<string | null>(null);
  const [corticoDiscontinued, setCorticoDiscontinued] =
    useState<BoolChoice>('');
  const [corticoDays, setCorticoDays] = useState('');
  const [corticoDaysError, setCorticoDaysError] = useState<string | null>(null);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingResult, setEditingResult] =
    useState<StimulationTestResultItem | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [promsScores, setPromsScores] = useState<PromsLocalScores | null>(null);
  const [promsEditing, setPromsEditing] = useState(false);
  const [uctInput, setUctInput] = useState('');
  const [aectInput, setAectInput] = useState('');
  const [dlqiInput, setDlqiInput] = useState('');
  const [cuQ2olInput, setCuQ2olInput] = useState('');
  const [promsErrors, setPromsErrors] = useState<
    Partial<Record<PromsScaleKey, string>>
  >({});

  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hydratedSessionKey, setHydratedSessionKey] = useState<string | null>(
    null,
  );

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

  const testTypesQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.testTypes(),
    queryFn: () => getTestTypes(),
  });

  const exams = useMemo(() => examsQuery.data ?? [], [examsQuery.data]);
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

  const activeExamId = activeExam?.exam_id ?? routeExamId;
  const detail = detailQuery.data;
  const recordType = inferRecordType(exams, detail);

  const promsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examProms(activeExamId ?? ''),
    queryFn: () => getExamProms(activeExamId!),
    enabled: Boolean(activeExamId) && recordType === 'MAN',
  });

  const sessionQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.stimulationSession(
      medicalRecordId,
      activeExamId ?? 'none',
    ),
    enabled: Boolean(activeExamId) && recordType === 'MAN',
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
  });

  const persistCinduDraft = (
    patch: Record<string, unknown>,
    syncState: 'synced' | 'local_draft' = 'local_draft',
  ) => {
    const existingSection =
      (clinicalDraftStore.getDraft(medicalRecordId)?.sections?.cindu as
        | Record<string, unknown>
        | undefined) ?? {};
    const saved = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'cindu',
      { ...existingSection, ...patch },
      { syncState },
    );
    setDraftState(saved);
    return saved;
  };

  useEffect(() => {
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    return clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
  }, [medicalRecordId]);

  useEffect(() => {
    const loadedProms = promsLocalAdapter.getScores(
      medicalRecordId,
      activeExamId,
    );
    setPromsScores(loadedProms);
    if (loadedProms) {
      setUctInput(loadedProms.uct != null ? String(loadedProms.uct) : '');
      setAectInput(loadedProms.aect != null ? String(loadedProms.aect) : '');
      setDlqiInput(loadedProms.dlqi != null ? String(loadedProms.dlqi) : '');
      setCuQ2olInput(
        loadedProms.cuQ2ol != null ? String(loadedProms.cuQ2ol) : '',
      );
    }
  }, [medicalRecordId, activeExamId]);

  useEffect(() => {
    if (!promsQuery.data || promsEditing) {
      return;
    }
    const synced = promsLocalAdapter.syncFromBackend(
      medicalRecordId,
      promsQuery.data,
    );
    setPromsScores(synced);
    setUctInput(synced.uct != null ? String(synced.uct) : '');
    setAectInput(synced.aect != null ? String(synced.aect) : '');
    setDlqiInput(synced.dlqi != null ? String(synced.dlqi) : '');
    setCuQ2olInput(synced.cuQ2ol != null ? String(synced.cuQ2ol) : '');
  }, [medicalRecordId, promsQuery.data, promsEditing]);

  useEffect(() => {
    const session = sessionQuery.data;
    const key = session
      ? `${session.stimulation_test_session_id}:${session.antihistamine_discontinued}:${session.corticosteroid_discontinued}`
      : null;
    if (session && hydratedSessionKey !== key) {
      setHydratedSessionKey(key);
      if (session.antihistamine_discontinued != null) {
        setAntiDiscontinued(session.antihistamine_discontinued ? 'yes' : 'no');
      }
      if (session.antihistamine_discontinuation_days != null) {
        setAntiDays(String(session.antihistamine_discontinuation_days));
      }
      if (session.corticosteroid_discontinued != null) {
        setCorticoDiscontinued(
          session.corticosteroid_discontinued ? 'yes' : 'no',
        );
      }
      if (session.corticosteroid_discontinuation_days != null) {
        setCorticoDays(String(session.corticosteroid_discontinuation_days));
      }
    }
  }, [sessionQuery.data, hydratedSessionKey]);

  const buildSessionPayload =
    (): UpsertStimulationTestSessionPayload | null => {
      let antiParsedDays: number | null = null;
      if (antiDiscontinued === 'yes') {
        const check = parseOptionalDays(antiDays, 'Số ngày ngừng kháng H1');
        if (check.error) {
          setAntiDaysError(check.error);
          return null;
        }
        antiParsedDays = check.value;
      }
      setAntiDaysError(null);

      let corticoParsedDays: number | null = null;
      if (corticoDiscontinued === 'yes') {
        const check = parseOptionalDays(
          corticoDays,
          'Số ngày ngừng Corticosteroid',
        );
        if (check.error) {
          setCorticoDaysError(check.error);
          return null;
        }
        corticoParsedDays = check.value;
      }
      setCorticoDaysError(null);

      return {
        antihistamine_discontinued:
          antiDiscontinued === '' ? null : antiDiscontinued === 'yes',
        antihistamine_discontinuation_days: antiParsedDays,
        corticosteroid_discontinued:
          corticoDiscontinued === '' ? null : corticoDiscontinued === 'yes',
        corticosteroid_discontinuation_days: corticoParsedDays,
      };
    };

  const sessionMutation = useMutation({
    mutationFn: (payload: UpsertStimulationTestSessionPayload) =>
      upsertStimulationTestSession(medicalRecordId, activeExamId!, payload),
    onSuccess: savedSession => {
      setActionError(null);
      const afterRemove = clinicalDraftStore.removePendingOp(
        medicalRecordId,
        'cindu:session',
      );
      const remainingOps = afterRemove?.pendingOps?.length ?? 0;
      persistCinduDraft(
        { session: savedSession },
        remainingOps > 0 ? 'local_draft' : 'synced',
      );
      setToastMessage('Đã lưu điều kiện ngừng thuốc trước test.');
      if (activeExamId) {
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.stimulationSession(
            medicalRecordId,
            activeExamId,
          ),
        });
      }
    },
    onError: (err, variables) => {
      const msg = getDoctorClinicalErrorMessage(err);
      setActionError(msg);
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'cindu:session',
          type: 'upsert_stimulation_session',
          examId: activeExamId ?? null,
          payload: variables as Record<string, unknown>,
        },
        { syncState: 'sync_error', errorMessage: msg },
      );
      setDraftState(errored);
    },
  });

  const savePromsMutation = useMutation({
    mutationFn: (payload: UpsertPromsPayload) =>
      upsertExamProms(activeExamId!, payload),
    onSuccess: saved => {
      setActionError(null);
      const synced = promsLocalAdapter.fromBackendResult(
        medicalRecordId,
        saved,
        { force: true },
      );
      setPromsScores(synced);
      setUctInput(synced.uct != null ? String(synced.uct) : '');
      setAectInput(synced.aect != null ? String(synced.aect) : '');
      setDlqiInput(synced.dlqi != null ? String(synced.dlqi) : '');
      setCuQ2olInput(synced.cuQ2ol != null ? String(synced.cuQ2ol) : '');
      setPromsEditing(false);
      const afterRemove = clinicalDraftStore.removePendingOp(
        medicalRecordId,
        'proms:all',
      );
      const remainingOps = afterRemove?.pendingOps?.length ?? 0;
      persistCinduDraft(
        { proms: synced },
        remainingOps > 0 ? 'local_draft' : 'synced',
      );
      setToastMessage('Đã lưu 4 thang điểm PROMS.');
      if (activeExamId) {
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examProms(activeExamId),
        });
      }
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'proms:all',
          type: 'upsert_proms',
          examId: activeExamId ?? null,
          payload: variables as Record<string, unknown>,
        },
        { syncState: 'sync_error', errorMessage: msg },
      );
      setDraftState(errored);
    },
  });

  const saveResultMutation = useMutation({
    mutationFn: async (params: {
      input: StimulationTestResultInput;
      editingId?: string;
    }) => {
      if (params.editingId) {
        return updateStimulationTestResult(params.editingId, params.input);
      }
      if (!sessionQuery.data) {
        const initPayload = buildSessionPayload() ?? {
          antihistamine_discontinued: null,
          corticosteroid_discontinued: null,
        };
        await upsertStimulationTestSession(
          medicalRecordId,
          activeExamId!,
          initPayload,
        );
      }
      return createStimulationTestResults(medicalRecordId, activeExamId!, {
        items: [params.input],
      });
    },
    onSuccess: () => {
      setSheetError(null);
      setActionError(null);
      setSheetVisible(false);
      setEditingResult(null);
      persistCinduDraft({ updatedAt: new Date().toISOString() }, 'synced');
      setToastMessage(
        editingResult
          ? 'Đã cập nhật kết quả test kích thích.'
          : 'Đã thêm test kích thích.',
      );
      if (activeExamId) {
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.stimulationSession(
            medicalRecordId,
            activeExamId,
          ),
        });
      }
    },
    onError: err => {
      const msg = getDoctorClinicalErrorMessage(err);
      setSheetError(msg);
      const errored = clinicalDraftStore.markDraftSyncError(
        medicalRecordId,
        msg,
      );
      setDraftState(errored);
    },
  });

  const deleteResultMutation = useMutation({
    mutationFn: (resultId: string) => deleteStimulationTestResult(resultId),
    onSuccess: () => {
      setActionError(null);
      persistCinduDraft({ updatedAt: new Date().toISOString() }, 'synced');
      setToastMessage('Đã xóa kết quả test kích thích.');
      if (activeExamId) {
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.stimulationSession(
            medicalRecordId,
            activeExamId,
          ),
        });
      }
    },
    onError: err => {
      setActionError(getDoctorClinicalErrorMessage(err));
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
        testID="doctor-cindu-test-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải dữ liệu test kích thích CIndU..."
          testID="cindu-loading"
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
        testID="doctor-cindu-test-screen"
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
          testID="cindu-error"
        />
      </ScreenContainer>
    );
  }

  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';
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
  const isEditBlocked = isLocked || isPending || isOtherDoctorAssigned;

  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  const completedSteps: ClinicalStepRouteName[] = CLINICAL_STEPS.filter(
    step => {
      const key = STEP_DRAFT_KEYS[step.key];
      return Boolean(key && draftState?.sections?.[key]);
    },
  ).map(step => step.routeName);

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  const testTypes = testTypesQuery.data ?? [];
  const draftCindu = draftState?.sections?.cindu as
    | { results?: StimulationTestResultItem[] }
    | undefined;
  const sessionDetail: StimulationTestSessionDetail | null =
    sessionQuery.data ?? null;
  const selectedResults: StimulationTestResultItem[] =
    sessionDetail?.results ?? draftCindu?.results ?? [];

  const handleSaveSession = () => {
    if (isEditBlocked) {
      return;
    }
    const payload = buildSessionPayload();
    if (!payload) {
      return;
    }
    persistCinduDraft({ session: payload }, 'local_draft');
    if (isOffline) {
      const queued = clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
        opKey: 'cindu:session',
        type: 'upsert_stimulation_session',
        examId: activeExamId ?? null,
        payload: payload as Record<string, unknown>,
      });
      setDraftState(queued);
      setToastMessage('Đã lưu nháp điều kiện ngừng thuốc (ngoại tuyến).');
      return;
    }
    if (!activeExamId) {
      setActionError(
        'Chưa có phiên khám hiện hoạt — vui lòng tạo phiên khám trước khi gửi dữ liệu.',
      );
      return;
    }
    sessionMutation.mutate(payload);
  };

  const handleOpenAddSheet = () => {
    if (isEditBlocked) {
      return;
    }
    setEditingResult(null);
    setSheetError(null);
    setSheetVisible(true);
  };

  const handleOpenEditSheet = (item: StimulationTestResultItem) => {
    if (isEditBlocked) {
      return;
    }
    setEditingResult(item);
    setSheetError(null);
    setSheetVisible(true);
  };

  const handleSubmitTestSheet = (input: StimulationTestResultInput) => {
    if (isOffline) {
      const matchedType = testTypes.find(
        t => t.test_type_id === input.test_type_id,
      );
      const localItem: StimulationTestResultItem = {
        stimulation_test_result_id:
          editingResult?.stimulation_test_result_id ?? `local-${Date.now()}`,
        stimulation_test_session_id:
          sessionDetail?.stimulation_test_session_id ?? 'local-session',
        test_type_id: input.test_type_id,
        test_type_name: matchedType?.test_type_name ?? null,
        result: input.result,
        other_trigger_name: input.other_trigger_name ?? null,
        numeric_threshold: input.numeric_threshold ?? null,
        text_threshold: input.text_threshold ?? null,
        unit: input.unit ?? null,
        itch_nrs_score: input.itch_nrs_score ?? null,
        pain_nrs_score: input.pain_nrs_score ?? null,
        burning_nrs_score: input.burning_nrs_score ?? null,
      };
      const nextResults = editingResult
        ? selectedResults.map(r =>
            r.stimulation_test_result_id ===
            editingResult.stimulation_test_result_id
              ? localItem
              : r,
          )
        : [...selectedResults, localItem];
      persistCinduDraft({ results: nextResults }, 'local_draft');
      setSheetVisible(false);
      setEditingResult(null);
      setToastMessage('Đã lưu nháp test kích thích cục bộ (ngoại tuyến).');
      return;
    }

    if (!activeExamId) {
      setSheetError(
        'Chưa có phiên khám hiện hoạt — vui lòng tạo phiên khám trước khi lưu test.',
      );
      return;
    }

    saveResultMutation.mutate({
      input,
      editingId: editingResult?.stimulation_test_result_id,
    });
  };

  const handleDeleteResult = (resultId: string) => {
    if (isEditBlocked || isOffline) {
      return;
    }
    deleteResultMutation.mutate(resultId);
  };

  const handleSaveProms = () => {
    if (isEditBlocked) {
      return;
    }
    const uctCheck = validatePromsInput('UCT', uctInput);
    const aectCheck = validatePromsInput('AECT', aectInput);
    const dlqiCheck = validatePromsInput('DLQI', dlqiInput);
    const cuQ2olCheck = validatePromsInput('CU-Q2oL', cuQ2olInput);

    const nextErrors: Partial<Record<PromsScaleKey, string>> = {};
    if (uctCheck.error) nextErrors.UCT = uctCheck.error;
    if (aectCheck.error) nextErrors.AECT = aectCheck.error;
    if (dlqiCheck.error) nextErrors.DLQI = dlqiCheck.error;
    if (cuQ2olCheck.error) nextErrors['CU-Q2oL'] = cuQ2olCheck.error;

    setPromsErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      const saved = promsLocalAdapter.saveScores({
        medicalRecordId,
        examId: activeExamId,
        uct: uctCheck.value,
        aect: aectCheck.value,
        dlqi: dlqiCheck.value,
        cuQ2ol: cuQ2olCheck.value,
        source: 'local_adapter',
      });
      setPromsScores(saved);
      const promsPayload: UpsertPromsPayload = {
        uct_score: uctCheck.value,
        aect_score: aectCheck.value,
        dlqi_score: dlqiCheck.value,
        cu_q2ol_score: cuQ2olCheck.value,
      };

      if (isOffline || !activeExamId) {
        persistCinduDraft({ proms: saved }, 'local_draft');
        const queued = clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
          opKey: 'proms:all',
          type: 'upsert_proms',
          examId: activeExamId ?? null,
          payload: promsPayload as Record<string, unknown>,
        });
        setDraftState(queued);
        setPromsEditing(false);
        setToastMessage('Đã lưu nháp 4 thang điểm PROMS (ngoại tuyến).');
        return;
      }

      if (recordType === 'MAN') {
        setActionError(null);
        savePromsMutation.mutate(promsPayload);
        return;
      }

      setPromsEditing(false);
      const hasPending =
        clinicalDraftStore.getPendingOps(medicalRecordId).length > 0;
      persistCinduDraft(
        { proms: saved },
        hasPending ? 'local_draft' : 'synced',
      );
      setToastMessage('Đã lưu 4 thang điểm PROMS.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Không thể lưu thang điểm PROMS.',
      );
    }
  };

  const handleNextDiagnosis = () => {
    const hasPending =
      clinicalDraftStore.getPendingOps(medicalRecordId).length > 0;
    persistCinduDraft(
      {
        results: selectedResults,
        proms: promsScores,
      },
      isOffline || hasPending ? 'local_draft' : 'synced',
    );
    navigation.navigate('DoctorDiagnosis', forwardParams);
  };

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-cindu-test-screen"
      isOffline={isOffline}
    >
      <View style={styles.headerBlock}>
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
            },
          ]}
        >
          Test kích thích CIndU
        </Text>
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textMuted,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          Hiện test khi cần, không dàn cả 7
        </Text>
      </View>

      <PatientStrip
        testID="cindu-patient-strip"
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
        testID="cindu-step-nav"
        currentStep="DoctorCinduTest"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorCinduTest') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="cindu-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="cindu-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="cindu-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật test CIndU và PROMS."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="cindu-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message="Hồ sơ đã hoàn tất hoặc hủy, toàn bộ thao tác chỉnh sửa đã bị khóa."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isPending && !isLocked && !isOtherDoctorAssigned ? (
        <AlertBox
          testID="cindu-guard-pending"
          tone="warn"
          title="Hồ sơ đang chờ tiếp nhận"
          message="Vui lòng tiếp nhận hồ sơ tại màn Tóm tắt hoặc Hub bệnh án trước khi chỉnh sửa test CIndU."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {recordType === 'CAP' ? (
        <View style={{ marginBottom: theme.spacing.md }}>
          <AlertBox
            testID="cindu-cap-info-alert"
            tone="info"
            title="Test CIndU chỉ áp dụng cho mày đay mạn tính"
            message="Hồ sơ hiện tại là mày đay cấp tính (CAP). Bạn có thể bỏ qua bước test kích thích và chuyển thẳng sang Chẩn đoán xác định."
            style={{ marginBottom: theme.spacing.sm }}
          />
          <LargeButton
            testID="cindu-cap-go-diagnosis-button"
            label="Chuyển thẳng: Chẩn đoán"
            variant="primary"
            onPress={() =>
              navigation.navigate('DoctorDiagnosis', forwardParams)
            }
          />
        </View>
      ) : (
        <>
          {!activeExamId ? (
            <AlertBox
              testID="cindu-missing-exam-alert"
              tone="warn"
              title="Chưa có phiên khám hiện hoạt"
              message="Vui lòng tạo phiên khám tại Tổng quan bệnh án trước khi gửi dữ liệu test kích thích."
              style={{ marginBottom: theme.spacing.sm }}
            />
          ) : null}

          {/* Drug Discontinuation Condition Card */}
          <WarmCard
            testID="cindu-session-card"
            style={{ marginBottom: theme.spacing.md }}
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
              Điều kiện ngừng thuốc trước test
            </Text>

            <View style={styles.fieldBlock}>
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
                Đã ngừng kháng Histamine trước test?
              </Text>
              <SegmentedControl
                testID="cindu-antihistamine-control"
                options={ANTIHISTAMINE_OPTIONS}
                value={antiDiscontinued}
                disabled={isEditBlocked}
                onChange={val => {
                  setAntiDiscontinued(val as BoolChoice);
                  if (val !== 'yes') {
                    setAntiDays('');
                    setAntiDaysError(null);
                  }
                }}
              />
            </View>

            {antiDiscontinued === 'yes' ? (
              <FormField
                testID="cindu-antihistamine-days-input"
                label="Số ngày ngừng kháng Histamine"
                unitLabel="ngày"
                keyboardType="numeric"
                editable={!isEditBlocked}
                value={antiDays}
                onChangeText={text => {
                  setAntiDays(text);
                  if (antiDaysError) setAntiDaysError(null);
                }}
                errorMessage={antiDaysError}
                containerStyle={styles.fieldBlock}
              />
            ) : null}

            <View style={styles.fieldBlock}>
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
                Đã ngừng Corticosteroid trước test?
              </Text>
              <SegmentedControl
                testID="cindu-corticosteroid-control"
                options={CORTICOSTEROID_OPTIONS}
                value={corticoDiscontinued}
                disabled={isEditBlocked}
                onChange={val => {
                  setCorticoDiscontinued(val as BoolChoice);
                  if (val !== 'yes') {
                    setCorticoDays('');
                    setCorticoDaysError(null);
                  }
                }}
              />
            </View>

            {corticoDiscontinued === 'yes' ? (
              <FormField
                testID="cindu-corticosteroid-days-input"
                label="Số ngày ngừng Corticosteroid"
                unitLabel="ngày"
                keyboardType="numeric"
                editable={!isEditBlocked}
                value={corticoDays}
                onChangeText={text => {
                  setCorticoDays(text);
                  if (corticoDaysError) setCorticoDaysError(null);
                }}
                errorMessage={corticoDaysError}
                containerStyle={styles.fieldBlock}
              />
            ) : null}

            <LargeButton
              testID="cindu-save-session-button"
              label="Lưu điều kiện ngừng thuốc"
              variant="surface"
              size="compact"
              loading={sessionMutation.isPending}
              disabled={isEditBlocked || sessionMutation.isPending}
              onPress={handleSaveSession}
            />
          </WarmCard>

          {/* Selected Stimulation Tests (never render all 7 unless chosen) */}
          <SectionHeader
            testID="cindu-tests-header"
            title={`Test kích thích đã chọn (${selectedResults.length})`}
            style={{ marginBottom: theme.spacing.sm }}
          />

          {selectedResults.length === 0 ? (
            <WarmCard
              testID="cindu-empty-tests-card"
              variant="subtle"
              style={{ marginBottom: theme.spacing.sm }}
            >
              <Text
                style={[
                  styles.emptyText,
                  {
                    color: theme.colors.textMuted,
                    fontFamily: theme.typography.fontFamily.regular,
                  },
                ]}
              >
                Chưa có test kích thích nào được chọn. Nhấn &quot;+ Thêm test
                kích thích&quot; để chọn từ 7 nhóm test khi có chỉ định.
              </Text>
            </WarmCard>
          ) : (
            selectedResults.map(item => {
              const matchedType = testTypes.find(
                t => t.test_type_id === item.test_type_id,
              );
              const title =
                item.test_type_name ??
                matchedType?.test_type_name ??
                `Test #${item.test_type_id}`;
              const nrsText = formatNrsLine(item);
              const isPositive = item.result === 'Duong tinh';

              return (
                <WarmCard
                  key={item.stimulation_test_result_id}
                  testID={`cindu-result-card-${item.stimulation_test_result_id}`}
                  style={{ marginBottom: theme.spacing.sm }}
                >
                  <View style={styles.resultHeaderRow}>
                    <View style={styles.resultTitleCol}>
                      <Text
                        style={[
                          styles.resultTitle,
                          {
                            color: theme.colors.text,
                            fontFamily: theme.typography.fontFamily.extrabold,
                            fontWeight: theme.typography.fontWeight.extrabold,
                          },
                        ]}
                      >
                        {item.other_trigger_name
                          ? `${title} (${item.other_trigger_name})`
                          : title}
                      </Text>
                      <Text
                        style={[
                          styles.resultMeta,
                          {
                            color: theme.colors.textMuted,
                            fontFamily: theme.typography.fontFamily.regular,
                          },
                        ]}
                      >
                        {formatResultThreshold(item, matchedType)}
                      </Text>
                      {nrsText ? (
                        <Text
                          style={[
                            styles.resultMeta,
                            {
                              color: theme.colors.textSecondary,
                              fontFamily: theme.typography.fontFamily.medium,
                            },
                          ]}
                        >
                          {nrsText}
                        </Text>
                      ) : null}
                    </View>
                    <StatusBadge
                      label={isPositive ? 'Dương tính' : 'Âm tính'}
                      tone={isPositive ? 'ok' : 'neutral'}
                    />
                  </View>

                  <View
                    style={[
                      styles.resultActionsRow,
                      { gap: theme.spacing.sm, marginTop: theme.spacing.sm },
                    ]}
                  >
                    <LargeButton
                      testID={`cindu-edit-result-${item.stimulation_test_result_id}`}
                      label="Sửa"
                      variant="surface"
                      size="compact"
                      disabled={isEditBlocked}
                      onPress={() => handleOpenEditSheet(item)}
                      style={styles.flexCol}
                    />
                    <LargeButton
                      testID={`cindu-delete-result-${item.stimulation_test_result_id}`}
                      label="Xóa"
                      variant="outline"
                      size="compact"
                      disabled={
                        isEditBlocked ||
                        isOffline ||
                        deleteResultMutation.isPending
                      }
                      onPress={() =>
                        handleDeleteResult(item.stimulation_test_result_id)
                      }
                      style={styles.flexCol}
                    />
                  </View>
                </WarmCard>
              );
            })
          )}

          <LargeButton
            testID="cindu-add-test-button"
            label="+ Thêm test kích thích"
            variant="surface"
            disabled={isEditBlocked}
            onPress={handleOpenAddSheet}
            style={{ marginBottom: theme.spacing.sm }}
          />

          <AlertBox
            testID="cindu-seven-groups-alert"
            tone="info"
            title="Đủ 7 nhóm theo requirement"
            message="Da vẽ nổi, lạnh, cholinergic, nóng, áp lực chậm, ánh sáng, nước — chỉ hiển thị các test được chọn."
            style={{ marginBottom: theme.spacing.md }}
          />
        </>
      )}

      {/* PROMS Assessment Card */}
      <WarmCard
        testID="cindu-proms-card"
        style={{ marginBottom: theme.spacing.md }}
      >
        <View style={[styles.promsHeader, { marginBottom: theme.spacing.sm }]}>
          <Text
            style={[
              styles.cardTitle,
              styles.promsTitle,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            Đánh giá kiểm soát &amp; chất lượng sống
          </Text>
          <LargeButton
            testID="cindu-proms-edit-toggle"
            label={promsEditing ? 'Hủy' : 'Nhập PROMS'}
            variant="surface"
            size="compact"
            disabled={isEditBlocked}
            onPress={() => {
              setPromsErrors({});
              setPromsEditing(prev => !prev);
            }}
          />
        </View>

        {!promsEditing ? (
          <View style={{ gap: theme.spacing.sm }}>
            <View style={[styles.metricRow, { gap: theme.spacing.sm }]}>
              <MetricTile
                testID="cindu-proms-tile-uct"
                label="UCT"
                value={`${promsScores?.uct ?? '—'} / ${
                  PROMS_SCORE_BOUNDS.UCT.max
                }`}
                variant="subtle"
                style={styles.flexCol}
              />
              <MetricTile
                testID="cindu-proms-tile-aect"
                label="AECT"
                value={`${promsScores?.aect ?? '—'} / ${
                  PROMS_SCORE_BOUNDS.AECT.max
                }`}
                variant="subtle"
                style={styles.flexCol}
              />
            </View>
            <View style={[styles.metricRow, { gap: theme.spacing.sm }]}>
              <MetricTile
                testID="cindu-proms-tile-dlqi"
                label="DLQI"
                value={`${promsScores?.dlqi ?? '—'} / ${
                  PROMS_SCORE_BOUNDS.DLQI.max
                }`}
                variant="subtle"
                style={styles.flexCol}
              />
              <MetricTile
                testID="cindu-proms-tile-cuq2ol"
                label="CU-Q2oL"
                value={`${promsScores?.cuQ2ol ?? '—'} / ${
                  PROMS_SCORE_BOUNDS['CU-Q2oL'].max
                }`}
                variant="subtle"
                style={styles.flexCol}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: theme.spacing.sm }}>
            <View style={[styles.metricRow, { gap: theme.spacing.sm }]}>
              <FormField
                testID="cindu-proms-uct-input"
                label="UCT (0–16)"
                unitLabel="/ 16"
                keyboardType="numeric"
                placeholder="0–16"
                value={uctInput}
                onChangeText={text => {
                  setUctInput(text);
                  if (promsErrors.UCT) {
                    setPromsErrors(prev => ({ ...prev, UCT: undefined }));
                  }
                }}
                errorMessage={promsErrors.UCT}
                containerStyle={styles.flexCol}
              />
              <FormField
                testID="cindu-proms-aect-input"
                label="AECT (0–16)"
                unitLabel="/ 16"
                keyboardType="numeric"
                placeholder="0–16"
                value={aectInput}
                onChangeText={text => {
                  setAectInput(text);
                  if (promsErrors.AECT) {
                    setPromsErrors(prev => ({ ...prev, AECT: undefined }));
                  }
                }}
                errorMessage={promsErrors.AECT}
                containerStyle={styles.flexCol}
              />
            </View>
            <View style={[styles.metricRow, { gap: theme.spacing.sm }]}>
              <FormField
                testID="cindu-proms-dlqi-input"
                label="DLQI (0–30)"
                unitLabel="/ 30"
                keyboardType="numeric"
                placeholder="0–30"
                value={dlqiInput}
                onChangeText={text => {
                  setDlqiInput(text);
                  if (promsErrors.DLQI) {
                    setPromsErrors(prev => ({ ...prev, DLQI: undefined }));
                  }
                }}
                errorMessage={promsErrors.DLQI}
                containerStyle={styles.flexCol}
              />
              <FormField
                testID="cindu-proms-cuq2ol-input"
                label="CU-Q2oL (0–100)"
                unitLabel="/ 100"
                keyboardType="numeric"
                placeholder="0–100"
                value={cuQ2olInput}
                onChangeText={text => {
                  setCuQ2olInput(text);
                  if (promsErrors['CU-Q2oL']) {
                    setPromsErrors(prev => ({ ...prev, 'CU-Q2oL': undefined }));
                  }
                }}
                errorMessage={promsErrors['CU-Q2oL']}
                containerStyle={styles.flexCol}
              />
            </View>
            <LargeButton
              testID="cindu-proms-save-button"
              label="Lưu điểm PROMS"
              variant="primary"
              size="compact"
              loading={savePromsMutation.isPending}
              disabled={isEditBlocked || savePromsMutation.isPending}
              onPress={handleSaveProms}
            />
          </View>
        )}
      </WarmCard>

      <LargeButton
        testID="cindu-next-diagnosis-button"
        label="Tiếp: Chẩn đoán"
        variant="primary"
        onPress={handleNextDiagnosis}
      />

      <DoctorStimulationTestSheet
        visible={sheetVisible}
        onClose={() => {
          setSheetVisible(false);
          setEditingResult(null);
        }}
        testTypes={testTypes}
        editingResult={editingResult}
        isOffline={isOffline}
        isSubmitting={saveResultMutation.isPending}
        submitError={sheetError}
        onSubmit={handleSubmitTestSheet}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    marginBottom: 10,
  },
  title: {
    fontSize: 22,
    lineHeight: 26,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 10,
  },
  fieldBlock: {
    marginBottom: 13,
  },
  fieldLabel: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 7,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  resultTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  resultTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  resultMeta: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  resultActionsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  promsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  promsTitle: {
    marginBottom: 0,
    flex: 1,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  flexCol: {
    flex: 1,
  },
});
