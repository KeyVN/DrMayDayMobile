import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AcuteExamFindings,
  AddVitalSignsPayload,
  ChronicExamFindings,
  ClinicalDraftRecord,
  ClinicalRecordType,
  ExamRecord,
  UpsertAcuteExamFindingsPayload,
  UpsertChronicExamFindingsPayload,
  VitalSignsEntry,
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
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../api/clinicalCatalogRepository';
import {
  addVitalSigns,
  createExam,
  getDoctorClinicalErrorMessage,
  getExamDetail,
  getExamsByRecord,
  getVitalSigns,
  updateExam,
  upsertAcuteExamFindings,
  upsertChronicExamFindings,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { formatSavedTime, PatientStrip } from '../components/PatientStrip';

export type DoctorPhysicalExamScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPhysicalExam'
>;

type BinaryChoice = 'yes' | 'no' | '';
type ConsciousnessChoice = 'Tỉnh táo' | 'Lơ mơ' | 'Hôn mê' | '';
type VsUsualChoice = 'Bình thường' | 'Nặng hơn' | 'Mới xuất hiện' | '';

const RECORD_STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

const CONSCIOUSNESS_OPTIONS: ReadonlyArray<
  SegmentedOption<'Tỉnh táo' | 'Lơ mơ' | 'Hôn mê'>
> = [
  { value: 'Tỉnh táo', label: 'Tỉnh táo', testID: 'exam-consciousness-alert' },
  { value: 'Lơ mơ', label: 'Lơ mơ', testID: 'exam-consciousness-drowsy' },
  { value: 'Hôn mê', label: 'Hôn mê', testID: 'exam-consciousness-coma' },
];

const ORGAN_ABNORMAL_OPTIONS: ReadonlyArray<SegmentedOption<'no' | 'yes'>> = [
  { value: 'no', label: 'Không', testID: 'exam-man-organ-no' },
  { value: 'yes', label: 'Có', testID: 'exam-man-organ-yes' },
];

function buildVsUsualOptions(
  prefix: 'resp' | 'cardio' | 'gi',
): ReadonlyArray<
  SegmentedOption<'Bình thường' | 'Nặng hơn' | 'Mới xuất hiện'>
> {
  return [
    {
      value: 'Bình thường',
      label: 'Bình thường',
      testID: `exam-cap-${prefix}-normal`,
    },
    {
      value: 'Nặng hơn',
      label: 'Nặng hơn',
      testID: `exam-cap-${prefix}-worse`,
    },
    {
      value: 'Mới xuất hiện',
      label: 'Mới xuất hiện',
      testID: `exam-cap-${prefix}-new`,
    },
  ];
}

interface PhysicalExamDraftSnapshot {
  vitals?: {
    heartRate?: string;
    temperature?: string;
    systolicBp?: string;
    diastolicBp?: string;
    respiratoryRate?: string;
    spo2?: string;
    consciousness?: ConsciousnessChoice;
  };
  skinDescription?: string;
  otherOrganAbnormalities?: BinaryChoice;
  otherOrganDetails?: string;
  acuteFindings?: {
    skinSymptoms?: string;
    respiratorySymptoms?: string;
    respiratoryVsUsual?: VsUsualChoice;
    cardiovascularSymptoms?: string;
    cardiovascularVsUsual?: VsUsualChoice;
    gastrointestinalSymptoms?: string;
    gastrointestinalVsUsual?: VsUsualChoice;
    vomitingCount?: string;
  };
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

function parseOptionalNumber(
  raw: string,
  min: number,
  max: number,
  label: string,
  integerOnly = false,
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  const parsed = Number(trimmed.replace(',', '.'));
  if (
    !Number.isFinite(parsed) ||
    parsed < min ||
    parsed > max ||
    (integerOnly && !Number.isInteger(parsed))
  ) {
    return {
      value: null,
      error: `${label} phải nằm trong khoảng ${min}–${max}.`,
    };
  }
  return { value: parsed, error: null };
}

function deriveAbnormalVitalWarnings(params: {
  temperature?: number | null;
  systolic?: number | null;
  diastolic?: number | null;
  spo2?: number | null;
}): string[] {
  const warnings: string[] = [];
  if (params.temperature != null && params.temperature >= 38) {
    warnings.push(`Sốt cao (${params.temperature}°C ≥ 38°C)`);
  }
  if (
    (params.systolic != null && params.systolic < 90) ||
    (params.diastolic != null && params.diastolic < 60)
  ) {
    const bpText = `${params.systolic ?? '—'}/${params.diastolic ?? '—'} mmHg`;
    warnings.push(`Tụt huyết áp (${bpText} < 90/60 mmHg)`);
  }
  if (params.spo2 != null && params.spo2 < 94) {
    warnings.push(`Giảm oxy máu (SpO2 ${params.spo2}% < 94%)`);
  }
  return warnings;
}

function deriveCompletedSteps(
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
  return map.filter(([key]) => Boolean(sections[key])).map(([, step]) => step);
}

function formatVitalSummary(entry: VitalSignsEntry): string {
  const parts: string[] = [];
  if (entry.heart_rate != null) {
    parts.push(`Mạch ${entry.heart_rate} l/p`);
  }
  if (entry.temperature != null) {
    parts.push(`${entry.temperature}°C`);
  }
  if (
    entry.systolic_blood_pressure != null ||
    entry.diastolic_blood_pressure != null
  ) {
    parts.push(
      `HA ${entry.systolic_blood_pressure ?? '—'}/${
        entry.diastolic_blood_pressure ?? '—'
      } mmHg`,
    );
  }
  if (entry.respiratory_rate != null) {
    parts.push(`Nhịp thở ${entry.respiratory_rate} l/p`);
  }
  if (entry.oxygen_saturation != null) {
    parts.push(`SpO2 ${entry.oxygen_saturation}%`);
  }
  if (entry.consciousness_level) {
    parts.push(entry.consciousness_level);
  }
  return parts.join(' · ') || 'Đã ghi nhận sinh hiệu';
}

/**
 * Doctor Physical Exam screen (`#exam` in V3 mockup).
 * Captures vital signs (with abnormal warnings and measurement history),
 * fever tracking (`has_fever` / `fever_temperature_c`), and branched
 * skin/organ findings for `MAN` (`upsertChronicExamFindings`) vs `CAP` (`upsertAcuteExamFindings`).
 */
export function DoctorPhysicalExamScreen({
  route,
  navigation,
}: DoctorPhysicalExamScreenProps): React.JSX.Element {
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

  // Vital signs form
  const [heartRate, setHeartRate] = useState('');
  const [temperature, setTemperature] = useState('');
  const [systolicBp, setSystolicBp] = useState('');
  const [diastolicBp, setDiastolicBp] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [spo2, setSpo2] = useState('');
  const [consciousness, setConsciousness] = useState<ConsciousnessChoice>('');
  const [vitalsExpanded, setVitalsExpanded] = useState(false);

  const [hrError, setHrError] = useState<string | null>(null);
  const [tempError, setTempError] = useState<string | null>(null);
  const [sbpError, setSbpError] = useState<string | null>(null);
  const [dbpError, setDbpError] = useState<string | null>(null);
  const [rrError, setRrError] = useState<string | null>(null);
  const [spo2Error, setSpo2Error] = useState<string | null>(null);

  // MAN findings
  const [skinDescription, setSkinDescription] = useState('');
  const [otherOrganAbnormalities, setOtherOrganAbnormalities] =
    useState<BinaryChoice>('');
  const [otherOrganDetails, setOtherOrganDetails] = useState('');

  // CAP findings
  const [capSkinSymptoms, setCapSkinSymptoms] = useState('');
  const [capRespSymptoms, setCapRespSymptoms] = useState('');
  const [capRespVsUsual, setCapRespVsUsual] = useState<VsUsualChoice>('');
  const [capCardioSymptoms, setCapCardioSymptoms] = useState('');
  const [capCardioVsUsual, setCapCardioVsUsual] = useState<VsUsualChoice>('');
  const [capGiSymptoms, setCapGiSymptoms] = useState('');
  const [capGiVsUsual, setCapGiVsUsual] = useState<VsUsualChoice>('');
  const [capVomitingCount, setCapVomitingCount] = useState('');
  const [vomitingError, setVomitingError] = useState<string | null>(null);

  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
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

  const examDetailQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examDetail(activeExamId ?? ''),
    queryFn: () => getExamDetail(activeExamId!),
    enabled: Boolean(activeExamId),
  });

  const vitalSignsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.vitalSigns(activeExamId ?? ''),
    queryFn: () => getVitalSigns(activeExamId!),
    enabled: Boolean(activeExamId),
  });

  useEffect(() => {
    const targetKey = `${medicalRecordId}:${activeExamId ?? 'none'}`;
    if (hydratedKey === targetKey) {
      return;
    }
    const existing = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(existing);
    const snap = existing?.sections?.physicalExam as
      | PhysicalExamDraftSnapshot
      | undefined;

    if (snap?.vitals) {
      setHeartRate(snap.vitals.heartRate ?? '');
      setTemperature(snap.vitals.temperature ?? '');
      setSystolicBp(snap.vitals.systolicBp ?? '');
      setDiastolicBp(snap.vitals.diastolicBp ?? '');
      setRespiratoryRate(snap.vitals.respiratoryRate ?? '');
      setSpo2(snap.vitals.spo2 ?? '');
      setConsciousness(snap.vitals.consciousness ?? '');
      if (
        snap.vitals.respiratoryRate ||
        snap.vitals.spo2 ||
        snap.vitals.consciousness
      ) {
        setVitalsExpanded(true);
      }
    }

    if (snap?.skinDescription) {
      setSkinDescription(snap.skinDescription);
    }
    if (snap?.otherOrganAbnormalities) {
      setOtherOrganAbnormalities(snap.otherOrganAbnormalities);
    }
    if (snap?.otherOrganDetails) {
      setOtherOrganDetails(snap.otherOrganDetails);
    }

    if (snap?.acuteFindings) {
      setCapSkinSymptoms(snap.acuteFindings.skinSymptoms ?? '');
      setCapRespSymptoms(snap.acuteFindings.respiratorySymptoms ?? '');
      setCapRespVsUsual(snap.acuteFindings.respiratoryVsUsual ?? '');
      setCapCardioSymptoms(snap.acuteFindings.cardiovascularSymptoms ?? '');
      setCapCardioVsUsual(snap.acuteFindings.cardiovascularVsUsual ?? '');
      setCapGiSymptoms(snap.acuteFindings.gastrointestinalSymptoms ?? '');
      setCapGiVsUsual(snap.acuteFindings.gastrointestinalVsUsual ?? '');
      setCapVomitingCount(snap.acuteFindings.vomitingCount ?? '');
    } else if (examDetailQuery.data?.clinical_findings) {
      const cf = examDetailQuery.data.clinical_findings;
      if (cf.record_type === 'MAN') {
        const manCf = cf as ChronicExamFindings;
        if (manCf.other_organ_abnormalities != null) {
          setOtherOrganAbnormalities(
            manCf.other_organ_abnormalities ? 'yes' : 'no',
          );
        }
        if (manCf.other_organ_abnormality_details) {
          setOtherOrganDetails(manCf.other_organ_abnormality_details);
        }
      } else {
        const capCf = cf as AcuteExamFindings;
        setCapSkinSymptoms(capCf.skin_symptoms ?? '');
        setCapRespSymptoms(capCf.respiratory_symptoms ?? '');
        setCapRespVsUsual(
          (capCf.respiratory_symptoms_vs_usual as VsUsualChoice) ?? '',
        );
        setCapCardioSymptoms(capCf.cardiovascular_symptoms ?? '');
        setCapCardioVsUsual(
          (capCf.cardiovascular_symptoms_vs_usual as VsUsualChoice) ?? '',
        );
        setCapGiSymptoms(capCf.gastrointestinal_symptoms ?? '');
        setCapGiVsUsual(
          (capCf.gastrointestinal_symptoms_vs_usual as VsUsualChoice) ?? '',
        );
        if (capCf.vomiting_count != null) {
          setCapVomitingCount(String(capCf.vomiting_count));
        }
      }
    }

    setHydratedKey(targetKey);
  }, [medicalRecordId, activeExamId, hydratedKey, examDetailQuery.data]);

  const liveWarnings = useMemo(() => {
    const tempVal = parseOptionalNumber(temperature, 30, 45, 'Nhiệt độ').value;
    const sbpVal = parseOptionalNumber(
      systolicBp,
      40,
      300,
      'HA tâm thu',
      true,
    ).value;
    const dbpVal = parseOptionalNumber(
      diastolicBp,
      20,
      200,
      'HA tâm trương',
      true,
    ).value;
    const spo2Val = parseOptionalNumber(spo2, 50, 100, 'SpO2', true).value;
    return deriveAbnormalVitalWarnings({
      temperature: tempVal,
      systolic: sbpVal,
      diastolic: dbpVal,
      spo2: spo2Val,
    });
  }, [temperature, systolicBp, diastolicBp, spo2]);

  const validateVitals = (): {
    valid: boolean;
    payload: Omit<AddVitalSignsPayload, 'exam_id'> | null;
  } => {
    const hr = parseOptionalNumber(heartRate, 20, 250, 'Mạch', true);
    const temp = parseOptionalNumber(temperature, 30, 45, 'Nhiệt độ', false);
    const sbp = parseOptionalNumber(systolicBp, 40, 300, 'HA tâm thu', true);
    const dbp = parseOptionalNumber(
      diastolicBp,
      20,
      200,
      'HA tâm trương',
      true,
    );
    const rr = parseOptionalNumber(respiratoryRate, 5, 80, 'Nhịp thở', true);
    const sp = parseOptionalNumber(spo2, 50, 100, 'SpO2', true);

    let dbpRangeError = dbp.error;
    if (
      !dbpRangeError &&
      sbp.value != null &&
      dbp.value != null &&
      dbp.value >= sbp.value
    ) {
      dbpRangeError = 'HA tâm trương phải nhỏ hơn HA tâm thu.';
    }

    setHrError(hr.error);
    setTempError(temp.error);
    setSbpError(sbp.error);
    setDbpError(dbpRangeError);
    setRrError(rr.error);
    setSpo2Error(sp.error);

    if (
      hr.error ||
      temp.error ||
      sbp.error ||
      dbpRangeError ||
      rr.error ||
      sp.error
    ) {
      return { valid: false, payload: null };
    }

    const hasAnyValue =
      hr.value != null ||
      temp.value != null ||
      sbp.value != null ||
      dbp.value != null ||
      rr.value != null ||
      sp.value != null ||
      consciousness !== '';

    if (!hasAnyValue) {
      setActionError('Vui lòng nhập ít nhất một chỉ số sinh tồn để lưu.');
      return { valid: false, payload: null };
    }

    return {
      valid: true,
      payload: {
        heart_rate: hr.value,
        temperature: temp.value,
        systolic_blood_pressure: sbp.value,
        diastolic_blood_pressure: dbp.value,
        respiratory_rate: rr.value,
        oxygen_saturation: sp.value,
        consciousness_level: consciousness || null,
      },
    };
  };

  const buildPhysicalDraftSnapshot = (): PhysicalExamDraftSnapshot => ({
    vitals: {
      heartRate: heartRate.trim(),
      temperature: temperature.trim(),
      systolicBp: systolicBp.trim(),
      diastolicBp: diastolicBp.trim(),
      respiratoryRate: respiratoryRate.trim(),
      spo2: spo2.trim(),
      consciousness,
    },
    skinDescription: skinDescription.trim(),
    otherOrganAbnormalities,
    otherOrganDetails: otherOrganDetails.trim(),
    acuteFindings: {
      skinSymptoms: capSkinSymptoms.trim(),
      respiratorySymptoms: capRespSymptoms.trim(),
      respiratoryVsUsual: capRespVsUsual,
      cardiovascularSymptoms: capCardioSymptoms.trim(),
      cardiovascularVsUsual: capCardioVsUsual,
      gastrointestinalSymptoms: capGiSymptoms.trim(),
      gastrointestinalVsUsual: capGiVsUsual,
      vomitingCount: capVomitingCount.trim(),
    },
  });

  useEffect(() => {
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    return clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
  }, [medicalRecordId]);

  const markOpsSynced = (opKeys: string[]) => {
    for (const opKey of opKeys) {
      clinicalDraftStore.removePendingOp(medicalRecordId, opKey);
    }
    const remaining = clinicalDraftStore.getPendingOps(medicalRecordId);
    if (remaining.length === 0) {
      setDraftState(clinicalDraftStore.markDraftSynced(medicalRecordId));
    } else {
      setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    }
  };

  const enqueueVitalsPendingOps = (
    vitalPayload: Omit<AddVitalSignsPayload, 'exam_id'>,
    options?: {
      syncState?: 'local_draft' | 'sync_error';
      errorMessage?: string | null;
    },
  ) => {
    clinicalDraftStore.enqueuePendingOp(
      medicalRecordId,
      {
        opKey: 'physical:vitals',
        type: 'add_vital_signs',
        examId: activeExamId ?? null,
        payload: vitalPayload as Record<string, unknown>,
      },
      options,
    );
    if (vitalPayload.temperature != null) {
      const isFever = vitalPayload.temperature >= 38;
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'physical:fever',
          type: 'update_exam',
          examId: activeExamId ?? null,
          payload: {
            has_fever: isFever,
            fever_temperature_c: isFever ? vitalPayload.temperature : null,
          },
        },
        options,
      );
    }
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
  };

  const enqueueFindingsPendingOp = (
    input: {
      chronic?: Omit<UpsertChronicExamFindingsPayload, 'exam_id'>;
      acute?: Omit<UpsertAcuteExamFindingsPayload, 'exam_id'>;
    },
    options?: {
      syncState?: 'local_draft' | 'sync_error';
      errorMessage?: string | null;
    },
  ) => {
    if (input.chronic) {
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'physical:findings',
          type: 'upsert_chronic_findings',
          examId: activeExamId ?? null,
          payload: input.chronic as Record<string, unknown>,
        },
        options,
      );
    } else if (input.acute) {
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'physical:findings',
          type: 'upsert_acute_findings',
          examId: activeExamId ?? null,
          payload: input.acute as Record<string, unknown>,
        },
        options,
      );
    }
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
  };

  const persistPhysicalDraft = () => {
    const next = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'physicalExam',
      buildPhysicalDraftSnapshot(),
      { syncState: 'local_draft' },
    );
    setDraftState(next);
  };

  const ensureExamId = async (): Promise<string> => {
    if (activeExamId) {
      return activeExamId;
    }
    const created = await createExam({ record_id: medicalRecordId });
    setCreatedExam(created);
    queryClient.invalidateQueries({
      queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
    });
    return created.exam_id;
  };

  const vitalsMutation = useMutation({
    mutationFn: async (vitalPayload: Omit<AddVitalSignsPayload, 'exam_id'>) => {
      const targetExamId = await ensureExamId();
      const entry = await addVitalSigns({
        exam_id: targetExamId,
        ...vitalPayload,
      });
      if (vitalPayload.temperature != null) {
        const isFever = vitalPayload.temperature >= 38;
        await updateExam(targetExamId, {
          has_fever: isFever,
          fever_temperature_c: isFever ? vitalPayload.temperature : null,
        });
      }
      return { entry, targetExamId };
    },
    onSuccess: ({ targetExamId }) => {
      setActionError(null);
      markOpsSynced(['physical:vitals', 'physical:fever']);
      setToastMessage('Đã lưu dấu hiệu sinh tồn.');
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.vitalSigns(targetExamId),
      });
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examDetail(targetExamId),
      });
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      enqueueVitalsPendingOps(variables, {
        syncState: 'sync_error',
        errorMessage: msg,
      });
    },
  });

  const findingsMutation = useMutation({
    mutationFn: async (input: {
      chronic?: Omit<UpsertChronicExamFindingsPayload, 'exam_id'>;
      acute?: Omit<UpsertAcuteExamFindingsPayload, 'exam_id'>;
    }) => {
      const targetExamId = await ensureExamId();
      if (input.chronic) {
        await upsertChronicExamFindings({
          exam_id: targetExamId,
          ...input.chronic,
        });
      } else if (input.acute) {
        await upsertAcuteExamFindings({
          exam_id: targetExamId,
          ...input.acute,
        });
      }
      return targetExamId;
    },
    onSuccess: targetExamId => {
      setActionError(null);
      markOpsSynced(['physical:findings']);
      setToastMessage('Đã lưu kết quả khám da & cơ quan.');
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examDetail(targetExamId),
      });
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      enqueueFindingsPendingOp(variables, {
        syncState: 'sync_error',
        errorMessage: msg,
      });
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
        testID="doctor-physical-exam-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải khám thực thể..."
          testID="exam-loading"
        />
      </ScreenContainer>
    );
  }

  if (detailQuery.isError || examsQuery.isError) {
    const err = detailQuery.error ?? examsQuery.error;
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-physical-exam-screen"
        isOffline={isOffline}
      >
        <StateView
          status="error"
          errorMessage={getDoctorClinicalErrorMessage(err)}
          onRetry={() => {
            detailQuery.refetch();
            examsQuery.refetch();
          }}
          testID="exam-error"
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
  const completedSteps = deriveCompletedSteps(draftState);

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  const handleSaveVitals = () => {
    if (isEditBlocked) {
      return;
    }
    setActionError(null);
    const { valid, payload } = validateVitals();
    if (!valid || !payload) {
      return;
    }
    persistPhysicalDraft();
    if (isOffline) {
      enqueueVitalsPendingOps(payload, { syncState: 'local_draft' });
      setToastMessage('Đã lưu nháp cục bộ sinh hiệu (ngoại tuyến).');
      return;
    }
    vitalsMutation.mutate(payload);
  };

  const validateAndBuildFindings = (): {
    valid: boolean;
    chronic?: Omit<UpsertChronicExamFindingsPayload, 'exam_id'>;
    acute?: Omit<UpsertAcuteExamFindingsPayload, 'exam_id'>;
  } => {
    if (recordType === 'CAP') {
      const vomitParsed = parseOptionalNumber(
        capVomitingCount,
        0,
        100,
        'Số lần nôn',
        true,
      );
      setVomitingError(vomitParsed.error);
      if (vomitParsed.error) {
        return { valid: false };
      }
      return {
        valid: true,
        acute: {
          skin_symptoms: capSkinSymptoms.trim() || null,
          trieu_chung_da_niem_mac: Boolean(capSkinSymptoms.trim()),
          respiratory_symptoms: capRespSymptoms.trim() || null,
          trieu_chung_ho_hap: Boolean(capRespSymptoms.trim()),
          respiratory_symptoms_vs_usual: capRespVsUsual || null,
          cardiovascular_symptoms: capCardioSymptoms.trim() || null,
          trieu_chung_tuan_hoan: Boolean(capCardioSymptoms.trim()),
          cardiovascular_symptoms_vs_usual: capCardioVsUsual || null,
          gastrointestinal_symptoms: capGiSymptoms.trim() || null,
          trieu_chung_tieu_hoa: Boolean(
            capGiSymptoms.trim() || vomitParsed.value != null,
          ),
          gastrointestinal_symptoms_vs_usual: capGiVsUsual || null,
          vomiting_count: vomitParsed.value,
        },
      };
    }

    return {
      valid: true,
      chronic: {
        other_organ_abnormalities:
          otherOrganAbnormalities === 'yes'
            ? true
            : otherOrganAbnormalities === 'no'
            ? false
            : null,
        other_organ_abnormality_details:
          otherOrganAbnormalities === 'no'
            ? null
            : otherOrganDetails.trim() || null,
      },
    };
  };

  const handleSaveFindings = () => {
    if (isEditBlocked) {
      return;
    }
    setActionError(null);
    const built = validateAndBuildFindings();
    if (!built.valid) {
      return;
    }
    persistPhysicalDraft();
    if (isOffline) {
      enqueueFindingsPendingOp(
        { chronic: built.chronic, acute: built.acute },
        { syncState: 'local_draft' },
      );
      setToastMessage('Đã lưu nháp cục bộ khám da & cơ quan.');
      return;
    }
    findingsMutation.mutate({ chronic: built.chronic, acute: built.acute });
  };

  const handleNextToLabs = async () => {
    if (isEditBlocked) {
      navigation.navigate('DoctorLabs', forwardParams);
      return;
    }
    const built = validateAndBuildFindings();
    if (!built.valid) {
      return;
    }
    persistPhysicalDraft();
    if (isOffline) {
      enqueueFindingsPendingOp(
        { chronic: built.chronic, acute: built.acute },
        { syncState: 'local_draft' },
      );
    } else {
      try {
        const targetExamId = await ensureExamId();
        if (built.chronic) {
          await upsertChronicExamFindings({
            exam_id: targetExamId,
            ...built.chronic,
          });
        } else if (built.acute) {
          await upsertAcuteExamFindings({
            exam_id: targetExamId,
            ...built.acute,
          });
        }
        markOpsSynced(['physical:findings']);
      } catch (err) {
        const msg = getDoctorClinicalErrorMessage(err);
        setActionError(msg);
        enqueueFindingsPendingOp(
          { chronic: built.chronic, acute: built.acute },
          { syncState: 'sync_error', errorMessage: msg },
        );
        return;
      }
    }
    navigation.navigate('DoctorLabs', forwardParams);
  };

  const vitalHistory = [...(vitalSignsQuery.data ?? [])].reverse();
  const respVsUsualOptions = buildVsUsualOptions('resp');
  const cardioVsUsualOptions = buildVsUsualOptions('cardio');
  const giVsUsualOptions = buildVsUsualOptions('gi');

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-physical-exam-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="exam-patient-strip"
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
        testID="exam-step-nav"
        currentStep="DoctorPhysicalExam"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorPhysicalExam') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="exam-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="exam-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isPending ? (
        <AlertBox
          testID="exam-guard-pending"
          tone="warn"
          title="Hồ sơ đang chờ tiếp nhận"
          message="Vui lòng tiếp nhận ca khám tại Tổng quan bệnh án trước khi chỉnh sửa."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="exam-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật bệnh án này."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="exam-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ đã ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", toàn bộ thao tác chỉnh sửa đã bị khóa.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Dấu hiệu sinh tồn */}
      <WarmCard
        testID="exam-vitals-card"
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
          Dấu hiệu sinh tồn
        </Text>

        {liveWarnings.length > 0 ? (
          <AlertBox
            testID="exam-vitals-abnormal-alert"
            tone="red"
            title="Cảnh báo chỉ số sinh tồn bất thường"
            message={`${liveWarnings.join(
              ' · ',
            )}. Theo dõi sát nguy cơ phản vệ / suy hô hấp.`}
            style={{ marginBottom: theme.spacing.smd }}
          />
        ) : null}

        <View
          style={[
            styles.row,
            { gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
          ]}
        >
          <FormField
            testID="exam-hr-input"
            label="Mạch"
            unitLabel="l/p"
            keyboardType="numeric"
            value={heartRate}
            onChangeText={text => {
              setHeartRate(text);
              if (hrError) {
                setHrError(null);
              }
            }}
            errorMessage={hrError}
            editable={!isEditBlocked}
            containerStyle={styles.flexCol}
          />
          <FormField
            testID="exam-temp-input"
            label="Nhiệt độ"
            unitLabel="°C"
            keyboardType="decimal-pad"
            value={temperature}
            onChangeText={text => {
              setTemperature(text);
              if (tempError) {
                setTempError(null);
              }
            }}
            errorMessage={tempError}
            editable={!isEditBlocked}
            containerStyle={styles.flexCol}
          />
        </View>

        <View
          style={[
            styles.row,
            { gap: theme.spacing.sm, marginBottom: theme.spacing.smd },
          ]}
        >
          <FormField
            testID="exam-sbp-input"
            label="HA tâm thu"
            unitLabel="mmHg"
            keyboardType="numeric"
            value={systolicBp}
            onChangeText={text => {
              setSystolicBp(text);
              if (sbpError) {
                setSbpError(null);
              }
            }}
            errorMessage={sbpError}
            editable={!isEditBlocked}
            containerStyle={styles.flexCol}
          />
          <FormField
            testID="exam-dbp-input"
            label="HA tâm trương"
            unitLabel="mmHg"
            keyboardType="numeric"
            value={diastolicBp}
            onChangeText={text => {
              setDiastolicBp(text);
              if (dbpError) {
                setDbpError(null);
              }
            }}
            errorMessage={dbpError}
            editable={!isEditBlocked}
            containerStyle={styles.flexCol}
          />
        </View>

        <Pressable
          testID="exam-vitals-expand-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: vitalsExpanded }}
          onPress={() => setVitalsExpanded(v => !v)}
          style={[
            styles.expandToggle,
            {
              minHeight: theme.touchTarget.min,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surfaceSubtle,
              borderRadius: theme.radii.md,
              marginBottom: theme.spacing.smd,
            },
          ]}
        >
          <Text
            style={[
              styles.expandText,
              {
                color: theme.colors.primary,
                fontFamily: theme.typography.fontFamily.bold,
              },
            ]}
          >
            {vitalsExpanded
              ? 'Thu gọn nhịp thở, SpO2 & tri giác'
              : 'Mở rộng: Nhịp thở, SpO2 & tri giác'}
          </Text>
          <AppIcon
            name="chevron-right"
            size={18}
            color={theme.colors.primary}
          />
        </Pressable>

        {vitalsExpanded ? (
          <View style={{ marginBottom: theme.spacing.smd }}>
            <View
              style={[
                styles.row,
                { gap: theme.spacing.sm, marginBottom: theme.spacing.smd },
              ]}
            >
              <FormField
                testID="exam-rr-input"
                label="Nhịp thở"
                unitLabel="l/p"
                keyboardType="numeric"
                value={respiratoryRate}
                onChangeText={text => {
                  setRespiratoryRate(text);
                  if (rrError) {
                    setRrError(null);
                  }
                }}
                errorMessage={rrError}
                editable={!isEditBlocked}
                containerStyle={styles.flexCol}
              />
              <FormField
                testID="exam-spo2-input"
                label="SpO2"
                unitLabel="%"
                keyboardType="numeric"
                value={spo2}
                onChangeText={text => {
                  setSpo2(text);
                  if (spo2Error) {
                    setSpo2Error(null);
                  }
                }}
                errorMessage={spo2Error}
                editable={!isEditBlocked}
                containerStyle={styles.flexCol}
              />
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
              Tri giác
            </Text>
            <SegmentedControl
              testID="exam-consciousness-control"
              options={CONSCIOUSNESS_OPTIONS}
              value={consciousness}
              columns={3}
              disabled={isEditBlocked}
              onChange={val => setConsciousness(val)}
            />
          </View>
        ) : null}

        <LargeButton
          testID="exam-save-vitals-button"
          label="Lưu dấu hiệu sinh tồn"
          variant="surface"
          size="compact"
          loading={vitalsMutation.isPending}
          disabled={isEditBlocked || vitalsMutation.isPending}
          onPress={handleSaveVitals}
        />
      </WarmCard>

      {/* Lịch sử lần đo sinh hiệu */}
      {vitalHistory.length > 0 ? (
        <WarmCard
          testID="exam-vitals-history-card"
          variant="subtle"
          style={{ marginBottom: theme.spacing.sm }}
        >
          <View style={styles.historyHeader}>
            <Text
              style={[
                styles.cardTitle,
                styles.historyTitle,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Lịch sử lần đo sinh hiệu
            </Text>
            <StatusBadge label={`${vitalHistory.length} lần`} tone="teal" />
          </View>
          <View testID="exam-vitals-history-list" style={styles.historyList}>
            {vitalHistory.map((item, idx) => (
              <KeyValueRow
                key={item.vital_sign_id}
                label={
                  formatSavedTime(item.measured_at) ??
                  `Lần #${vitalHistory.length - idx}`
                }
                value={formatVitalSummary(item)}
                showDivider={idx < vitalHistory.length - 1}
              />
            ))}
          </View>
        </WarmCard>
      ) : null}

      {/* Khám da & cơ quan khác */}
      <WarmCard
        testID="exam-findings-card"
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
          {recordType === 'CAP'
            ? 'Khám da & triệu chứng toàn thân (cấp tính)'
            : 'Khám da & cơ quan khác'}
        </Text>

        {recordType === 'MAN' ? (
          <>
            <FormField
              testID="exam-man-skin-input"
              label="Da hiện tại"
              value={skinDescription}
              onChangeText={setSkinDescription}
              multiline
              numberOfLines={3}
              editable={!isEditBlocked}
              style={styles.multilineInput}
              containerStyle={{ marginBottom: theme.spacing.smd }}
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
              Bất thường cơ quan khác?
            </Text>
            <SegmentedControl
              testID="exam-man-organ-control"
              options={ORGAN_ABNORMAL_OPTIONS}
              value={otherOrganAbnormalities}
              disabled={isEditBlocked}
              onChange={val => setOtherOrganAbnormalities(val)}
              style={{ marginBottom: theme.spacing.smd }}
            />

            <FormField
              testID="exam-man-organ-details-input"
              label="Ghi rõ"
              value={otherOrganDetails}
              onChangeText={setOtherOrganDetails}
              editable={!isEditBlocked && otherOrganAbnormalities !== 'no'}
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          </>
        ) : (
          <>
            <FormField
              testID="exam-cap-skin-input"
              label="Triệu chứng da niêm mạc"
              value={capSkinSymptoms}
              onChangeText={setCapSkinSymptoms}
              multiline
              numberOfLines={2}
              editable={!isEditBlocked}
              style={styles.multilineInput}
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />

            <FormField
              testID="exam-cap-resp-input"
              label="Triệu chứng hô hấp"
              value={capRespSymptoms}
              onChangeText={setCapRespSymptoms}
              editable={!isEditBlocked}
              containerStyle={{ marginBottom: theme.spacing.xs }}
            />
            <Text
              style={[
                styles.subLabel,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.typography.fontFamily.medium,
                },
              ]}
            >
              Hô hấp so với thường ngày
            </Text>
            <SegmentedControl
              testID="exam-cap-resp-vs-usual"
              options={respVsUsualOptions}
              value={capRespVsUsual}
              columns={3}
              disabled={isEditBlocked}
              onChange={val => setCapRespVsUsual(val)}
              style={{ marginBottom: theme.spacing.smd }}
            />

            <FormField
              testID="exam-cap-cardio-input"
              label="Triệu chứng tim mạch / tuần hoàn"
              value={capCardioSymptoms}
              onChangeText={setCapCardioSymptoms}
              editable={!isEditBlocked}
              containerStyle={{ marginBottom: theme.spacing.xs }}
            />
            <Text
              style={[
                styles.subLabel,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.typography.fontFamily.medium,
                },
              ]}
            >
              Tim mạch so với thường ngày
            </Text>
            <SegmentedControl
              testID="exam-cap-cardio-vs-usual"
              options={cardioVsUsualOptions}
              value={capCardioVsUsual}
              columns={3}
              disabled={isEditBlocked}
              onChange={val => setCapCardioVsUsual(val)}
              style={{ marginBottom: theme.spacing.smd }}
            />

            <FormField
              testID="exam-cap-gi-input"
              label="Triệu chứng tiêu hóa"
              value={capGiSymptoms}
              onChangeText={setCapGiSymptoms}
              editable={!isEditBlocked}
              containerStyle={{ marginBottom: theme.spacing.sm }}
            />
            <FormField
              testID="exam-cap-vomiting-input"
              label="Số lần nôn"
              unitLabel="lần"
              keyboardType="numeric"
              placeholder="0"
              value={capVomitingCount}
              onChangeText={text => {
                setCapVomitingCount(text);
                if (vomitingError) {
                  setVomitingError(null);
                }
              }}
              errorMessage={vomitingError}
              editable={!isEditBlocked}
              containerStyle={{ marginBottom: theme.spacing.xs }}
            />
            <Text
              style={[
                styles.subLabel,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.typography.fontFamily.medium,
                },
              ]}
            >
              Tiêu hóa so với thường ngày
            </Text>
            <SegmentedControl
              testID="exam-cap-gi-vs-usual"
              options={giVsUsualOptions}
              value={capGiVsUsual}
              columns={3}
              disabled={isEditBlocked}
              onChange={val => setCapGiVsUsual(val)}
              style={{ marginBottom: theme.spacing.smd }}
            />
          </>
        )}

        <LargeButton
          testID="exam-save-findings-button"
          label="Lưu khám da & cơ quan"
          variant="surface"
          size="compact"
          loading={findingsMutation.isPending}
          disabled={isEditBlocked || findingsMutation.isPending}
          onPress={handleSaveFindings}
        />
      </WarmCard>

      <LargeButton
        testID="exam-next-labs-button"
        label="Tiếp: Cận lâm sàng"
        variant="primary"
        onPress={handleNextToLabs}
        style={{ marginBottom: theme.spacing.lg }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
  subLabel: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  flexCol: {
    flex: 1,
    minWidth: 0,
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  expandText: {
    fontSize: 13,
    lineHeight: 18,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyTitle: {
    marginBottom: 0,
  },
  historyList: {
    marginTop: 8,
  },
});
