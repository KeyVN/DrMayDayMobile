import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ClinicalDraftRecord,
  ClinicalRecordType,
  ExamRecord,
  MedicalRecordFamilyHistoryValue,
  PriorMedicationEntry,
  UpsertAllergyContextPayload,
  UpsertInfectionStatusPayload,
  UpsertPreviousEpisodesPayload,
  UpsertSelfHistoryPayload,
} from '../../../contracts/doctorClinicalV3.contract';
import type {
  MedicalRecordDetail,
  MedicalRecordStatus,
} from '../../../contracts/medicalRecord.contract';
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
  AppIcon,
  ErrorBanner,
  FilterChip,
  FormField,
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
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../api/clinicalCatalogRepository';
import {
  getDoctorClinicalErrorMessage,
  getExamsByRecord,
  updateMedicalRecordAdministrative,
  upsertAllergyContext,
  upsertInfectionStatus,
  upsertPreviousEpisodes,
  upsertSelfHistory,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import {
  DoctorDrugHistorySheet,
  type DoctorDrugHistorySheetPayload,
} from '../components/DoctorDrugHistorySheet';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorHistoryScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorHistory'
>;

type SimilarChoice = 'yes' | 'no' | 'unknown' | '';
type CourseChoice = 'Tung dot' | 'Lien tuc' | '';
type BinaryChoice = 'yes' | 'no' | '';
type HospChoice = 'Co' | 'Khong' | '';

const RECORD_STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

const SIMILAR_OPTIONS: ReadonlyArray<
  SegmentedOption<'yes' | 'no' | 'unknown'>
> = [
  { value: 'yes', label: 'Có', testID: 'history-similar-yes' },
  { value: 'no', label: 'Không', testID: 'history-similar-no' },
  { value: 'unknown', label: 'Không rõ', testID: 'history-similar-unknown' },
];

const COURSE_OPTIONS: ReadonlyArray<SegmentedOption<'Tung dot' | 'Lien tuc'>> =
  [
    { value: 'Tung dot', label: 'Từng đợt', testID: 'history-course-episodic' },
    {
      value: 'Lien tuc',
      label: 'Liên tục',
      testID: 'history-course-continuous',
    },
  ];

const HOSP_OPTIONS: ReadonlyArray<SegmentedOption<'Co' | 'Khong'>> = [
  { value: 'Co', label: 'Có', testID: 'history-hosp-yes' },
  { value: 'Khong', label: 'Không', testID: 'history-hosp-no' },
];

const TREATED_OPTIONS: ReadonlyArray<SegmentedOption<'yes' | 'no'>> = [
  { value: 'yes', label: 'Có', testID: 'history-treated-yes' },
  { value: 'no', label: 'Không', testID: 'history-treated-no' },
];

const FAMILY_OPTIONS: ReadonlyArray<
  SegmentedOption<MedicalRecordFamilyHistoryValue>
> = [
  { value: 'Co', label: 'Có', testID: 'history-family-yes' },
  { value: 'Khong', label: 'Không', testID: 'history-family-no' },
  { value: 'Khong ro', label: 'Không rõ', testID: 'history-family-unknown' },
];

const MED_REACTION_OPTIONS: ReadonlyArray<SegmentedOption<'yes' | 'no'>> = [
  { value: 'yes', label: 'Có', testID: 'history-prev-med-reaction-yes' },
  { value: 'no', label: 'Không', testID: 'history-prev-med-reaction-no' },
];

const FOOD_REACTION_OPTIONS: ReadonlyArray<SegmentedOption<'yes' | 'no'>> = [
  { value: 'yes', label: 'Có', testID: 'history-prev-food-reaction-yes' },
  { value: 'no', label: 'Không', testID: 'history-prev-food-reaction-no' },
];

interface HistoryDraftSnapshot {
  previousEpisodes?: UpsertPreviousEpisodesPayload;
  treatedBeforeFirstVisit?: boolean | null;
  familyHistory?: MedicalRecordFamilyHistoryValue | '';
  familyHistoryDetails?: string;
  infectionStatus?: UpsertInfectionStatusPayload;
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

function parseOptionalIntInRange(
  raw: string,
  min: number,
  max: number,
  label: string,
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < min || num > max) {
    return {
      value: null,
      error: `${label} phải là số nguyên từ ${min} đến ${max}.`,
    };
  }
  return { value: num, error: null };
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

/**
 * Doctor History & Past Medical History screen (`#history` in V3 mockup).
 * Implements Groups 3.1 (previous episodes), 3.2 (prior treatment + drug sheet),
 * 3.3 (self history, allergy context, infection status), and 3.4 (family history),
 * syncing draft keys `'history'`, `'selfHistory'`, and `'allergyContext'`.
 */
export function DoctorHistoryScreen({
  route,
  navigation,
}: DoctorHistoryScreenProps): React.JSX.Element {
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
  const [priorMedications, setPriorMedications] = useState<
    PriorMedicationEntry[]
  >(() => clinicalDraftStore.getPriorMedications(medicalRecordId));

  // 3.1 Previous episodes
  const [similarChoice, setSimilarChoice] = useState<SimilarChoice>('');
  const [ageAtOnset, setAgeAtOnset] = useState('');
  const [previousEpisodeCount, setPreviousEpisodeCount] = useState('');
  const [episodeCourse, setEpisodeCourse] = useState<CourseChoice>('');
  const [prevHosp, setPrevHosp] = useState<HospChoice>('');
  const [hospCount, setHospCount] = useState('');
  const [prevEpisodeDetails, setPrevEpisodeDetails] = useState('');
  const [ageError, setAgeError] = useState<string | null>(null);
  const [episodeCountError, setEpisodeCountError] = useState<string | null>(
    null,
  );
  const [hospCountError, setHospCountError] = useState<string | null>(null);

  // 3.2 Prior treatment & sheet
  const [treatedBefore, setTreatedBefore] = useState<BinaryChoice>('');
  const [drugSheetVisible, setDrugSheetVisible] = useState(false);
  const [editingDrug, setEditingDrug] = useState<PriorMedicationEntry | null>(
    null,
  );

  // 3.3 Self history
  const [atopicSelected, setAtopicSelected] = useState(false);
  const [atopicDermatitis, setAtopicDermatitis] = useState(false);
  const [asthma, setAsthma] = useState(false);
  const [allergicRhinitis, setAllergicRhinitis] = useState(false);
  const [atopicDetails, setAtopicDetails] = useState('');

  const [thyroidHistory, setThyroidHistory] = useState(false);
  const [thyroidDetails, setThyroidDetails] = useState('');
  const [autoimmuneHistory, setAutoimmuneHistory] = useState(false);
  const [autoimmuneDetails, setAutoimmuneDetails] = useState('');

  const [allergySelected, setAllergySelected] = useState(false);
  const [drugAllergy, setDrugAllergy] = useState(false);
  const [drugAllergyDetails, setDrugAllergyDetails] = useState('');
  const [foodAllergy, setFoodAllergy] = useState(false);
  const [foodAllergyDetails, setFoodAllergyDetails] = useState('');
  const [otherAllergy, setOtherAllergy] = useState(false);
  const [otherAllergyDetails, setOtherAllergyDetails] = useState('');

  const [anaphylaxisHistory, setAnaphylaxisHistory] = useState(false);
  const [anaphylaxisDetails, setAnaphylaxisDetails] = useState('');
  const [chronicInfectionHistory, setChronicInfectionHistory] = useState(false);
  const [chronicInfectionDetails, setChronicInfectionDetails] = useState('');

  // 3.3 Allergy context & infection status accordion
  const [contextExpanded, setContextExpanded] = useState<boolean | null>(null);
  const [suspectedMedication, setSuspectedMedication] = useState('');
  const [prevMedReaction, setPrevMedReaction] = useState<BinaryChoice>('');
  const [medHistoryDetails, setMedHistoryDetails] = useState('');
  const [suspectedFood, setSuspectedFood] = useState('');
  const [prevFoodReaction, setPrevFoodReaction] = useState<BinaryChoice>('');
  const [foodContextDetails, setFoodContextDetails] = useState('');
  const [otherSuspectedTrigger, setOtherSuspectedTrigger] = useState('');

  const [cough, setCough] = useState(false);
  const [soreThroat, setSoreThroat] = useState(false);
  const [sneezing, setSneezing] = useState(false);
  const [runnyNose, setRunnyNose] = useState(false);
  const [painfulUrination, setPainfulUrination] = useState(false);
  const [acne, setAcne] = useState(false);
  const [skinAbscess, setSkinAbscess] = useState(false);
  const [otherInfectionDetails, setOtherInfectionDetails] = useState('');

  // 3.4 Family history
  const [familyHistory, setFamilyHistory] = useState<
    MedicalRecordFamilyHistoryValue | ''
  >('');
  const [familyHistoryDetails, setFamilyHistoryDetails] = useState('');

  const [hydratedId, setHydratedId] = useState<string | null>(null);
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
        if (isNotFoundApiError(err)) {
          return null;
        }
        throw err;
      }
    },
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

  const detail = detailQuery.data;
  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';
  const activeExamId = activeExam?.exam_id ?? routeExamId;
  const recordType = inferRecordType(exams, detail);

  const isContextExpanded =
    contextExpanded !== null ? contextExpanded : recordType === 'CAP';

  useEffect(() => {
    if (hydratedId === medicalRecordId) {
      return;
    }
    const existing = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(existing);
    setPriorMedications(
      clinicalDraftStore.getPriorMedications(medicalRecordId),
    );

    const historySnap = existing?.sections?.history as
      | HistoryDraftSnapshot
      | undefined;
    const selfSnap = existing?.sections?.selfHistory as
      | Partial<UpsertSelfHistoryPayload>
      | undefined;
    const allergySnap = existing?.sections?.allergyContext as
      | Partial<UpsertAllergyContextPayload>
      | undefined;

    if (historySnap?.previousEpisodes) {
      const ep = historySnap.previousEpisodes;
      if (ep.had_similar_previous_episodes === true) {
        setSimilarChoice('yes');
      } else if (ep.had_similar_previous_episodes === false) {
        setSimilarChoice('no');
      } else if (ep.had_similar_previous_episodes === null) {
        setSimilarChoice('unknown');
      }
      if (ep.age_at_onset != null) {
        setAgeAtOnset(String(ep.age_at_onset));
      }
      if (ep.previous_episode_count != null) {
        setPreviousEpisodeCount(String(ep.previous_episode_count));
      }
      if (
        ep.episode_course === 'Tung dot' ||
        ep.episode_course === 'Lien tuc'
      ) {
        setEpisodeCourse(ep.episode_course);
      }
      if (
        ep.previous_hospitalization === 'Co' ||
        ep.previous_hospitalization === 'Khong'
      ) {
        setPrevHosp(ep.previous_hospitalization);
      }
      if (ep.hospitalization_count != null) {
        setHospCount(String(ep.hospitalization_count));
      }
      if (ep.previous_episode_course) {
        setPrevEpisodeDetails(ep.previous_episode_course);
      }
    }

    if (historySnap?.treatedBeforeFirstVisit !== undefined) {
      if (historySnap.treatedBeforeFirstVisit === true) {
        setTreatedBefore('yes');
      } else if (historySnap.treatedBeforeFirstVisit === false) {
        setTreatedBefore('no');
      }
    }

    if (historySnap?.familyHistory) {
      setFamilyHistory(historySnap.familyHistory);
    }
    if (historySnap?.familyHistoryDetails) {
      setFamilyHistoryDetails(historySnap.familyHistoryDetails);
    }

    if (historySnap?.infectionStatus) {
      const inf = historySnap.infectionStatus;
      setCough(Boolean(inf.cough));
      setSoreThroat(Boolean(inf.sore_throat));
      setSneezing(Boolean(inf.sneezing));
      setRunnyNose(Boolean(inf.runny_nose));
      setPainfulUrination(Boolean(inf.painful_urination));
      setAcne(Boolean(inf.acne));
      setSkinAbscess(Boolean(inf.skin_abscess));
      setOtherInfectionDetails(inf.other_infection_details ?? '');
    }

    if (selfSnap) {
      const hasAtopic = Boolean(
        selfSnap.atopic_dermatitis ||
          selfSnap.asthma ||
          selfSnap.allergic_rhinitis ||
          selfSnap.other_atopic_condition,
      );
      setAtopicSelected(hasAtopic);
      setAtopicDermatitis(Boolean(selfSnap.atopic_dermatitis));
      setAsthma(Boolean(selfSnap.asthma));
      setAllergicRhinitis(Boolean(selfSnap.allergic_rhinitis));
      setAtopicDetails(
        selfSnap.other_atopic_condition_details ??
          selfSnap.atopic_history ??
          '',
      );
      setThyroidHistory(Boolean(selfSnap.thyroid_disease_history));
      setThyroidDetails(selfSnap.thyroid_disease_details ?? '');
      setAutoimmuneHistory(Boolean(selfSnap.autoimmune_disease_history));
      setAutoimmuneDetails(selfSnap.autoimmune_disease_details ?? '');

      const hasAllergy = Boolean(
        selfSnap.drug_allergy ||
          selfSnap.food_allergy ||
          selfSnap.other_allergen_allergy,
      );
      setAllergySelected(hasAllergy);
      setDrugAllergy(Boolean(selfSnap.drug_allergy));
      setDrugAllergyDetails(selfSnap.drug_allergy_details ?? '');
      setFoodAllergy(Boolean(selfSnap.food_allergy));
      setFoodAllergyDetails(selfSnap.food_allergy_details ?? '');
      setOtherAllergy(Boolean(selfSnap.other_allergen_allergy));
      setOtherAllergyDetails(selfSnap.other_allergen_allergy_details ?? '');

      setAnaphylaxisHistory(Boolean(selfSnap.anaphylaxis_history));
      setAnaphylaxisDetails(selfSnap.anaphylaxis_history_details ?? '');
      setChronicInfectionHistory(Boolean(selfSnap.chronic_infection_history));
      setChronicInfectionDetails(
        selfSnap.chronic_infection_history_details ?? '',
      );
    }

    if (allergySnap) {
      setSuspectedMedication(allergySnap.suspected_medication ?? '');
      if (allergySnap.previous_medication_reaction === true) {
        setPrevMedReaction('yes');
      } else if (allergySnap.previous_medication_reaction === false) {
        setPrevMedReaction('no');
      }
      setMedHistoryDetails(allergySnap.medication_history_details ?? '');
      setSuspectedFood(allergySnap.suspected_food ?? '');
      if (allergySnap.previous_food_reaction === true) {
        setPrevFoodReaction('yes');
      } else if (allergySnap.previous_food_reaction === false) {
        setPrevFoodReaction('no');
      }
      setFoodContextDetails(allergySnap.food_history_details ?? '');
      setOtherSuspectedTrigger(allergySnap.other_suspected_trigger ?? '');
    }

    setHydratedId(medicalRecordId);
  }, [medicalRecordId, hydratedId]);

  const buildPreviousEpisodesPayload = (): {
    payload: UpsertPreviousEpisodesPayload | null;
    valid: boolean;
  } => {
    const ageParsed = parseOptionalIntInRange(
      ageAtOnset,
      0,
      120,
      'Tuổi khởi phát',
    );
    const countParsed = parseOptionalIntInRange(
      previousEpisodeCount,
      0,
      999,
      'Số đợt trước',
    );
    const hospParsed = parseOptionalIntInRange(
      hospCount,
      0,
      999,
      'Số lần nhập viện',
    );

    setAgeError(ageParsed.error);
    setEpisodeCountError(countParsed.error);
    setHospCountError(hospParsed.error);

    if (ageParsed.error || countParsed.error || hospParsed.error) {
      return { payload: null, valid: false };
    }

    return {
      valid: true,
      payload: {
        record_id: medicalRecordId,
        had_similar_previous_episodes:
          similarChoice === 'yes'
            ? true
            : similarChoice === 'no'
            ? false
            : null,
        age_at_onset: similarChoice === 'no' ? null : ageParsed.value,
        previous_episode_count:
          similarChoice === 'no' ? null : countParsed.value,
        episode_course: similarChoice === 'no' ? null : episodeCourse || null,
        previous_hospitalization:
          similarChoice === 'no' ? null : prevHosp || null,
        hospitalization_count:
          similarChoice === 'no' || prevHosp !== 'Co' ? null : hospParsed.value,
        previous_episode_course:
          similarChoice === 'no' ? null : prevEpisodeDetails.trim() || null,
      },
    };
  };

  const buildSelfHistoryPayload = (): UpsertSelfHistoryPayload => ({
    record_id: medicalRecordId,
    atopic_history: atopicSelected ? atopicDetails.trim() || null : null,
    atopic_dermatitis: atopicSelected ? atopicDermatitis : false,
    asthma: atopicSelected ? asthma : false,
    allergic_rhinitis: atopicSelected ? allergicRhinitis : false,
    other_atopic_condition:
      atopicSelected && atopicDetails.trim().length > 0 ? true : false,
    other_atopic_condition_details: atopicSelected
      ? atopicDetails.trim() || null
      : null,
    thyroid_disease_history: thyroidHistory,
    thyroid_disease_details: thyroidHistory
      ? thyroidDetails.trim() || null
      : null,
    autoimmune_disease_history: autoimmuneHistory,
    autoimmune_disease_details: autoimmuneHistory
      ? autoimmuneDetails.trim() || null
      : null,
    allergy_history: allergySelected
      ? drugAllergyDetails.trim() ||
        foodAllergyDetails.trim() ||
        otherAllergyDetails.trim() ||
        null
      : null,
    drug_allergy: allergySelected ? drugAllergy : false,
    drug_allergy_details:
      allergySelected && drugAllergy ? drugAllergyDetails.trim() || null : null,
    food_allergy: allergySelected ? foodAllergy : false,
    food_allergy_details:
      allergySelected && foodAllergy ? foodAllergyDetails.trim() || null : null,
    other_allergen_allergy: allergySelected ? otherAllergy : false,
    other_allergen_allergy_details:
      allergySelected && otherAllergy
        ? otherAllergyDetails.trim() || null
        : null,
    anaphylaxis_history: anaphylaxisHistory,
    anaphylaxis_history_details: anaphylaxisHistory
      ? anaphylaxisDetails.trim() || null
      : null,
    chronic_infection_history: chronicInfectionHistory,
    chronic_infection_history_details: chronicInfectionHistory
      ? chronicInfectionDetails.trim() || null
      : null,
  });

  const buildAllergyContextPayload = (): UpsertAllergyContextPayload => ({
    record_id: medicalRecordId,
    suspected_medication: suspectedMedication.trim() || null,
    previous_medication_reaction:
      prevMedReaction === 'yes'
        ? true
        : prevMedReaction === 'no'
        ? false
        : null,
    medication_history_details: medHistoryDetails.trim() || null,
    suspected_food: suspectedFood.trim() || null,
    previous_food_reaction:
      prevFoodReaction === 'yes'
        ? true
        : prevFoodReaction === 'no'
        ? false
        : null,
    food_history_details: foodContextDetails.trim() || null,
    other_suspected_trigger: otherSuspectedTrigger.trim() || null,
  });

  const buildInfectionStatusPayload = (): UpsertInfectionStatusPayload => ({
    record_id: medicalRecordId,
    cough,
    sore_throat: soreThroat,
    sneezing,
    runny_nose: runnyNose,
    painful_urination: painfulUrination,
    acne,
    skin_abscess: skinAbscess,
    other_infection_details: otherInfectionDetails.trim() || null,
  });

  const hasAnyAllergyContextData = (p: UpsertAllergyContextPayload): boolean =>
    Boolean(
      p.suspected_medication ||
        p.previous_medication_reaction !== null ||
        p.medication_history_details ||
        p.suspected_food ||
        p.previous_food_reaction !== null ||
        p.food_history_details ||
        p.other_suspected_trigger,
    );

  const hasAnyInfectionData = (p: UpsertInfectionStatusPayload): boolean =>
    Boolean(
      p.cough ||
        p.sore_throat ||
        p.sneezing ||
        p.runny_nose ||
        p.painful_urination ||
        p.acne ||
        p.skin_abscess ||
        p.other_infection_details,
    );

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

  const enqueueSelfAndContextOps = (
    input: {
      selfHistory: UpsertSelfHistoryPayload;
      allergyContext: UpsertAllergyContextPayload;
      infectionStatus: UpsertInfectionStatusPayload;
    },
    options?: {
      syncState?: 'local_draft' | 'sync_error';
      errorMessage?: string | null;
    },
  ) => {
    const selfPayload: Record<string, unknown> = { ...input.selfHistory };
    delete selfPayload.record_id;
    clinicalDraftStore.enqueuePendingOp(
      medicalRecordId,
      {
        opKey: 'history:self',
        type: 'upsert_self_history',
        examId: activeExamId ?? null,
        payload: selfPayload,
      },
      options,
    );
    if (hasAnyAllergyContextData(input.allergyContext)) {
      const allergyPayload: Record<string, unknown> = {
        ...input.allergyContext,
      };
      delete allergyPayload.record_id;
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'history:allergy',
          type: 'upsert_allergy_context',
          examId: activeExamId ?? null,
          payload: allergyPayload,
        },
        options,
      );
    }
    if (recordType === 'CAP' && hasAnyInfectionData(input.infectionStatus)) {
      const infectionPayload: Record<string, unknown> = {
        ...input.infectionStatus,
      };
      delete infectionPayload.record_id;
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'history:infection',
          type: 'upsert_infection_status',
          examId: activeExamId ?? null,
          payload: infectionPayload,
        },
        options,
      );
    }
    setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
  };

  const persistHistoryDraftBundle = (
    overrides?: Partial<HistoryDraftSnapshot>,
  ) => {
    const existingHistory = (clinicalDraftStore.getDraft(medicalRecordId)
      ?.sections?.history ?? {}) as HistoryDraftSnapshot;
    const nextHistory: HistoryDraftSnapshot = {
      ...existingHistory,
      treatedBeforeFirstVisit:
        treatedBefore === 'yes' ? true : treatedBefore === 'no' ? false : null,
      familyHistory,
      familyHistoryDetails: familyHistoryDetails.trim(),
      infectionStatus: buildInfectionStatusPayload(),
      ...overrides,
    };

    clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'history',
      nextHistory,
      { syncState: 'local_draft' },
    );
    clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'selfHistory',
      buildSelfHistoryPayload(),
      { syncState: 'local_draft' },
    );
    const updatedDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'allergyContext',
      buildAllergyContextPayload(),
      { syncState: 'local_draft' },
    );
    setDraftState(updatedDraft);
  };

  const episodesMutation = useMutation({
    mutationFn: (payload: UpsertPreviousEpisodesPayload) =>
      upsertPreviousEpisodes(payload),
    onSuccess: () => {
      setActionError(null);
      markOpsSynced(['history:previous_episodes']);
      setToastMessage('Đã lưu thông tin các đợt bệnh trước.');
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const opPayload: Record<string, unknown> = { ...variables };
      delete opPayload.record_id;
      setDraftState(
        clinicalDraftStore.enqueuePendingOp(
          medicalRecordId,
          {
            opKey: 'history:previous_episodes',
            type: 'upsert_previous_episodes',
            examId: activeExamId ?? null,
            payload: opPayload,
          },
          { syncState: 'sync_error', errorMessage: msg },
        ),
      );
    },
  });

  const adminMutation = useMutation({
    mutationFn: (patch: {
      treated_before_first_visit?: boolean | null;
      family_history?: MedicalRecordFamilyHistoryValue | null;
      family_history_details?: string | null;
    }) => updateMedicalRecordAdministrative(medicalRecordId, patch),
    onSuccess: (_data, variables) => {
      setActionError(null);
      const isTreatedBefore = Object.prototype.hasOwnProperty.call(
        variables,
        'treated_before_first_visit',
      );
      markOpsSynced([
        isTreatedBefore ? 'history:treated_before' : 'history:family',
      ]);
      setToastMessage('Đã cập nhật thông tin tiền sử.');
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      const isTreatedBefore = Object.prototype.hasOwnProperty.call(
        variables,
        'treated_before_first_visit',
      );
      setDraftState(
        clinicalDraftStore.enqueuePendingOp(
          medicalRecordId,
          {
            opKey: isTreatedBefore
              ? 'history:treated_before'
              : 'history:family',
            type: 'update_record_admin',
            examId: activeExamId ?? null,
            payload: variables as Record<string, unknown>,
          },
          { syncState: 'sync_error', errorMessage: msg },
        ),
      );
    },
  });

  const selfHistoryMutation = useMutation({
    mutationFn: async (input: {
      selfHistory: UpsertSelfHistoryPayload;
      allergyContext: UpsertAllergyContextPayload;
      infectionStatus: UpsertInfectionStatusPayload;
    }) => {
      await upsertSelfHistory(input.selfHistory);
      if (hasAnyAllergyContextData(input.allergyContext)) {
        await upsertAllergyContext(input.allergyContext);
      }
      if (recordType === 'CAP' && hasAnyInfectionData(input.infectionStatus)) {
        await upsertInfectionStatus(input.infectionStatus, { recordType });
      }
    },
    onSuccess: () => {
      setActionError(null);
      markOpsSynced(['history:self', 'history:allergy', 'history:infection']);
      setToastMessage('Đã lưu tiền sử bản thân & bối cảnh dị ứng.');
    },
    onError: (error, variables) => {
      const msg = getDoctorClinicalErrorMessage(error);
      setActionError(msg);
      enqueueSelfAndContextOps(variables, {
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
        testID="doctor-history-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải bệnh sử & tiền sử..."
          testID="history-loading"
        />
      </ScreenContainer>
    );
  }

  if (detailQuery.isError || examsQuery.isError) {
    const err = detailQuery.error ?? examsQuery.error;
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-history-screen"
        isOffline={isOffline}
      >
        <StateView
          status="error"
          errorMessage={getDoctorClinicalErrorMessage(err)}
          onRetry={() => {
            detailQuery.refetch();
            examsQuery.refetch();
          }}
          testID="history-error"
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

  const handleSaveEpisodes = () => {
    if (isEditBlocked) {
      return;
    }
    const { payload, valid } = buildPreviousEpisodesPayload();
    if (!valid || !payload) {
      return;
    }
    persistHistoryDraftBundle({ previousEpisodes: payload });
    if (isOffline) {
      const opPayload: Record<string, unknown> = { ...payload };
      delete opPayload.record_id;
      setDraftState(
        clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
          opKey: 'history:previous_episodes',
          type: 'upsert_previous_episodes',
          examId: activeExamId ?? null,
          payload: opPayload,
        }),
      );
      setToastMessage('Đã lưu nháp cục bộ các đợt bệnh trước.');
      return;
    }
    episodesMutation.mutate(payload);
  };

  const handleSelectTreatedBefore = (choice: 'yes' | 'no') => {
    if (isEditBlocked) {
      return;
    }
    setTreatedBefore(choice);
    const treatedBool = choice === 'yes';
    persistHistoryDraftBundle({ treatedBeforeFirstVisit: treatedBool });
    if (isOffline) {
      setDraftState(
        clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
          opKey: 'history:treated_before',
          type: 'update_record_admin',
          examId: activeExamId ?? null,
          payload: { treated_before_first_visit: treatedBool },
        }),
      );
      setToastMessage('Đã lưu nháp cục bộ điều trị trước đó.');
      return;
    }
    adminMutation.mutate({ treated_before_first_visit: treatedBool });
  };

  const handleSaveDrugFromSheet = (payload: DoctorDrugHistorySheetPayload) => {
    if (isEditBlocked) {
      return;
    }
    try {
      if (payload.id) {
        clinicalDraftStore.updatePriorMedication(medicalRecordId, payload.id, {
          medication_name: payload.medication_name,
          dosage_duration: payload.dosage_duration,
          response_note: payload.response_note,
        });
        setToastMessage('Đã cập nhật thuốc tiền sử.');
      } else {
        clinicalDraftStore.addPriorMedication(medicalRecordId, {
          medication_name: payload.medication_name,
          dosage_duration: payload.dosage_duration,
          response_note: payload.response_note,
        });
        setToastMessage('Đã thêm thuốc đã dùng trước khám.');
      }
      setPriorMedications(
        clinicalDraftStore.getPriorMedications(medicalRecordId),
      );
      persistHistoryDraftBundle();
      setDrugSheetVisible(false);
      setEditingDrug(null);
      setActionError(null);
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
      });
    } catch (err) {
      setActionError(getDoctorClinicalErrorMessage(err));
    }
  };

  const handleDeleteDrugFromSheet = (medicationId: string) => {
    if (isEditBlocked) {
      return;
    }
    clinicalDraftStore.removePriorMedication(medicalRecordId, medicationId);
    setPriorMedications(
      clinicalDraftStore.getPriorMedications(medicalRecordId),
    );
    persistHistoryDraftBundle();
    setDrugSheetVisible(false);
    setEditingDrug(null);
    setToastMessage('Đã xóa thuốc tiền sử.');
  };

  const handleToggleAllergyChip = () => {
    if (isEditBlocked) {
      return;
    }
    const next = !allergySelected;
    setAllergySelected(next);
    if (next && !drugAllergy && !foodAllergy && !otherAllergy) {
      setDrugAllergy(true);
    }
  };

  const handleSaveSelfAndContext = () => {
    if (isEditBlocked) {
      return;
    }
    persistHistoryDraftBundle();
    const bundle = {
      selfHistory: buildSelfHistoryPayload(),
      allergyContext: buildAllergyContextPayload(),
      infectionStatus: buildInfectionStatusPayload(),
    };
    if (isOffline) {
      enqueueSelfAndContextOps(bundle, { syncState: 'local_draft' });
      setToastMessage('Đã lưu nháp cục bộ tiền sử bản thân.');
      return;
    }
    selfHistoryMutation.mutate(bundle);
  };

  const handleSaveFamilyHistory = () => {
    if (isEditBlocked) {
      return;
    }
    persistHistoryDraftBundle();
    const familyPayload = {
      family_history: familyHistory || null,
      family_history_details: familyHistoryDetails.trim() || null,
    };
    if (isOffline) {
      setDraftState(
        clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
          opKey: 'history:family',
          type: 'update_record_admin',
          examId: activeExamId ?? null,
          payload: familyPayload,
        }),
      );
      setToastMessage('Đã lưu nháp cục bộ tiền sử gia đình.');
      return;
    }
    adminMutation.mutate(familyPayload);
  };

  const handleNextToPhysicalExam = async () => {
    if (isEditBlocked) {
      navigation.navigate('DoctorPhysicalExam', forwardParams);
      return;
    }
    const { payload: episodesPayload, valid } = buildPreviousEpisodesPayload();
    if (!valid || !episodesPayload) {
      return;
    }
    persistHistoryDraftBundle({ previousEpisodes: episodesPayload });

    const selfPayload = buildSelfHistoryPayload();
    const allergyPayload = buildAllergyContextPayload();
    const infectionPayload = buildInfectionStatusPayload();
    const treatedValue =
      treatedBefore === 'yes'
        ? true
        : treatedBefore === 'no'
        ? false
        : undefined;
    const familyPatch = {
      family_history: familyHistory || undefined,
      family_history_details: familyHistoryDetails.trim() || null,
    };

    const enqueueAllHistoryOps = (options?: {
      syncState?: 'local_draft' | 'sync_error';
      errorMessage?: string | null;
    }) => {
      const epOp: Record<string, unknown> = { ...episodesPayload };
      delete epOp.record_id;
      clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'history:previous_episodes',
          type: 'upsert_previous_episodes',
          examId: activeExamId ?? null,
          payload: epOp,
        },
        options,
      );
      enqueueSelfAndContextOps(
        {
          selfHistory: selfPayload,
          allergyContext: allergyPayload,
          infectionStatus: infectionPayload,
        },
        options,
      );
      if (treatedValue !== undefined) {
        clinicalDraftStore.enqueuePendingOp(
          medicalRecordId,
          {
            opKey: 'history:treated_before',
            type: 'update_record_admin',
            examId: activeExamId ?? null,
            payload: { treated_before_first_visit: treatedValue },
          },
          options,
        );
      }
      if (familyPatch.family_history || familyPatch.family_history_details) {
        clinicalDraftStore.enqueuePendingOp(
          medicalRecordId,
          {
            opKey: 'history:family',
            type: 'update_record_admin',
            examId: activeExamId ?? null,
            payload: familyPatch as Record<string, unknown>,
          },
          options,
        );
      }
      setDraftState(clinicalDraftStore.getDraft(medicalRecordId));
    };

    if (isOffline) {
      enqueueAllHistoryOps({ syncState: 'local_draft' });
    } else {
      try {
        await upsertPreviousEpisodes(episodesPayload);
        await upsertSelfHistory(selfPayload);
        if (hasAnyAllergyContextData(allergyPayload)) {
          await upsertAllergyContext(allergyPayload);
        }
        if (recordType === 'CAP' && hasAnyInfectionData(infectionPayload)) {
          await upsertInfectionStatus(infectionPayload, { recordType });
        }
        await updateMedicalRecordAdministrative(medicalRecordId, {
          treated_before_first_visit: treatedValue,
          ...familyPatch,
        });
        markOpsSynced([
          'history:previous_episodes',
          'history:treated_before',
          'history:self',
          'history:allergy',
          'history:infection',
          'history:family',
        ]);
      } catch (err) {
        const msg = getDoctorClinicalErrorMessage(err);
        setActionError(msg);
        enqueueAllHistoryOps({ syncState: 'sync_error', errorMessage: msg });
        return;
      }
    }

    navigation.navigate('DoctorPhysicalExam', forwardParams);
  };

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-history-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="history-patient-strip"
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
        testID="history-step-nav"
        currentStep="DoctorHistory"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorHistory') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="history-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="history-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isPending ? (
        <AlertBox
          testID="history-guard-pending"
          tone="warn"
          title="Hồ sơ đang chờ tiếp nhận"
          message="Vui lòng tiếp nhận ca khám tại Tổng quan bệnh án trước khi chỉnh sửa."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="history-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật bệnh án này."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="history-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ đã ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", toàn bộ thao tác chỉnh sửa đã bị khóa.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* 3.1. Các đợt bệnh trước */}
      <WarmCard
        testID="history-section-3-1"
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
          3.1. Các đợt bệnh trước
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
          Từng có đợt tương tự?
        </Text>
        <SegmentedControl
          testID="history-similar-control"
          options={SIMILAR_OPTIONS}
          value={similarChoice}
          columns={3}
          disabled={isEditBlocked}
          onChange={val => setSimilarChoice(val)}
          style={{ marginBottom: theme.spacing.smd }}
        />

        {similarChoice !== 'no' ? (
          <>
            <View style={[styles.row, { gap: theme.spacing.sm }]}>
              <FormField
                testID="history-age-onset-input"
                label="Tuổi khởi phát"
                keyboardType="numeric"
                value={ageAtOnset}
                onChangeText={text => {
                  setAgeAtOnset(text);
                  if (ageError) {
                    setAgeError(null);
                  }
                }}
                errorMessage={ageError}
                editable={!isEditBlocked}
                containerStyle={styles.flexCol}
              />
              <FormField
                testID="history-episode-count-input"
                label="Số đợt trước"
                keyboardType="numeric"
                value={previousEpisodeCount}
                onChangeText={text => {
                  setPreviousEpisodeCount(text);
                  if (episodeCountError) {
                    setEpisodeCountError(null);
                  }
                }}
                errorMessage={episodeCountError}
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
                  marginTop: theme.spacing.smd,
                },
              ]}
            >
              Kiểu diễn biến
            </Text>
            <SegmentedControl
              testID="history-course-control"
              options={COURSE_OPTIONS}
              value={episodeCourse}
              disabled={isEditBlocked}
              onChange={val => setEpisodeCourse(val)}
              style={{ marginBottom: theme.spacing.smd }}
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
              Đã từng nhập viện?
            </Text>
            <SegmentedControl
              testID="history-hosp-control"
              options={HOSP_OPTIONS}
              value={prevHosp}
              disabled={isEditBlocked}
              onChange={val => setPrevHosp(val)}
              style={{ marginBottom: theme.spacing.smd }}
            />

            {prevHosp === 'Co' ? (
              <FormField
                testID="history-hosp-count-input"
                label="Số lần nhập viện"
                keyboardType="numeric"
                value={hospCount}
                onChangeText={text => {
                  setHospCount(text);
                  if (hospCountError) {
                    setHospCountError(null);
                  }
                }}
                errorMessage={hospCountError}
                editable={!isEditBlocked}
                containerStyle={{ marginBottom: theme.spacing.smd }}
              />
            ) : null}

            <FormField
              testID="history-episode-details-input"
              label="Diễn biến các đợt trước"
              value={prevEpisodeDetails}
              onChangeText={setPrevEpisodeDetails}
              multiline
              numberOfLines={3}
              editable={!isEditBlocked}
              style={styles.multilineInput}
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          </>
        ) : null}

        <LargeButton
          testID="history-save-episodes-button"
          label="Lưu đợt bệnh trước"
          variant="surface"
          size="compact"
          loading={episodesMutation.isPending}
          disabled={isEditBlocked || episodesMutation.isPending}
          onPress={handleSaveEpisodes}
        />
      </WarmCard>

      {/* 3.2. Điều trị trước đó */}
      <WarmCard
        testID="history-section-3-2"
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
          3.2. Điều trị trước đó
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
          Đã điều trị trước lần khám đầu?
        </Text>
        <SegmentedControl
          testID="history-treated-control"
          options={TREATED_OPTIONS}
          value={treatedBefore}
          disabled={isEditBlocked || adminMutation.isPending}
          onChange={val => {
            if (val === 'yes' || val === 'no') {
              handleSelectTreatedBefore(val);
            }
          }}
          style={{ marginBottom: theme.spacing.smd }}
        />

        {priorMedications.length === 0 ? (
          <Text
            style={[
              styles.emptyHint,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.typography.fontFamily.regular,
                marginBottom: theme.spacing.sm,
              },
            ]}
          >
            Chưa ghi nhận thuốc đã dùng trước khám.
          </Text>
        ) : (
          <View style={{ marginBottom: theme.spacing.sm }}>
            {priorMedications.map(med => {
              const metaParts = [med.dosage_duration, med.response_note].filter(
                Boolean,
              );
              return (
                <Pressable
                  key={med.id}
                  testID={`history-prior-med-${med.id}`}
                  disabled={isEditBlocked}
                  accessibilityRole="button"
                  accessibilityLabel={`Chỉnh sửa ${med.medication_name}`}
                  onPress={() => {
                    setEditingDrug(med);
                    setDrugSheetVisible(true);
                  }}
                  style={({ pressed }) => [
                    styles.drugRow,
                    {
                      borderColor: theme.colors.borderSubtle,
                      backgroundColor: theme.colors.surfaceSubtle,
                      borderRadius: theme.radii.md,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.drugDot,
                      { backgroundColor: theme.colors.primary },
                    ]}
                  />
                  <View style={styles.drugBody}>
                    <Text
                      style={[
                        styles.drugName,
                        {
                          color: theme.colors.text,
                          fontFamily: theme.typography.fontFamily.bold,
                          fontWeight: theme.typography.fontWeight.bold,
                        },
                      ]}
                    >
                      {med.medication_name}
                    </Text>
                    {metaParts.length > 0 ? (
                      <Text
                        style={[
                          styles.drugMeta,
                          {
                            color: theme.colors.textMuted,
                            fontFamily: theme.typography.fontFamily.regular,
                          },
                        ]}
                      >
                        {metaParts.join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                  <AppIcon
                    name="edit"
                    size={16}
                    color={theme.colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>
        )}

        <LargeButton
          testID="history-add-drug-button"
          label="+ Thêm thuốc đã dùng"
          variant="surface"
          size="compact"
          disabled={isEditBlocked}
          onPress={() => {
            setEditingDrug(null);
            setDrugSheetVisible(true);
          }}
        />
      </WarmCard>

      {/* 3.3. Tiền sử bản thân & Bối cảnh dị ứng / nhiễm trùng */}
      <WarmCard
        testID="history-section-3-3"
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
          3.3. Tiền sử bản thân
        </Text>

        <View style={[styles.chipGroup, { marginBottom: theme.spacing.smd }]}>
          <FilterChip
            testID="history-chip-atopic"
            label="Cơ địa"
            selected={atopicSelected}
            disabled={isEditBlocked}
            onPress={() => setAtopicSelected(v => !v)}
          />
          <FilterChip
            testID="history-chip-thyroid"
            label="Tuyến giáp"
            selected={thyroidHistory}
            disabled={isEditBlocked}
            onPress={() => setThyroidHistory(v => !v)}
          />
          <FilterChip
            testID="history-chip-autoimmune"
            label="Tự miễn"
            selected={autoimmuneHistory}
            disabled={isEditBlocked}
            onPress={() => setAutoimmuneHistory(v => !v)}
          />
          <FilterChip
            testID="history-chip-allergy"
            label="Dị ứng"
            selected={allergySelected}
            disabled={isEditBlocked}
            onPress={handleToggleAllergyChip}
          />
          <FilterChip
            testID="history-chip-anaphylaxis"
            label="Phản vệ"
            selected={anaphylaxisHistory}
            disabled={isEditBlocked}
            onPress={() => setAnaphylaxisHistory(v => !v)}
          />
          <FilterChip
            testID="history-chip-chronic-infection"
            label="Viêm nhiễm mạn"
            selected={chronicInfectionHistory}
            disabled={isEditBlocked}
            onPress={() => setChronicInfectionHistory(v => !v)}
          />
        </View>

        {atopicSelected ? (
          <View
            style={[
              styles.subSection,
              {
                borderColor: theme.colors.borderSubtle,
                backgroundColor: theme.colors.surfaceSubtle,
                borderRadius: theme.radii.md,
              },
            ]}
          >
            <Text
              style={[
                styles.subSectionTitle,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.bold,
                },
              ]}
            >
              Chi tiết cơ địa
            </Text>
            <View
              style={[styles.chipGroup, { marginBottom: theme.spacing.sm }]}
            >
              <FilterChip
                testID="history-subchip-atopic-dermatitis"
                label="Viêm da cơ địa"
                tone="teal"
                selected={atopicDermatitis}
                disabled={isEditBlocked}
                onPress={() => setAtopicDermatitis(v => !v)}
              />
              <FilterChip
                testID="history-subchip-asthma"
                label="Hen phế quản"
                tone="teal"
                selected={asthma}
                disabled={isEditBlocked}
                onPress={() => setAsthma(v => !v)}
              />
              <FilterChip
                testID="history-subchip-rhinitis"
                label="Viêm mũi dị ứng"
                tone="teal"
                selected={allergicRhinitis}
                disabled={isEditBlocked}
                onPress={() => setAllergicRhinitis(v => !v)}
              />
            </View>
            <FormField
              testID="history-atopic-details-input"
              label="Cơ địa khác — ghi rõ"
              value={atopicDetails}
              onChangeText={setAtopicDetails}
              editable={!isEditBlocked}
            />
          </View>
        ) : null}

        {thyroidHistory ? (
          <FormField
            testID="history-thyroid-details-input"
            label="Bệnh tuyến giáp — ghi rõ"
            value={thyroidDetails}
            onChangeText={setThyroidDetails}
            editable={!isEditBlocked}
            containerStyle={{ marginBottom: theme.spacing.sm }}
          />
        ) : null}

        {autoimmuneHistory ? (
          <FormField
            testID="history-autoimmune-details-input"
            label="Bệnh tự miễn — ghi rõ"
            value={autoimmuneDetails}
            onChangeText={setAutoimmuneDetails}
            editable={!isEditBlocked}
            containerStyle={{ marginBottom: theme.spacing.sm }}
          />
        ) : null}

        {allergySelected ? (
          <View
            style={[
              styles.subSection,
              {
                borderColor: theme.colors.borderSubtle,
                backgroundColor: theme.colors.surfaceSubtle,
                borderRadius: theme.radii.md,
              },
            ]}
          >
            <Text
              style={[
                styles.subSectionTitle,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.bold,
                },
              ]}
            >
              Phân loại dị ứng
            </Text>
            <View
              style={[styles.chipGroup, { marginBottom: theme.spacing.sm }]}
            >
              <FilterChip
                testID="history-subchip-drug-allergy"
                label="Dị ứng thuốc"
                tone="teal"
                selected={drugAllergy}
                disabled={isEditBlocked}
                onPress={() => setDrugAllergy(v => !v)}
              />
              <FilterChip
                testID="history-subchip-food-allergy"
                label="Dị ứng thức ăn"
                tone="teal"
                selected={foodAllergy}
                disabled={isEditBlocked}
                onPress={() => setFoodAllergy(v => !v)}
              />
              <FilterChip
                testID="history-subchip-other-allergy"
                label="Dị nguyên khác"
                tone="teal"
                selected={otherAllergy}
                disabled={isEditBlocked}
                onPress={() => setOtherAllergy(v => !v)}
              />
            </View>
            {drugAllergy ? (
              <FormField
                testID="history-drug-allergy-details-input"
                label="Dị ứng thuốc — ghi rõ"
                value={drugAllergyDetails}
                onChangeText={setDrugAllergyDetails}
                editable={!isEditBlocked}
                containerStyle={{ marginBottom: theme.spacing.sm }}
              />
            ) : null}
            {foodAllergy ? (
              <FormField
                testID="history-food-allergy-details-input"
                label="Dị ứng thức ăn — ghi rõ"
                value={foodAllergyDetails}
                onChangeText={setFoodAllergyDetails}
                editable={!isEditBlocked}
                containerStyle={{ marginBottom: theme.spacing.sm }}
              />
            ) : null}
            {otherAllergy ? (
              <FormField
                testID="history-other-allergy-details-input"
                label="Dị nguyên khác — ghi rõ"
                value={otherAllergyDetails}
                onChangeText={setOtherAllergyDetails}
                editable={!isEditBlocked}
              />
            ) : null}
          </View>
        ) : null}

        {anaphylaxisHistory ? (
          <FormField
            testID="history-anaphylaxis-details-input"
            label="Tiền sử phản vệ — ghi rõ"
            value={anaphylaxisDetails}
            onChangeText={setAnaphylaxisDetails}
            editable={!isEditBlocked}
            containerStyle={{ marginBottom: theme.spacing.sm }}
          />
        ) : null}

        {chronicInfectionHistory ? (
          <FormField
            testID="history-chronic-infection-details-input"
            label="Viêm nhiễm mạn — ghi rõ"
            value={chronicInfectionDetails}
            onChangeText={setChronicInfectionDetails}
            editable={!isEditBlocked}
            containerStyle={{ marginBottom: theme.spacing.sm }}
          />
        ) : null}

        {/* Expandable Allergy Context & Infection Status block */}
        <Pressable
          testID="history-context-accordion-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: isContextExpanded }}
          onPress={() => setContextExpanded(!isContextExpanded)}
          style={[
            styles.accordionHeader,
            {
              minHeight: theme.touchTarget.min,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.primarySoft,
              borderRadius: theme.radii.md,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          <View style={styles.flexCol}>
            <Text
              style={[
                styles.accordionTitle,
                {
                  color: theme.colors.primary,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontWeight: theme.typography.fontWeight.bold,
                },
              ]}
            >
              {recordType === 'CAP'
                ? 'Bối cảnh dị ứng & nhiễm trùng (cấp tính)'
                : 'Mở rộng: Dị nguyên nghi ngờ & dấu hiệu nhiễm trùng'}
            </Text>
          </View>
          <AppIcon
            name="chevron-right"
            size={18}
            color={theme.colors.primary}
          />
        </Pressable>

        {isContextExpanded ? (
          <View style={{ marginBottom: theme.spacing.smd }}>
            <FormField
              testID="history-suspected-medication-input"
              label="Thuốc nghi ngờ đợt này"
              value={suspectedMedication}
              onChangeText={setSuspectedMedication}
              editable={!isEditBlocked}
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
              Đã từng phản ứng với thuốc này trước đây?
            </Text>
            <SegmentedControl
              testID="history-prev-med-reaction-control"
              options={MED_REACTION_OPTIONS}
              value={prevMedReaction}
              disabled={isEditBlocked}
              onChange={val => setPrevMedReaction(val)}
              style={{ marginBottom: theme.spacing.sm }}
            />
            <FormField
              testID="history-med-context-details-input"
              label="Chi tiết phản ứng thuốc nghi ngờ"
              value={medHistoryDetails}
              onChangeText={setMedHistoryDetails}
              editable={!isEditBlocked}
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />

            <FormField
              testID="history-suspected-food-input"
              label="Thức ăn nghi ngờ"
              value={suspectedFood}
              onChangeText={setSuspectedFood}
              editable={!isEditBlocked}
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
              Đã từng phản ứng với thức ăn này?
            </Text>
            <SegmentedControl
              testID="history-prev-food-reaction-control"
              options={FOOD_REACTION_OPTIONS}
              value={prevFoodReaction}
              disabled={isEditBlocked}
              onChange={val => setPrevFoodReaction(val)}
              style={{ marginBottom: theme.spacing.sm }}
            />
            <FormField
              testID="history-other-trigger-input"
              label="Côn trùng / yếu tố nghi ngờ khác"
              value={otherSuspectedTrigger}
              onChangeText={setOtherSuspectedTrigger}
              editable={!isEditBlocked}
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
              Dấu hiệu nhiễm trùng kèm theo
            </Text>
            <View
              style={[styles.chipGroup, { marginBottom: theme.spacing.sm }]}
            >
              <FilterChip
                testID="history-infection-cough"
                label="Ho"
                tone="teal"
                selected={cough}
                disabled={isEditBlocked}
                onPress={() => setCough(v => !v)}
              />
              <FilterChip
                testID="history-infection-sore-throat"
                label="Đau họng"
                tone="teal"
                selected={soreThroat}
                disabled={isEditBlocked}
                onPress={() => setSoreThroat(v => !v)}
              />
              <FilterChip
                testID="history-infection-sneezing"
                label="Hắt hơi"
                tone="teal"
                selected={sneezing}
                disabled={isEditBlocked}
                onPress={() => setSneezing(v => !v)}
              />
              <FilterChip
                testID="history-infection-runny-nose"
                label="Sổ mũi"
                tone="teal"
                selected={runnyNose}
                disabled={isEditBlocked}
                onPress={() => setRunnyNose(v => !v)}
              />
              <FilterChip
                testID="history-infection-urinary"
                label="Tiểu buốt"
                tone="teal"
                selected={painfulUrination}
                disabled={isEditBlocked}
                onPress={() => setPainfulUrination(v => !v)}
              />
              <FilterChip
                testID="history-infection-acne"
                label="Mụn mủ / viêm da"
                tone="teal"
                selected={acne}
                disabled={isEditBlocked}
                onPress={() => setAcne(v => !v)}
              />
              <FilterChip
                testID="history-infection-abscess"
                label="Áp xe da"
                tone="teal"
                selected={skinAbscess}
                disabled={isEditBlocked}
                onPress={() => setSkinAbscess(v => !v)}
              />
            </View>
            <FormField
              testID="history-other-infection-input"
              label="Nhiễm trùng khác — ghi rõ"
              value={otherInfectionDetails}
              onChangeText={setOtherInfectionDetails}
              editable={!isEditBlocked}
            />
          </View>
        ) : null}

        <LargeButton
          testID="history-save-self-button"
          label="Lưu tiền sử bản thân & dị ứng"
          variant="surface"
          size="compact"
          loading={selfHistoryMutation.isPending}
          disabled={isEditBlocked || selfHistoryMutation.isPending}
          onPress={handleSaveSelfAndContext}
        />
      </WarmCard>

      {/* 3.4. Tiền sử gia đình */}
      <WarmCard
        testID="history-section-3-4"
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
          3.4. Tiền sử gia đình
        </Text>

        <SegmentedControl
          testID="history-family-control"
          options={FAMILY_OPTIONS}
          value={familyHistory}
          columns={3}
          disabled={isEditBlocked}
          onChange={val => setFamilyHistory(val)}
          style={{ marginBottom: theme.spacing.smd }}
        />

        <FormField
          testID="history-family-details-input"
          label="Thành viên – bệnh lý – diễn biến"
          value={familyHistoryDetails}
          onChangeText={setFamilyHistoryDetails}
          multiline
          numberOfLines={3}
          editable={!isEditBlocked}
          style={styles.multilineInput}
          containerStyle={{ marginBottom: theme.spacing.smd }}
        />

        <LargeButton
          testID="history-save-family-button"
          label="Lưu tiền sử gia đình"
          variant="surface"
          size="compact"
          loading={adminMutation.isPending}
          disabled={isEditBlocked || adminMutation.isPending}
          onPress={handleSaveFamilyHistory}
        />
      </WarmCard>

      <LargeButton
        testID="history-next-exam-button"
        label="Tiếp: Khám thực thể"
        variant="primary"
        onPress={handleNextToPhysicalExam}
        style={{ marginBottom: theme.spacing.lg }}
      />

      <DoctorDrugHistorySheet
        visible={drugSheetVisible}
        initialEntry={editingDrug}
        disabled={isEditBlocked}
        onClose={() => {
          setDrugSheetVisible(false);
          setEditingDrug(null);
        }}
        onSave={handleSaveDrugFromSheet}
        onDelete={handleDeleteDrugFromSheet}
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
  emptyHint: {
    fontSize: 13,
    lineHeight: 18,
  },
  drugRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    gap: 10,
  },
  drugDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  drugBody: {
    flex: 1,
    minWidth: 0,
  },
  drugName: {
    fontSize: 14,
    lineHeight: 19,
  },
  drugMeta: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  subSection: {
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  subSectionTitle: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  accordionTitle: {
    fontSize: 13,
    lineHeight: 18,
  },
});
