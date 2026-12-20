import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PROMS_SCORE_BOUNDS,
  type ChronicExamFindings,
  type ClinicalDraftRecord,
  type ClinicalDraftSyncState,
  type ClinicalRecordType,
  type ExamRecord,
  type UpsertAcuteExamFindingsPayload,
  type UpsertChronicExamFindingsPayload,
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
  FilterChip,
  FormField,
  LargeButton,
  MetricTile,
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
import { promsLocalAdapter } from '../adapters/promsLocalAdapter';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../api/clinicalCatalogRepository';
import {
  createExam,
  getDoctorClinicalErrorMessage,
  getExamDetail,
  getExamProms,
  getExamsByRecord,
  upsertAcuteExamFindings,
  upsertChronicExamFindings,
  upsertExamProms,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorAngioedemaScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorAngioedema'
>;

type BinaryChoice = 'yes' | 'no' | '';
type AngioSideChoice = 'Một bên' | 'Hai bên' | '';
type OnsetOrderChoice = 'Sẩn phù' | 'Phù mạch' | 'Cùng lúc' | '';

type AngioSiteKey =
  | 'lip_swelling'
  | 'eyelid_swelling'
  | 'tongue_swelling'
  | 'laryngeal_swelling'
  | 'hand_swelling'
  | 'foot_swelling'
  | 'genital_swelling'
  | 'other_facial_swelling'
  | 'swelling_at_other_sites';

type AngioSiteFlags = Record<AngioSiteKey, boolean>;

export interface AngioedemaDraftSection {
  currentlyHasAngioedema?: BinaryChoice;
  duringEpisode?: BinaryChoice;
  withinLastWeek?: BinaryChoice;
  sites?: AngioSiteFlags;
  otherSiteDetails?: string;
  side?: AngioSideChoice;
  episodeCount?: string;
  hospitalizationCount?: string;
  durationWithoutMedication?: string;
  durationWithMedication?: string;
  onsetOrder?: OnsetOrderChoice;
  occurrenceInterval?: string;
  aas7Score?: string;
  aectScore?: string;
}

const INITIAL_SITE_FLAGS: AngioSiteFlags = {
  lip_swelling: false,
  eyelid_swelling: false,
  tongue_swelling: false,
  laryngeal_swelling: false,
  hand_swelling: false,
  foot_swelling: false,
  genital_swelling: false,
  other_facial_swelling: false,
  swelling_at_other_sites: false,
};

const SITE_OPTIONS: ReadonlyArray<{
  key: AngioSiteKey;
  label: string;
  testID: string;
}> = [
  { key: 'lip_swelling', label: 'Môi', testID: 'angioedema-site-lip' },
  { key: 'eyelid_swelling', label: 'Mi mắt', testID: 'angioedema-site-eyelid' },
  { key: 'tongue_swelling', label: 'Lưỡi', testID: 'angioedema-site-tongue' },
  {
    key: 'laryngeal_swelling',
    label: 'Thanh quản',
    testID: 'angioedema-site-laryngeal',
  },
  { key: 'hand_swelling', label: 'Tay', testID: 'angioedema-site-hand' },
  { key: 'foot_swelling', label: 'Chân', testID: 'angioedema-site-foot' },
  {
    key: 'genital_swelling',
    label: 'Sinh dục',
    testID: 'angioedema-site-genital',
  },
  {
    key: 'other_facial_swelling',
    label: 'Vùng mặt khác',
    testID: 'angioedema-site-other-facial',
  },
  {
    key: 'swelling_at_other_sites',
    label: 'Khác',
    testID: 'angioedema-site-other',
  },
];

const SIDE_OPTIONS: ReadonlyArray<SegmentedOption<'Một bên' | 'Hai bên'>> = [
  { value: 'Một bên', label: 'Một bên', testID: 'angioedema-side-unilateral' },
  { value: 'Hai bên', label: 'Hai bên', testID: 'angioedema-side-bilateral' },
];

const ONSET_ORDER_OPTIONS: ReadonlyArray<
  SegmentedOption<'Sẩn phù' | 'Phù mạch' | 'Cùng lúc'>
> = [
  { value: 'Sẩn phù', label: 'Sẩn phù', testID: 'angioedema-onset-wheal' },
  { value: 'Phù mạch', label: 'Phù mạch', testID: 'angioedema-onset-angio' },
  { value: 'Cùng lúc', label: 'Cùng lúc', testID: 'angioedema-onset-same' },
];

function makeBinaryOptions(
  prefix: string,
): ReadonlyArray<SegmentedOption<'yes' | 'no'>> {
  return [
    { value: 'yes', label: 'Có', testID: `${prefix}-yes` },
    { value: 'no', label: 'Không', testID: `${prefix}-no` },
  ];
}

const CURRENT_OPTIONS = makeBinaryOptions('angioedema-current');
const EPISODE_OPTIONS = makeBinaryOptions('angioedema-episode');
const LAST_WEEK_OPTIONS = makeBinaryOptions('angioedema-last-week');

const RECORD_STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

const DRAFT_STEP_MAPPING: ReadonlyArray<[string, ClinicalStepRouteName]> = [
  ['group1_storage', 'DoctorClinicalRecordHub'],
  ['group2_orientation', 'DoctorClinicalRecordHub'],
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

function toBinaryChoice(val?: boolean | null): BinaryChoice {
  if (val === true) {
    return 'yes';
  }
  if (val === false) {
    return 'no';
  }
  return '';
}

function fromBinaryChoice(val?: BinaryChoice): boolean | null {
  if (val === 'yes') {
    return true;
  }
  if (val === 'no') {
    return false;
  }
  return null;
}

function parseOptionalNonNegNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) {
    return Number.NaN;
  }
  return num;
}

function deriveCompletedSteps(
  draft?: ClinicalDraftRecord | null,
): ClinicalStepRouteName[] {
  const sections = draft?.sections ?? {};
  const set = new Set<ClinicalStepRouteName>();
  for (const [key, routeName] of DRAFT_STEP_MAPPING) {
    if (sections[key]) {
      set.add(routeName);
    }
  }
  return Array.from(set);
}

/**
 * Doctor Clinical Angioedema Screen (`#angio` in V3 mockup).
 * Manages swelling site multi-select with immediate airway emergency AlertBox
 * when tongue or laryngeal swelling is chosen, frequency/duration fields,
 * AAS7 (`examRepository`) and AECT (`promsLocalAdapter`) scores, and offline draft sync.
 */
export function DoctorAngioedemaScreen({
  route,
  navigation,
}: DoctorAngioedemaScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const currentDoctorId = useSessionStore(state => state.user?.id ?? null);
  const {
    medicalRecordId,
    patientId: routePatientId,
    examId: routeExamId,
    assignedDoctorId: routeAssignedDoctorId,
    labRequestId: routeLabRequestId,
  } = route.params;

  const [draftState, setDraftState] = useState<ClinicalDraftRecord | null>(() =>
    clinicalDraftStore.getDraft(medicalRecordId),
  );
  const [createdExam, setCreatedExam] = useState<ExamRecord | null>(null);
  const [hydratedKey, setHydratedKey] = useState<string>('');

  const [currentlyHasAngioedema, setCurrentlyHasAngioedema] =
    useState<BinaryChoice>('');
  const [duringEpisode, setDuringEpisode] = useState<BinaryChoice>('');
  const [withinLastWeek, setWithinLastWeek] = useState<BinaryChoice>('');
  const [sites, setSites] = useState<AngioSiteFlags>(INITIAL_SITE_FLAGS);
  const [otherSiteDetails, setOtherSiteDetails] = useState<string>('');
  const [side, setSide] = useState<AngioSideChoice>('');
  const [episodeCount, setEpisodeCount] = useState<string>('');
  const [hospitalizationCount, setHospitalizationCount] = useState<string>('');
  const [durationWithoutMedication, setDurationWithoutMedication] =
    useState<string>('');
  const [durationWithMedication, setDurationWithMedication] =
    useState<string>('');
  const [onsetOrder, setOnsetOrder] = useState<OnsetOrderChoice>('');
  const [occurrenceInterval, setOccurrenceInterval] = useState<string>('');
  const [aas7Score, setAas7Score] = useState<string>('');
  const [aectScore, setAectScore] = useState<string>('');

  const [aas7Error, setAas7Error] = useState<string | null>(null);
  const [aectError, setAectError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const formRef = useRef<Required<AngioedemaDraftSection>>({
    currentlyHasAngioedema: '',
    duringEpisode: '',
    withinLastWeek: '',
    sites: INITIAL_SITE_FLAGS,
    otherSiteDetails: '',
    side: '',
    episodeCount: '',
    hospitalizationCount: '',
    durationWithoutMedication: '',
    durationWithMedication: '',
    onsetOrder: '',
    occurrenceInterval: '',
    aas7Score: '',
    aectScore: '',
  });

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
    if (
      createdExam &&
      !base.some(item => item.exam_id === createdExam.exam_id)
    ) {
      return [...base, createdExam];
    }
    return base;
  }, [examsQuery.data, createdExam]);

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

  const activeExamId = activeExam?.exam_id ?? routeExamId;
  const detail = detailQuery.data;
  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';
  const recordType = inferRecordType(exams, detail);

  const examDetailQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examDetail(activeExamId ?? 'none'),
    queryFn: () => getExamDetail(activeExamId!),
    enabled: Boolean(activeExamId),
  });

  const promsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examProms(activeExamId ?? ''),
    queryFn: () => getExamProms(activeExamId!),
    enabled: Boolean(activeExamId) && recordType === 'MAN',
  });

  useEffect(() => {
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    return clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
  }, [medicalRecordId]);

  useEffect(() => {
    const syncToken = [
      medicalRecordId,
      activeExamId ?? 'no-exam',
      examDetailQuery.dataUpdatedAt,
      detailQuery.dataUpdatedAt,
      promsQuery.dataUpdatedAt,
    ].join(':');

    if (hydratedKey === syncToken) {
      return;
    }

    const currentDraft = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(currentDraft);
    const angioDraft = currentDraft?.sections?.angioedema as
      | AngioedemaDraftSection
      | undefined;

    const examDetail = examDetailQuery.data ?? activeExam;
    const findings = examDetail?.clinical_findings;
    const chronic =
      findings && findings.record_type === 'MAN'
        ? (findings as ChronicExamFindings)
        : undefined;
    const storedProms = promsQuery.data
      ? promsLocalAdapter.syncFromBackend(medicalRecordId, promsQuery.data)
      : promsLocalAdapter.getScores(medicalRecordId, activeExamId);

    const nextCurrent =
      angioDraft?.currentlyHasAngioedema ??
      toBinaryChoice(chronic?.currently_has_angioedema);
    setCurrentlyHasAngioedema(nextCurrent);

    const nextEpisode =
      angioDraft?.duringEpisode ??
      toBinaryChoice(chronic?.angioedema_during_episode);
    setDuringEpisode(nextEpisode);

    const nextLastWeek =
      angioDraft?.withinLastWeek ??
      toBinaryChoice(chronic?.angioedema_within_last_week);
    setWithinLastWeek(nextLastWeek);

    const nextSites: AngioSiteFlags = angioDraft?.sites
      ? { ...INITIAL_SITE_FLAGS, ...angioDraft.sites }
      : chronic
      ? {
          lip_swelling: Boolean(chronic.lip_swelling),
          eyelid_swelling: Boolean(chronic.eyelid_swelling),
          tongue_swelling: Boolean(chronic.tongue_swelling),
          laryngeal_swelling: Boolean(chronic.laryngeal_swelling),
          hand_swelling: Boolean(chronic.hand_swelling),
          foot_swelling: Boolean(chronic.foot_swelling),
          genital_swelling: Boolean(chronic.genital_swelling),
          other_facial_swelling: Boolean(chronic.other_facial_swelling),
          swelling_at_other_sites: Boolean(chronic.swelling_at_other_sites),
        }
      : INITIAL_SITE_FLAGS;
    setSites(nextSites);

    const nextOtherDetails =
      angioDraft?.otherSiteDetails !== undefined
        ? angioDraft.otherSiteDetails
        : chronic?.other_swelling_site_details ?? '';
    setOtherSiteDetails(nextOtherDetails);

    const nextSide: AngioSideChoice = angioDraft?.side
      ? angioDraft.side
      : chronic?.angioedema_side === 'Một bên' ||
        chronic?.angioedema_side === 'Hai bên'
      ? chronic.angioedema_side
      : '';
    setSide(nextSide);

    const nextEpCount =
      angioDraft?.episodeCount !== undefined
        ? angioDraft.episodeCount
        : chronic?.angioedema_episode_count != null
        ? String(chronic.angioedema_episode_count)
        : '';
    setEpisodeCount(nextEpCount);

    const nextHospCount =
      angioDraft?.hospitalizationCount !== undefined
        ? angioDraft.hospitalizationCount
        : chronic?.severe_angioedema_hospitalization_count != null
        ? String(chronic.severe_angioedema_hospitalization_count)
        : '';
    setHospitalizationCount(nextHospCount);

    const nextDurNoMed =
      angioDraft?.durationWithoutMedication !== undefined
        ? angioDraft.durationWithoutMedication
        : chronic?.angioedema_duration_without_medication ?? '';
    setDurationWithoutMedication(nextDurNoMed);

    const nextDurWithMed =
      angioDraft?.durationWithMedication !== undefined
        ? angioDraft.durationWithMedication
        : chronic?.angioedema_duration_with_medication ?? '';
    setDurationWithMedication(nextDurWithMed);

    const nextOnsetOrder: OnsetOrderChoice = angioDraft?.onsetOrder
      ? angioDraft.onsetOrder
      : chronic?.onset_order_relative_to_wheals === 'Sẩn phù' ||
        chronic?.onset_order_relative_to_wheals === 'Phù mạch' ||
        chronic?.onset_order_relative_to_wheals === 'Cùng lúc'
      ? chronic.onset_order_relative_to_wheals
      : '';
    setOnsetOrder(nextOnsetOrder);

    const nextInterval =
      angioDraft?.occurrenceInterval !== undefined
        ? angioDraft.occurrenceInterval
        : chronic?.occurrence_interval ?? '';
    setOccurrenceInterval(nextInterval);

    const nextAas7 =
      angioDraft?.aas7Score !== undefined
        ? angioDraft.aas7Score
        : chronic?.aas7_score != null
        ? String(chronic.aas7_score)
        : '';
    setAas7Score(nextAas7);

    const nextAect =
      angioDraft?.aectScore !== undefined
        ? angioDraft.aectScore
        : storedProms?.aect != null
        ? String(storedProms.aect)
        : promsQuery.data?.aect_score != null
        ? String(promsQuery.data.aect_score)
        : '';
    setAectScore(nextAect);

    formRef.current = {
      currentlyHasAngioedema: nextCurrent,
      duringEpisode: nextEpisode,
      withinLastWeek: nextLastWeek,
      sites: nextSites,
      otherSiteDetails: nextOtherDetails,
      side: nextSide,
      episodeCount: nextEpCount,
      hospitalizationCount: nextHospCount,
      durationWithoutMedication: nextDurNoMed,
      durationWithMedication: nextDurWithMed,
      onsetOrder: nextOnsetOrder,
      occurrenceInterval: nextInterval,
      aas7Score: nextAas7,
      aectScore: nextAect,
    };

    setHydratedKey(syncToken);
  }, [
    medicalRecordId,
    activeExamId,
    activeExam,
    examDetailQuery.data,
    examDetailQuery.dataUpdatedAt,
    detailQuery.dataUpdatedAt,
    promsQuery.data,
    promsQuery.dataUpdatedAt,
    hydratedKey,
  ]);

  const buildDraftPayload = (
    overrides?: Partial<AngioedemaDraftSection>,
  ): AngioedemaDraftSection => {
    const merged: Required<AngioedemaDraftSection> = {
      ...formRef.current,
      ...overrides,
      sites: overrides?.sites ?? formRef.current.sites,
    };
    formRef.current = merged;
    return merged;
  };

  const persistLocalDraft = (
    overrides?: Partial<AngioedemaDraftSection>,
    syncState: ClinicalDraftSyncState = 'local_draft',
  ): AngioedemaDraftSection => {
    const payload = buildDraftPayload(overrides);
    const updated = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'angioedema',
      payload,
      { syncState },
    );
    setDraftState(updated);
    return payload;
  };

  const createExamMutation = useMutation({
    mutationFn: () => createExam({ record_id: medicalRecordId }),
    onSuccess: created => {
      setCreatedExam(created);
      setActionError(null);
      setToastMessage(`Đã khởi tạo phiên khám #${created.exam_id}.`);
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      });
    },
    onError: err => {
      setActionError(getDoctorClinicalErrorMessage(err));
    },
  });

  const buildAcuteFindingsFields = (
    draftPayload: AngioedemaDraftSection,
  ): Omit<UpsertAcuteExamFindingsPayload, 'exam_id'> => {
    const siteFlags = draftPayload.sites ?? INITIAL_SITE_FLAGS;
    const selectedSiteLabels = SITE_OPTIONS.filter(
      opt => siteFlags[opt.key],
    ).map(opt => opt.label);
    const airwayDanger =
      siteFlags.tongue_swelling || siteFlags.laryngeal_swelling;
    return {
      respiratory_symptoms: airwayDanger
        ? 'Phù lưỡi / thanh quản (nguy cơ tắc nghẽn đường thở)'
        : null,
      skin_symptoms:
        selectedSiteLabels.length > 0
          ? `Phù mạch vị trí: ${selectedSiteLabels.join(', ')}`
          : null,
    };
  };

  const buildChronicFindingsFields = (
    draftPayload: AngioedemaDraftSection,
    parsedAas7: number | null,
  ): Omit<UpsertChronicExamFindingsPayload, 'exam_id'> => {
    const siteFlags = draftPayload.sites ?? INITIAL_SITE_FLAGS;
    const parsedEpisodeCount = parseOptionalNonNegNumber(
      draftPayload.episodeCount ?? '',
    );
    const parsedHospCount = parseOptionalNonNegNumber(
      draftPayload.hospitalizationCount ?? '',
    );
    return {
      currently_has_angioedema: fromBinaryChoice(
        draftPayload.currentlyHasAngioedema,
      ),
      angioedema_during_episode: fromBinaryChoice(draftPayload.duringEpisode),
      angioedema_within_last_week: fromBinaryChoice(
        draftPayload.withinLastWeek,
      ),
      lip_swelling: siteFlags.lip_swelling,
      eyelid_swelling: siteFlags.eyelid_swelling,
      tongue_swelling: siteFlags.tongue_swelling,
      laryngeal_swelling: siteFlags.laryngeal_swelling,
      hand_swelling: siteFlags.hand_swelling,
      foot_swelling: siteFlags.foot_swelling,
      genital_swelling: siteFlags.genital_swelling,
      other_facial_swelling: siteFlags.other_facial_swelling,
      swelling_at_other_sites: siteFlags.swelling_at_other_sites,
      other_swelling_site_details: siteFlags.swelling_at_other_sites
        ? draftPayload.otherSiteDetails?.trim() || null
        : null,
      angioedema_side: draftPayload.side || null,
      angioedema_episode_count:
        parsedEpisodeCount !== null && !Number.isNaN(parsedEpisodeCount)
          ? Math.round(parsedEpisodeCount)
          : null,
      severe_angioedema_hospitalization_count:
        parsedHospCount !== null && !Number.isNaN(parsedHospCount)
          ? Math.round(parsedHospCount)
          : null,
      angioedema_duration_without_medication:
        draftPayload.durationWithoutMedication?.trim() || null,
      angioedema_duration_with_medication:
        draftPayload.durationWithMedication?.trim() || null,
      onset_order_relative_to_wheals: draftPayload.onsetOrder || null,
      occurrence_interval: draftPayload.occurrenceInterval?.trim() || null,
      aas7_score: parsedAas7,
    };
  };

  const enqueueAngioedemaPendingOps = (
    draftPayload: AngioedemaDraftSection,
    parsedAas7: number | null,
    parsedAect: number | null,
    options?: {
      syncState?: ClinicalDraftSyncState;
      errorMessage?: string | null;
    },
  ) => {
    if (recordType === 'CAP') {
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'angioedema:findings',
          type: 'upsert_acute_findings',
          examId: activeExamId ?? null,
          payload: buildAcuteFindingsFields(draftPayload) as Record<
            string,
            unknown
          >,
        },
        options,
      );
    } else {
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'angioedema:findings',
          type: 'upsert_chronic_findings',
          examId: activeExamId ?? null,
          payload: buildChronicFindingsFields(
            draftPayload,
            parsedAas7,
          ) as Record<string, unknown>,
        },
        options,
      );
      if (parsedAect !== null) {
        clinicalDraftStore.enqueuePendingOp(
          medicalRecordId,
          {
            opKey: 'proms:aect',
            type: 'upsert_proms',
            examId: activeExamId ?? null,
            payload: { aect_score: parsedAect },
          },
          options,
        );
      }
    }
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
  };

  const saveMutation = useMutation({
    mutationFn: async (input: {
      draftPayload: AngioedemaDraftSection;
      parsedAas7: number | null;
      parsedAect: number | null;
    }) => {
      const { draftPayload, parsedAas7, parsedAect } = input;
      let targetExamId = activeExamId;
      if (!targetExamId) {
        const created = await createExam({ record_id: medicalRecordId });
        setCreatedExam(created);
        targetExamId = created.exam_id;
      }

      if (recordType === 'CAP') {
        await upsertAcuteExamFindings({
          exam_id: targetExamId,
          ...buildAcuteFindingsFields(draftPayload),
        });
        promsLocalAdapter.saveScores({
          medicalRecordId,
          examId: targetExamId,
          aect: parsedAect,
        });
      } else {
        await upsertChronicExamFindings({
          exam_id: targetExamId,
          ...buildChronicFindingsFields(draftPayload, parsedAas7),
        });

        if (parsedAect !== null || promsQuery.data?.aect_score != null) {
          const savedProms = await upsertExamProms(targetExamId, {
            aect_score: parsedAect,
          });
          promsLocalAdapter.fromBackendResult(medicalRecordId, savedProms, {
            force: true,
          });
        } else {
          promsLocalAdapter.saveScores({
            medicalRecordId,
            examId: targetExamId,
            aect: parsedAect,
          });
        }
      }

      return targetExamId;
    },
    onSuccess: savedExamId => {
      setActionError(null);
      clinicalDraftStore.removePendingOp(
        medicalRecordId,
        'angioedema:findings',
      );
      const afterRemove = clinicalDraftStore.removePendingOp(
        medicalRecordId,
        'proms:aect',
      );
      const remainingOps = afterRemove?.pendingOps?.length ?? 0;
      persistLocalDraft(undefined, remainingOps > 0 ? 'local_draft' : 'synced');
      setToastMessage('Đã lưu đặc điểm phù mạch & thang điểm.');
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      });
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examDetail(savedExamId),
      });
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examProms(savedExamId),
      });
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      enqueueAngioedemaPendingOps(
        variables.draftPayload,
        variables.parsedAas7,
        variables.parsedAect,
        { syncState: 'sync_error', errorMessage: msg },
      );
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
        testID="doctor-angioedema-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải dữ liệu phù mạch..."
          testID="angioedema-loading"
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
        testID="doctor-angioedema-screen"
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
          testID="angioedema-error"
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
  const isEditBlocked = isLocked || isPending || isOtherDoctorAssigned;

  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
    labRequestId: routeLabRequestId,
  };

  const hasAirwayEmergency = sites.tongue_swelling || sites.laryngeal_swelling;
  const completedSteps = deriveCompletedSteps(draftState);

  const handleSave = () => {
    if (isEditBlocked) {
      return;
    }

    const parsedAas7 = parseOptionalNonNegNumber(aas7Score);
    if (Number.isNaN(parsedAas7)) {
      setAas7Error('Điểm AAS7 phải là số >= 0.');
      return;
    }
    setAas7Error(null);

    const parsedAect = parseOptionalNonNegNumber(aectScore);
    const { min: aectMin, max: aectMax } = PROMS_SCORE_BOUNDS.AECT;
    if (
      Number.isNaN(parsedAect) ||
      (parsedAect !== null && (parsedAect < aectMin || parsedAect > aectMax))
    ) {
      setAectError(`Điểm AECT phải nằm trong khoảng ${aectMin}–${aectMax}.`);
      return;
    }
    setAectError(null);

    const draftPayload = persistLocalDraft(undefined, 'local_draft');
    promsLocalAdapter.saveScores({
      medicalRecordId,
      examId: activeExamId ?? null,
      aect: parsedAect,
      source: 'local_adapter',
    });

    if (isOffline) {
      enqueueAngioedemaPendingOps(draftPayload, parsedAas7, parsedAect, {
        syncState: 'local_draft',
      });
      setToastMessage('Đã lưu nháp cục bộ (ngoại tuyến).');
      return;
    }

    saveMutation.mutate({
      draftPayload,
      parsedAas7,
      parsedAect,
    });
  };

  const handleNavigateNext = () => {
    if (!isEditBlocked) {
      const hasPending =
        clinicalDraftStore.getPendingOps(medicalRecordId).length > 0;
      persistLocalDraft(
        undefined,
        isOffline || hasPending
          ? 'local_draft'
          : draftState?.syncState === 'synced'
          ? 'synced'
          : 'local_draft',
      );
    }
    navigation.navigate('DoctorHistory', forwardParams);
  };

  const aas7Display = aas7Score.trim() ? aas7Score.trim() : '—';
  const aectDisplay = aectScore.trim() ? `${aectScore.trim()} / 16` : '— / 16';

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-angioedema-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="angioedema-patient-strip"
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
        testID="angioedema-step-nav"
        currentStep="DoctorAngioedema"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorAngioedema') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <View style={[styles.headerRow, { marginBottom: theme.spacing.sm }]}>
        <View style={styles.headerTextWrap}>
          <Text
            style={[
              styles.screenTitle,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            Đặc điểm phù mạch
          </Text>
          <Text
            style={[
              styles.screenSubtitle,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            Chỉ hiện khi có phù mạch · Đánh giá vị trí & kiểm soát
          </Text>
        </View>
        <StatusBadge
          label={recordType}
          tone={recordType === 'CAP' ? 'warning' : 'teal'}
        />
      </View>

      {toastMessage ? (
        <ToastBanner
          testID="angioedema-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="angioedema-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="angioedema-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật thông tin phù mạch."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="angioedema-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ đang ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", biểu mẫu phù mạch ở chế độ chỉ đọc.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isPending && !isLocked && !isOtherDoctorAssigned ? (
        <AlertBox
          testID="angioedema-guard-pending"
          tone="warn"
          title="Hồ sơ đang chờ tiếp nhận"
          message="Vui lòng tiếp nhận hồ sơ tại màn Tóm tắt hoặc Hub bệnh án trước khi chỉnh sửa phù mạch."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {!activeExamId ? (
        <WarmCard style={{ marginBottom: theme.spacing.sm }}>
          <AlertBox
            testID="angioedema-no-exam-alert"
            tone="warn"
            title="Chưa có phiên khám đang chọn"
            message="Bạn vẫn có thể nhập và lưu bản nháp cục bộ, hoặc khởi tạo phiên khám trước khi đồng bộ."
            style={{ marginBottom: theme.spacing.sm }}
          />
          <LargeButton
            testID="angioedema-create-exam-button"
            label="Tạo phiên khám mới"
            variant="surface"
            size="compact"
            loading={createExamMutation.isPending}
            disabled={
              isEditBlocked || isOffline || createExamMutation.isPending
            }
            onPress={() => createExamMutation.mutate()}
          />
        </WarmCard>
      ) : null}

      {hasAirwayEmergency ? (
        <AlertBox
          testID="angioedema-airway-emergency-alert"
          tone="danger"
          title="Cảnh báo cấp cứu đường thở"
          message="Người bệnh có phù lưỡi hoặc thanh quản — nguy cơ tắc nghẽn đường thở cấp. Đánh giá thông khí, SpO2 và xử trí cấp cứu ngay."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Card 1: Hiện tại & vị trí */}
      <WarmCard
        testID="angioedema-location-card"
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
          Hiện tại & vị trí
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
          Hiện tại có phù mạch?
        </Text>
        <SegmentedControl
          testID="angioedema-current-control"
          options={CURRENT_OPTIONS}
          value={currentlyHasAngioedema}
          disabled={isEditBlocked}
          onChange={val => {
            if (isEditBlocked) {
              return;
            }
            setCurrentlyHasAngioedema(val);
            persistLocalDraft({ currentlyHasAngioedema: val });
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
          Có phù mạch trong đợt này?
        </Text>
        <SegmentedControl
          testID="angioedema-episode-control"
          options={EPISODE_OPTIONS}
          value={duringEpisode}
          disabled={isEditBlocked}
          onChange={val => {
            if (isEditBlocked) {
              return;
            }
            setDuringEpisode(val);
            persistLocalDraft({ duringEpisode: val });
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
          Phù mạch trong 7 ngày qua?
        </Text>
        <SegmentedControl
          testID="angioedema-last-week-control"
          options={LAST_WEEK_OPTIONS}
          value={withinLastWeek}
          disabled={isEditBlocked}
          onChange={val => {
            if (isEditBlocked) {
              return;
            }
            setWithinLastWeek(val);
            persistLocalDraft({ withinLastWeek: val });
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
          Vị trí phù mạch
        </Text>
        <View
          style={[
            styles.chipWrap,
            { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
          ]}
        >
          {SITE_OPTIONS.map(opt => {
            const selected = sites[opt.key];
            return (
              <FilterChip
                key={opt.key}
                testID={opt.testID}
                label={opt.label}
                selected={selected}
                tone="ink"
                disabled={isEditBlocked}
                onPress={() => {
                  const nextSites: AngioSiteFlags = {
                    ...formRef.current.sites,
                    [opt.key]: !formRef.current.sites[opt.key],
                  };
                  setSites(nextSites);
                  persistLocalDraft({ sites: nextSites });
                }}
              />
            );
          })}
        </View>

        {sites.swelling_at_other_sites ? (
          <FormField
            testID="angioedema-other-site-input"
            label="Chi tiết vị trí khác"
            placeholder="Nhập vị trí phù mạch khác..."
            value={otherSiteDetails}
            editable={!isEditBlocked}
            onChangeText={text => {
              setOtherSiteDetails(text);
              persistLocalDraft({ otherSiteDetails: text });
            }}
            containerStyle={{ marginBottom: theme.spacing.md }}
          />
        ) : null}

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
          Bên tổn thương
        </Text>
        <SegmentedControl
          testID="angioedema-side-control"
          options={SIDE_OPTIONS}
          value={side}
          disabled={isEditBlocked}
          onChange={val => {
            if (isEditBlocked) {
              return;
            }
            setSide(val);
            persistLocalDraft({ side: val });
          }}
        />
      </WarmCard>

      {/* Card 2: Tần suất & mức độ */}
      <WarmCard
        testID="angioedema-severity-card"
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
          Tần suất & mức độ
        </Text>

        <View style={[styles.twoColRow, { gap: theme.spacing.sm }]}>
          <FormField
            testID="angioedema-episode-count-input"
            label="Số lần trong đợt"
            keyboardType="numeric"
            value={episodeCount}
            editable={!isEditBlocked}
            onChangeText={text => {
              setEpisodeCount(text);
              persistLocalDraft({ episodeCount: text });
            }}
            containerStyle={styles.colField}
          />
          <FormField
            testID="angioedema-hospitalization-count-input"
            label="Số lần nhập viện"
            keyboardType="numeric"
            value={hospitalizationCount}
            editable={!isEditBlocked}
            onChangeText={text => {
              setHospitalizationCount(text);
              persistLocalDraft({ hospitalizationCount: text });
            }}
            containerStyle={styles.colField}
          />
        </View>

        <FormField
          testID="angioedema-duration-no-med-input"
          label="Thời gian tồn tại khi không dùng thuốc"
          value={durationWithoutMedication}
          editable={!isEditBlocked}
          onChangeText={text => {
            setDurationWithoutMedication(text);
            persistLocalDraft({ durationWithoutMedication: text });
          }}
          containerStyle={{ marginBottom: theme.spacing.md }}
        />

        <FormField
          testID="angioedema-duration-with-med-input"
          label="Thời gian tồn tại khi có dùng thuốc"
          value={durationWithMedication}
          editable={!isEditBlocked}
          onChangeText={text => {
            setDurationWithMedication(text);
            persistLocalDraft({ durationWithMedication: text });
          }}
        />
      </WarmCard>

      {/* Card 3: Liên quan với sẩn phù & AAS7/AECT */}
      <WarmCard
        testID="angioedema-relation-card"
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
          Liên quan với sẩn phù & thang điểm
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
          Triệu chứng xuất hiện trước
        </Text>
        <SegmentedControl
          testID="angioedema-onset-order-control"
          options={ONSET_ORDER_OPTIONS}
          value={onsetOrder}
          columns={3}
          disabled={isEditBlocked}
          onChange={val => {
            if (isEditBlocked) {
              return;
            }
            setOnsetOrder(val);
            persistLocalDraft({ onsetOrder: val });
          }}
          style={{ marginBottom: theme.spacing.md }}
        />

        <FormField
          testID="angioedema-interval-input"
          label="Khoảng cách thời gian"
          unitLabel="giờ"
          keyboardType="numeric"
          value={occurrenceInterval}
          editable={!isEditBlocked}
          onChangeText={text => {
            setOccurrenceInterval(text);
            persistLocalDraft({ occurrenceInterval: text });
          }}
          containerStyle={{ marginBottom: theme.spacing.md }}
        />

        <View
          style={[
            styles.twoColRow,
            { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
          ]}
        >
          <FormField
            testID="angioedema-aas7-input"
            label="Điểm AAS7"
            keyboardType="numeric"
            placeholder="0–105"
            value={aas7Score}
            errorMessage={aas7Error}
            editable={!isEditBlocked}
            onChangeText={text => {
              setAas7Score(text);
              if (aas7Error) {
                setAas7Error(null);
              }
              persistLocalDraft({ aas7Score: text });
            }}
            containerStyle={styles.colField}
          />
          <FormField
            testID="angioedema-aect-input"
            label="Điểm AECT"
            unitLabel="/ 16"
            keyboardType="numeric"
            placeholder="0–16"
            value={aectScore}
            errorMessage={aectError}
            editable={!isEditBlocked}
            onChangeText={text => {
              setAectScore(text);
              if (aectError) {
                setAectError(null);
              }
              persistLocalDraft({ aectScore: text });
            }}
            containerStyle={styles.colField}
          />
        </View>

        <View style={[styles.statGrid, { gap: theme.spacing.sm }]}>
          <MetricTile
            testID="angioedema-metric-aas7"
            variant="subtle"
            label="AAS7"
            value={aas7Display}
            style={styles.colField}
          />
          <MetricTile
            testID="angioedema-metric-aect"
            variant="subtle"
            label="AECT"
            value={aectDisplay}
            style={styles.colField}
          />
        </View>
      </WarmCard>

      <View style={[styles.actionsWrap, { gap: theme.spacing.sm }]}>
        <LargeButton
          testID="angioedema-save-button"
          label="Lưu đặc điểm phù mạch"
          variant="surface"
          loading={saveMutation.isPending}
          disabled={isEditBlocked || saveMutation.isPending}
          onPress={handleSave}
        />
        <LargeButton
          testID="angioedema-next-button"
          label="Tiếp: Bệnh sử & tiền sử"
          variant="primary"
          onPress={handleNavigateNext}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  screenTitle: {
    fontSize: 20,
    lineHeight: 26,
  },
  screenSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 11,
  },
  fieldLabel: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 7,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  twoColRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 13,
  },
  colField: {
    flex: 1,
  },
  statGrid: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  actionsWrap: {
    marginBottom: 16,
  },
});
