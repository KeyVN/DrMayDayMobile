import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ChronicExamFindings,
  ClinicalDraftRecord,
  ClinicalDraftSyncState,
  ClinicalRecordType,
  DiseaseCourseManifestation,
  ExamRecord,
  LesionDetailItemInput,
  UpsertAcuteExamFindingsPayload,
  UpsertChronicExamFindingsPayload,
} from '../../../contracts/doctorClinicalV3.contract';
import type {
  MedicalRecordDetail,
  MedicalRecordStatus,
} from '../../../contracts/medicalRecord.contract';
import type { Uas7HistoryEntry } from '../../../contracts/uas7.contract';
import { isNotFoundApiError } from '../../../core/api/errorCodes';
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
  SourceBadge,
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
import {
  listLesionEpisodes,
  listLesionLocationsByEpisode,
  listLesionPhotosByLocation,
} from '../../lesion/api/lesionRepository';
import { getUas7History, UAS7_QUERY_KEYS } from '../../uas7/api/uas7Repository';
import {
  addDaysToScoreDate,
  calculateSevenDayTotal,
  sortEntriesByDateAsc,
} from '../../uas7/utils/uas7Calculator';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import {
  DOCTOR_CLINICAL_QUERY_KEYS,
  getWhealCharacteristics,
} from '../api/clinicalCatalogRepository';
import {
  addLesionDetailsBulk,
  createExam,
  getDoctorClinicalErrorMessage,
  getExamDetail,
  getExamsByRecord,
  getLesionDetails,
  updateLesionDetail,
  upsertAcuteExamFindings,
  upsertChronicExamFindings,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorWhealScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorWheal'
>;

type WhealPatternChoice = 'spontaneous' | 'inducible' | 'equivalent' | '';
type BinaryChoice = 'yes' | 'no' | '';

export interface WhealDraftSection {
  pattern?: WhealPatternChoice;
  triggers?: string[];
  currentlyHasWheals?: BinaryChoice;
  noMedDescription?: string;
  withMedDescription?: string;
  selectedCharacteristicId?: string | null;
  exacerbatingFactors?: string[];
  wheal_exacerbating_factors?: string;
  uas7Total?: number | null;
  iss7Total?: number | null;
  hss7Total?: number | null;
  photoCount?: number;
}

const PATTERN_OPTIONS: ReadonlyArray<
  SegmentedOption<'spontaneous' | 'inducible' | 'equivalent'>
> = [
  {
    value: 'spontaneous',
    label: 'Tự phát',
    testID: 'wheal-pattern-spontaneous',
  },
  {
    value: 'inducible',
    label: 'Kích thích',
    testID: 'wheal-pattern-inducible',
  },
  { value: 'equivalent', label: 'Cả hai', testID: 'wheal-pattern-equivalent' },
];

const BINARY_OPTIONS: ReadonlyArray<SegmentedOption<'yes' | 'no'>> = [
  { value: 'yes', label: 'Có', testID: 'wheal-current-yes' },
  { value: 'no', label: 'Không', testID: 'wheal-current-no' },
];

const TRIGGER_OPTIONS = [
  { label: 'Cọ xát', slug: 'co-xat' },
  { label: 'Lạnh', slug: 'lanh' },
  { label: 'Nóng', slug: 'nong' },
  { label: 'Áp lực', slug: 'ap-luc' },
  { label: 'Vận động', slug: 'van-dong' },
] as const;

const EXACERBATING_OPTIONS = [
  { label: 'NSAIDs', slug: 'nsaids' },
  { label: 'Stress', slug: 'stress' },
  { label: 'Nóng', slug: 'nong' },
  { label: 'Rượu', slug: 'ruou' },
] as const;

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

function parseCommaList(raw?: string | null): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
}

function toggleStringItem(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter(item => item !== value)
    : [...list, value];
}

function computeSevenDayBreakdown(entries: readonly Uas7HistoryEntry[]): {
  uas7: number | null;
  iss7: number | null;
  hss7: number | null;
} {
  if (entries.length === 0) {
    return { uas7: null, iss7: null, hss7: null };
  }
  const sorted = sortEntriesByDateAsc(entries);
  const endDate = sorted[sorted.length - 1].score_date;
  const startDate = addDaysToScoreDate(endDate, -6);

  const uniqueByDate = new Map<string, Uas7HistoryEntry>();
  for (const entry of sorted) {
    if (entry.score_date >= startDate && entry.score_date <= endDate) {
      uniqueByDate.set(entry.score_date, entry);
    }
  }

  let iss7 = 0;
  let hss7 = 0;
  for (const entry of uniqueByDate.values()) {
    iss7 += entry.iss7;
    hss7 += entry.hss7;
  }

  return {
    uas7: calculateSevenDayTotal(entries),
    iss7,
    hss7,
  };
}

function extractPatientWhealDescription(
  detail?: MedicalRecordDetail | null,
): string {
  const answers = detail?.answers ?? [];
  const preferred = answers.find(ans => {
    const qid = ans.question_id.toLowerCase();
    return (
      qid.includes('wheal') ||
      qid.includes('san-phu') ||
      qid.includes('skin-symptom') ||
      qid.includes('rash-desc')
    );
  });
  if (preferred) {
    return (preferred.answer_text ?? preferred.answer_value ?? '').trim();
  }
  const severity = answers.find(ans => ans.question_id === 'q-rash-severity');
  if (severity) {
    return (severity.answer_text ?? severity.answer_value ?? '').trim();
  }
  return '';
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
 * Doctor Clinical Wheal Characteristics Screen (`#wheal` in V3 mockup).
 * Supports `MAN` (`upsertChronicExamFindings` + `lesion-details`) and
 * `CAP` (`upsertAcuteExamFindings`) branching, patient answer prefill,
 * 4 disease-activity MetricTiles, and offline local_draft persistence.
 */
const WHEAL_CHARACTERISTIC_LABEL_MAP: Record<string, string> = {
  'hinh dang tron / bau duc': 'Hình dạng tròn / bầu dục',
  'hình dang tron / bau duc': 'Hình dạng tròn / bầu dục',
  'hinh dang dia ly': 'Hình dạng địa lý',
  'mau do hong': 'Màu đỏ hồng',
};

export function formatWhealCharacteristicLabel(raw: string): string {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return WHEAL_CHARACTERISTIC_LABEL_MAP[normalized] ?? raw;
}

export function DoctorWhealScreen({
  route,
  navigation,
}: DoctorWhealScreenProps): React.JSX.Element {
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

  const [pattern, setPattern] = useState<WhealPatternChoice>('');
  const [triggers, setTriggers] = useState<string[]>([]);
  const [currentlyHasWheals, setCurrentlyHasWheals] =
    useState<BinaryChoice>('');
  const [noMedDescription, setNoMedDescription] = useState<string>('');
  const [withMedDescription, setWithMedDescription] = useState<string>('');
  const [selectedCharacteristicId, setSelectedCharacteristicId] = useState<
    string | null
  >(null);
  const [exacerbatingFactors, setExacerbatingFactors] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const formRef = useRef<{
    pattern: WhealPatternChoice;
    triggers: string[];
    currentlyHasWheals: BinaryChoice;
    noMedDescription: string;
    withMedDescription: string;
    selectedCharacteristicId: string | null;
    exacerbatingFactors: string[];
  }>({
    pattern: '',
    triggers: [],
    currentlyHasWheals: '',
    noMedDescription: '',
    withMedDescription: '',
    selectedCharacteristicId: null,
    exacerbatingFactors: [],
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
        if (isNotFoundApiError(err)) {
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

  const lesionDetailsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.lesionDetails(activeExamId ?? 'none'),
    queryFn: async () => {
      try {
        return await getLesionDetails(activeExamId!);
      } catch {
        return [];
      }
    },
    enabled: Boolean(activeExamId),
  });

  const characteristicsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.whealCharacteristics(),
    queryFn: getWhealCharacteristics,
  });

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

  const lesionEpisodesPhotosQuery = useQuery({
    queryKey: ['doctor-clinical', 'wheal-photos', medicalRecordId] as const,
    queryFn: async () => {
      try {
        const episodesPage = await listLesionEpisodes({
          medical_record_id: medicalRecordId,
          page: 1,
          limit: 50,
        });
        if (episodesPage.items.length === 0) {
          return 0;
        }
        const locationLists = await Promise.all(
          episodesPage.items.map(ep => listLesionLocationsByEpisode(ep.id)),
        );
        const allLocations = locationLists.flat();
        if (allLocations.length === 0) {
          return 0;
        }
        const photoLists = await Promise.all(
          allLocations.map(loc => listLesionPhotosByLocation(loc.id)),
        );
        return photoLists.flat().length;
      } catch {
        return 0;
      }
    },
  });

  const activityStats = useMemo(
    () => computeSevenDayBreakdown(uas7Query.data ?? []),
    [uas7Query.data],
  );

  const answerAttachmentsCount = useMemo(
    () =>
      (detail?.answers ?? []).reduce(
        (total, ans) => total + (ans.attachments?.length ?? 0),
        0,
      ),
    [detail?.answers],
  );

  const totalPhotoCount =
    (lesionEpisodesPhotosQuery.data ?? 0) + answerAttachmentsCount;

  // Hydrate initial state from draft, exam clinical_findings, lesionDetails, and patient answers
  useEffect(() => {
    const syncToken = [
      medicalRecordId,
      activeExamId ?? 'no-exam',
      examDetailQuery.dataUpdatedAt,
      lesionDetailsQuery.dataUpdatedAt,
      detailQuery.dataUpdatedAt,
    ].join(':');

    if (hydratedKey === syncToken) {
      return;
    }

    const currentDraft = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(currentDraft);
    const whealDraft = currentDraft?.sections?.wheal as
      | WhealDraftSection
      | undefined;

    const examDetail = examDetailQuery.data ?? activeExam;
    const findings = examDetail?.clinical_findings;
    const chronic =
      findings && findings.record_type === 'MAN'
        ? (findings as ChronicExamFindings)
        : undefined;
    const acute =
      findings && findings.record_type === 'CAP' ? findings : undefined;

    // Pattern
    let nextPattern: WhealPatternChoice = '';
    if (whealDraft?.pattern) {
      nextPattern = whealDraft.pattern;
    } else if (chronic?.equivalent_urticaria_pattern) {
      nextPattern = 'equivalent';
    } else if (chronic?.inducible_urticaria_predominant) {
      nextPattern = 'inducible';
    } else if (chronic?.spontaneous_urticaria_predominant) {
      nextPattern = 'spontaneous';
    }
    setPattern(nextPattern);

    // Triggers
    let nextTriggers: string[] = [];
    if (whealDraft?.triggers) {
      nextTriggers = whealDraft.triggers;
    } else if (chronic?.wheal_occurrence_context) {
      nextTriggers = parseCommaList(chronic.wheal_occurrence_context);
    }
    setTriggers(nextTriggers);

    // Currently has wheals
    let nextCurrent: BinaryChoice = '';
    if (whealDraft?.currentlyHasWheals) {
      nextCurrent = whealDraft.currentlyHasWheals;
    } else if (
      chronic?.currently_has_wheals !== undefined &&
      chronic?.currently_has_wheals !== null
    ) {
      nextCurrent = chronic.currently_has_wheals ? 'yes' : 'no';
    } else if (acute?.has_wheals !== undefined && acute?.has_wheals !== null) {
      nextCurrent = acute.has_wheals ? 'yes' : 'no';
    } else {
      const rashAns = detail?.answers?.find(
        a => a.question_id === 'q-has-rash',
      );
      if (rashAns?.answer_value === 'yes') {
        nextCurrent = 'yes';
      } else if (rashAns?.answer_value === 'no') {
        nextCurrent = 'no';
      }
    }
    setCurrentlyHasWheals(nextCurrent);

    // Lesion details + Patient prefill
    const existingLesions = lesionDetailsQuery.data ?? [];
    const noMedLesion =
      existingLesions.find(l => l.medication_status === 'Khong dung thuoc') ??
      existingLesions[0];
    const withMedLesion = existingLesions.find(
      l => l.medication_status === 'Co dung thuoc',
    );

    let nextNoMed = '';
    if (whealDraft?.noMedDescription !== undefined) {
      nextNoMed = whealDraft.noMedDescription;
    } else if (
      noMedLesion?.progression ||
      noMedLesion?.special_location_details
    ) {
      nextNoMed =
        noMedLesion.progression ?? noMedLesion.special_location_details ?? '';
    } else if (acute?.skin_symptoms) {
      nextNoMed = acute.skin_symptoms;
    } else {
      const prefill = extractPatientWhealDescription(detail);
      if (prefill) {
        nextNoMed = prefill;
      }
    }
    setNoMedDescription(nextNoMed);

    let nextWithMed = '';
    if (whealDraft?.withMedDescription !== undefined) {
      nextWithMed = whealDraft.withMedDescription;
    } else if (withMedLesion?.progression) {
      nextWithMed = withMedLesion.progression;
    }
    setWithMedDescription(nextWithMed);

    let nextCharId: string | null = null;
    if (whealDraft?.selectedCharacteristicId !== undefined) {
      nextCharId = whealDraft.selectedCharacteristicId;
    } else if (noMedLesion?.wheal_characteristic_id) {
      nextCharId = noMedLesion.wheal_characteristic_id;
    }
    setSelectedCharacteristicId(nextCharId);

    // Exacerbating factors
    let nextExacerbating: string[] = [];
    if (whealDraft?.exacerbatingFactors) {
      nextExacerbating = whealDraft.exacerbatingFactors;
    } else if (chronic?.wheal_exacerbating_factors) {
      nextExacerbating = parseCommaList(chronic.wheal_exacerbating_factors);
    }
    setExacerbatingFactors(nextExacerbating);

    formRef.current = {
      pattern: nextPattern,
      triggers: nextTriggers,
      currentlyHasWheals: nextCurrent,
      noMedDescription: nextNoMed,
      withMedDescription: nextWithMed,
      selectedCharacteristicId: nextCharId,
      exacerbatingFactors: nextExacerbating,
    };

    setHydratedKey(syncToken);
  }, [
    medicalRecordId,
    activeExamId,
    activeExam,
    examDetailQuery.data,
    examDetailQuery.dataUpdatedAt,
    lesionDetailsQuery.data,
    lesionDetailsQuery.dataUpdatedAt,
    detail,
    detailQuery.dataUpdatedAt,
    hydratedKey,
  ]);

  const buildDraftPayload = (
    overrides?: Partial<WhealDraftSection>,
  ): WhealDraftSection => {
    const merged = {
      ...formRef.current,
      ...overrides,
    };
    formRef.current = {
      pattern: merged.pattern ?? '',
      triggers: merged.triggers ?? [],
      currentlyHasWheals: merged.currentlyHasWheals ?? '',
      noMedDescription: merged.noMedDescription ?? '',
      withMedDescription: merged.withMedDescription ?? '',
      selectedCharacteristicId: merged.selectedCharacteristicId ?? null,
      exacerbatingFactors: merged.exacerbatingFactors ?? [],
    };
    return {
      ...formRef.current,
      wheal_exacerbating_factors:
        formRef.current.exacerbatingFactors.join(', '),
      uas7Total: activityStats.uas7,
      iss7Total: activityStats.iss7,
      hss7Total: activityStats.hss7,
      photoCount: totalPhotoCount,
    };
  };

  useEffect(() => {
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    return clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
  }, [medicalRecordId]);

  const persistLocalDraft = (
    overrides?: Partial<WhealDraftSection>,
    syncState: ClinicalDraftSyncState = 'local_draft',
  ): WhealDraftSection => {
    const payload = buildDraftPayload(overrides);
    const updated = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'wheal',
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

  const buildFindingsSyncOp = (
    draftPayload: WhealDraftSection,
  ):
    | {
        type: 'upsert_acute_findings';
        payload: Omit<UpsertAcuteExamFindingsPayload, 'exam_id'>;
      }
    | {
        type: 'upsert_chronic_findings';
        payload: Omit<UpsertChronicExamFindingsPayload, 'exam_id'>;
      } => {
    const currentBool =
      draftPayload.currentlyHasWheals === 'yes'
        ? true
        : draftPayload.currentlyHasWheals === 'no'
        ? false
        : null;
    const triggersText = (draftPayload.triggers ?? []).join(', ') || null;
    const exacerbatingText =
      (draftPayload.exacerbatingFactors ?? []).join(', ') || null;

    if (recordType === 'CAP') {
      const skinSummaryParts = [
        draftPayload.noMedDescription?.trim(),
        draftPayload.withMedDescription?.trim()
          ? `Khi dùng thuốc: ${draftPayload.withMedDescription.trim()}`
          : '',
        triggersText ? `Kích thích: ${triggersText}` : '',
        exacerbatingText ? `Làm nặng: ${exacerbatingText}` : '',
      ].filter(Boolean);

      return {
        type: 'upsert_acute_findings',
        payload: {
          has_wheals: currentBool,
          has_wheal_photos: totalPhotoCount > 0,
          skin_symptoms: skinSummaryParts.join(' · ') || null,
        },
      };
    }

    return {
      type: 'upsert_chronic_findings',
      payload: {
        currently_has_wheals: currentBool,
        spontaneous_urticaria_predominant:
          draftPayload.pattern === 'spontaneous'
            ? true
            : draftPayload.pattern
            ? false
            : null,
        inducible_urticaria_predominant:
          draftPayload.pattern === 'inducible'
            ? true
            : draftPayload.pattern
            ? false
            : null,
        equivalent_urticaria_pattern:
          draftPayload.pattern === 'equivalent'
            ? true
            : draftPayload.pattern
            ? false
            : null,
        wheal_occurrence_context: triggersText,
        wheal_exacerbating_factors: exacerbatingText,
      },
    };
  };

  const saveMutation = useMutation({
    mutationFn: async (draftPayload: WhealDraftSection) => {
      let targetExamId = activeExamId;
      if (!targetExamId) {
        const created = await createExam({ record_id: medicalRecordId });
        setCreatedExam(created);
        targetExamId = created.exam_id;
      }

      const findingsOp = buildFindingsSyncOp(draftPayload);
      if (findingsOp.type === 'upsert_acute_findings') {
        await upsertAcuteExamFindings({
          exam_id: targetExamId,
          ...findingsOp.payload,
        });
      } else {
        await upsertChronicExamFindings({
          exam_id: targetExamId,
          ...findingsOp.payload,
        });
      }

      const trimmedNoMed = draftPayload.noMedDescription?.trim() ?? '';
      const trimmedWithMed = draftPayload.withMedDescription?.trim() ?? '';
      const hasLesionInput =
        Boolean(draftPayload.selectedCharacteristicId) ||
        Boolean(trimmedNoMed) ||
        Boolean(trimmedWithMed);

      if (hasLesionInput) {
        const existingLesions = lesionDetailsQuery.data ?? [];
        const existingNoMed = existingLesions.find(
          item => item.medication_status === 'Khong dung thuoc',
        );
        const existingWithMed = existingLesions.find(
          item => item.medication_status === 'Co dung thuoc',
        );

        const primaryItem: LesionDetailItemInput = {
          lesion_type: 'wheal',
          wheal_characteristic_id:
            draftPayload.selectedCharacteristicId ?? null,
          medication_status: 'Khong dung thuoc',
          progression: trimmedNoMed || null,
          special_location_details: trimmedNoMed || null,
        };

        const toCreate: LesionDetailItemInput[] = [];
        if (existingNoMed) {
          await updateLesionDetail(
            existingNoMed.lesion_detail_id,
            primaryItem,
            recordType,
          );
        } else {
          toCreate.push(primaryItem);
        }

        if (trimmedWithMed) {
          const withMedItem: LesionDetailItemInput = {
            lesion_type: 'wheal',
            wheal_characteristic_id:
              draftPayload.selectedCharacteristicId ?? null,
            medication_status: 'Co dung thuoc',
            progression: trimmedWithMed,
          };
          if (existingWithMed) {
            await updateLesionDetail(
              existingWithMed.lesion_detail_id,
              withMedItem,
              recordType,
            );
          } else {
            toCreate.push(withMedItem);
          }
        }

        if (toCreate.length > 0) {
          await addLesionDetailsBulk({
            exam_id: targetExamId,
            items: toCreate,
          });
        }
      }

      return targetExamId;
    },
    onSuccess: savedExamId => {
      setActionError(null);
      const afterRemove = clinicalDraftStore.removePendingOp(
        medicalRecordId,
        'wheal:findings',
      );
      const remainingOps = afterRemove?.pendingOps?.length ?? 0;
      persistLocalDraft(undefined, remainingOps > 0 ? 'local_draft' : 'synced');
      setToastMessage('Đã lưu đặc điểm sẩn phù.');
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      });
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examDetail(savedExamId),
      });
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.lesionDetails(savedExamId),
      });
    },
    onError: (error, draftPayload) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const findingsOp = buildFindingsSyncOp(draftPayload);
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'wheal:findings',
          type: findingsOp.type,
          examId: activeExamId ?? null,
          payload: findingsOp.payload as Record<string, unknown>,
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
        testID="doctor-wheal-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải dữ liệu sẩn phù..."
          testID="wheal-loading"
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
        testID="doctor-wheal-screen"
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
          testID="wheal-error"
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
  const isEditBlocked = isLocked || isOtherDoctorAssigned;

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

  const group2Orientation = draftState?.sections?.group2_orientation as
    | { disease_course_manifestation?: DiseaseCourseManifestation | null }
    | undefined;
  const skipAngioedema =
    recordType === 'CAP' ||
    group2Orientation?.disease_course_manifestation === 'Chi san phu';
  const nextRoute: ClinicalStepRouteName = skipAngioedema
    ? 'DoctorHistory'
    : 'DoctorAngioedema';
  const nextLabel = skipAngioedema
    ? 'Tiếp: Bệnh sử & tiền sử'
    : 'Tiếp: Phù mạch';

  const completedSteps = deriveCompletedSteps(draftState);

  const handleSave = () => {
    if (isEditBlocked) {
      return;
    }
    const draftPayload = persistLocalDraft(undefined, 'local_draft');
    if (isOffline) {
      const findingsOp = buildFindingsSyncOp(draftPayload);
      const queued = clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
        opKey: 'wheal:findings',
        type: findingsOp.type,
        examId: activeExamId ?? null,
        payload: findingsOp.payload as Record<string, unknown>,
      });
      setDraftState(queued);
      setToastMessage('Đã lưu nháp cục bộ (ngoại tuyến).');
      return;
    }
    saveMutation.mutate(draftPayload);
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
    navigation.navigate(nextRoute, forwardParams);
  };

  const characteristics = characteristicsQuery.data ?? [];

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-wheal-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="wheal-patient-strip"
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
        testID="wheal-step-nav"
        currentStep="DoctorWheal"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorWheal') {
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
            Đặc điểm sẩn phù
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
            {recordType === 'CAP'
              ? 'Nhánh cấp tính (CAP) · Triệu chứng da cấp'
              : 'Chỉ hiện khi có sẩn phù · Nhánh MAN'}
          </Text>
        </View>
        <StatusBadge
          label={recordType}
          tone={recordType === 'CAP' ? 'warning' : 'teal'}
        />
      </View>

      {toastMessage ? (
        <ToastBanner
          testID="wheal-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="wheal-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="wheal-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật thông tin sẩn phù."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="wheal-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ đang ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", biểu mẫu sẩn phù ở chế độ chỉ đọc.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {!activeExamId ? (
        <WarmCard style={{ marginBottom: theme.spacing.sm }}>
          <AlertBox
            testID="wheal-no-exam-alert"
            tone="warn"
            title="Chưa có phiên khám đang chọn"
            message="Bạn vẫn có thể nhập và giữ bản nháp cục bộ, hoặc khởi tạo phiên khám trước khi đồng bộ lên máy chủ."
            style={{ marginBottom: theme.spacing.sm }}
          />
          <LargeButton
            testID="wheal-create-exam-button"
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

      {/* Card 1: Hoàn cảnh xuất hiện */}
      <WarmCard
        testID="wheal-context-card"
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
          Hoàn cảnh xuất hiện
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
          Kiểu xuất hiện
        </Text>
        <SegmentedControl
          testID="wheal-pattern-control"
          options={PATTERN_OPTIONS}
          value={pattern}
          columns={3}
          disabled={isEditBlocked}
          onChange={nextVal => {
            if (isEditBlocked) {
              return;
            }
            setPattern(nextVal);
            persistLocalDraft({ pattern: nextVal });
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
          Yếu tố kích thích
        </Text>
        <View style={[styles.chipWrap, { gap: theme.spacing.sm }]}>
          {TRIGGER_OPTIONS.map(item => {
            const selected = triggers.includes(item.label);
            return (
              <FilterChip
                key={item.slug}
                testID={`wheal-trigger-chip-${item.slug}`}
                label={item.label}
                selected={selected}
                tone="ink"
                disabled={isEditBlocked}
                onPress={() => {
                  const next = toggleStringItem(
                    formRef.current.triggers,
                    item.label,
                  );
                  setTriggers(next);
                  persistLocalDraft({ triggers: next });
                }}
              />
            );
          })}
        </View>
      </WarmCard>

      {/* Card 2: Đặc điểm tổn thương */}
      <WarmCard
        testID="wheal-lesion-card"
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
          Đặc điểm tổn thương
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
          Hiện tại có sẩn phù?
        </Text>
        <SegmentedControl
          testID="wheal-current-control"
          options={BINARY_OPTIONS}
          value={currentlyHasWheals}
          disabled={isEditBlocked}
          onChange={nextVal => {
            if (isEditBlocked) {
              return;
            }
            setCurrentlyHasWheals(nextVal);
            persistLocalDraft({ currentlyHasWheals: nextVal });
          }}
          style={{ marginBottom: theme.spacing.md }}
        />

        <View style={styles.sourceLabelRow}>
          <Text
            style={[
              styles.fieldLabel,
              styles.noMarginBottom,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.semibold,
                fontWeight: theme.typography.fontWeight.semibold,
              },
            ]}
          >
            Khi không dùng thuốc
          </Text>
          <SourceBadge source="patient" testID="wheal-no-med-source-badge" />
        </View>
        <FormField
          testID="wheal-no-med-input"
          label="Mô tả sẩn phù khi không dùng thuốc"
          placeholder="Mô tả vị trí, kích thước, thời gian tồn tại của sẩn..."
          multiline
          numberOfLines={3}
          value={noMedDescription}
          editable={!isEditBlocked}
          onChangeText={text => {
            setNoMedDescription(text);
            persistLocalDraft({ noMedDescription: text });
          }}
          style={styles.textArea}
          containerStyle={{ marginBottom: theme.spacing.md }}
        />

        <FormField
          testID="wheal-with-med-input"
          label="Khi có dùng thuốc"
          placeholder="Diễn biến sẩn phù khi đang dùng thuốc..."
          multiline
          numberOfLines={3}
          value={withMedDescription}
          editable={!isEditBlocked}
          onChangeText={text => {
            setWithMedDescription(text);
            persistLocalDraft({ withMedDescription: text });
          }}
          style={styles.textArea}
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
          Nhóm đặc điểm tổn thương
        </Text>
        {characteristicsQuery.isError ? (
          <AlertBox
            testID="wheal-catalog-fallback"
            tone="warn"
            message="Không tải được danh mục đặc điểm sẩn phù. Vẫn có thể lưu mô tả và bản nháp cục bộ."
            style={{ marginBottom: theme.spacing.md }}
          />
        ) : (
          <View
            style={[
              styles.chipWrap,
              { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
            ]}
          >
            {characteristics.map(item => {
              const isSelected =
                selectedCharacteristicId === item.wheal_characteristic_id;
              return (
                <FilterChip
                  key={item.wheal_characteristic_id}
                  testID={`wheal-characteristic-chip-${item.wheal_characteristic_id}`}
                  label={formatWhealCharacteristicLabel(
                    item.characteristic_name,
                  )}
                  selected={isSelected}
                  tone="teal"
                  disabled={isEditBlocked}
                  onPress={() => {
                    const nextId =
                      formRef.current.selectedCharacteristicId ===
                      item.wheal_characteristic_id
                        ? null
                        : item.wheal_characteristic_id;
                    setSelectedCharacteristicId(nextId);
                    persistLocalDraft({ selectedCharacteristicId: nextId });
                  }}
                />
              );
            })}
          </View>
        )}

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
          Yếu tố làm nặng
        </Text>
        <View style={[styles.chipWrap, { gap: theme.spacing.sm }]}>
          {EXACERBATING_OPTIONS.map(item => {
            const selected = exacerbatingFactors.includes(item.label);
            return (
              <FilterChip
                key={item.slug}
                testID={`wheal-exacerbating-chip-${item.slug}`}
                label={item.label}
                selected={selected}
                tone="ink"
                disabled={isEditBlocked}
                onPress={() => {
                  const next = toggleStringItem(
                    formRef.current.exacerbatingFactors,
                    item.label,
                  );
                  setExacerbatingFactors(next);
                  persistLocalDraft({ exacerbatingFactors: next });
                }}
              />
            );
          })}
        </View>
      </WarmCard>

      {/* Card 3: Hoạt động bệnh */}
      <WarmCard
        testID="wheal-activity-card"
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
          Hoạt động bệnh
        </Text>
        <View style={[styles.statGrid, { gap: theme.spacing.sm }]}>
          <MetricTile
            testID="wheal-metric-uas7"
            variant="subtle"
            label="UAS7"
            value={activityStats.uas7 ?? '—'}
            style={styles.statTile}
          />
          <MetricTile
            testID="wheal-metric-iss7"
            variant="subtle"
            label="ISS7"
            value={activityStats.iss7 ?? '—'}
            style={styles.statTile}
          />
          <MetricTile
            testID="wheal-metric-hss7"
            variant="subtle"
            label="HSS7"
            value={activityStats.hss7 ?? '—'}
            style={styles.statTile}
          />
          <MetricTile
            testID="wheal-metric-photos"
            variant="subtle"
            label="Ảnh"
            value={totalPhotoCount}
            style={styles.statTile}
          />
        </View>
      </WarmCard>

      <View style={[styles.actionsWrap, { gap: theme.spacing.sm }]}>
        <LargeButton
          testID="wheal-save-button"
          label="Lưu đặc điểm sẩn phù"
          variant="surface"
          loading={saveMutation.isPending}
          disabled={isEditBlocked || saveMutation.isPending}
          onPress={handleSave}
        />
        <LargeButton
          testID="wheal-next-button"
          label={nextLabel}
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
  noMarginBottom: {
    marginBottom: 0,
  },
  sourceLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  textArea: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statTile: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  actionsWrap: {
    marginBottom: 16,
  },
});
