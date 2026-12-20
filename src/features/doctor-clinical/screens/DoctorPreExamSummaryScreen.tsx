import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AcuteDiagnosis,
  AllergyContextRecord,
  ChronicDiagnosis,
  ChronicExamFindings,
  ClinicalDraftRecord,
  ClinicalRecordType,
  ExamRecord,
  PromsLocalScores,
  SelfHistoryRecord,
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
  AvatarBadge,
  ErrorBanner,
  formatDisplayDate,
  formatLocalYmd,
  KeyValueRow,
  LargeButton,
  MetricTile,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getCaseLesionPhotos,
  getDoctorCaseDetail,
  getDoctorCaseErrorMessage,
} from '../../doctor/api/doctorCaseDetailRepository';
import { getDoctorPatientDetail } from '../../doctor/api/doctorPatientRepository';
import { claimDoctorMedicalRecord } from '../../doctor/api/doctorPendingRepository';
import { getUas7History, UAS7_QUERY_KEYS } from '../../uas7/api/uas7Repository';
import { calculateSevenDayTotal } from '../../uas7/utils/uas7Calculator';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import { promsLocalAdapter } from '../adapters/promsLocalAdapter';
import {
  DOCTOR_CLINICAL_QUERY_KEYS,
  getRecordAttachments,
} from '../api/clinicalCatalogRepository';
import { getExamProms, getExamsByRecord } from '../api/examRepository';

function isBhytExpired(rawDate?: string | null): boolean {
  if (!rawDate) {
    return false;
  }
  const trimmed = rawDate.trim();
  const ymdMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (ymdMatch) {
    return ymdMatch[1] < formatLocalYmd(new Date());
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return formatLocalYmd(parsed) < formatLocalYmd(new Date());
}

function formatAcuteBadgeLabel(diag?: Partial<AcuteDiagnosis>): string | null {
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

export type DoctorPreExamSummaryScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPreExamSummary'
>;

const RECORD_STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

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

function deriveAllergyWarning(
  detail?: MedicalRecordDetail | null,
  draft?: ClinicalDraftRecord | null,
): string | null {
  const allergySection = draft?.sections?.allergyContext as
    | Partial<AllergyContextRecord>
    | undefined;
  const selfHistorySection = draft?.sections?.selfHistory as
    | Partial<SelfHistoryRecord>
    | undefined;

  const warnings: string[] = [];

  if (
    allergySection?.previous_medication_reaction ||
    allergySection?.suspected_medication
  ) {
    const drug = allergySection.suspected_medication || 'thuốc';
    const details = allergySection.medication_history_details;
    warnings.push(
      details
        ? `Tiền sử phản ứng với ${drug} (${details}).`
        : `Tiền sử phản ứng với ${drug}.`,
    );
  }
  if (
    allergySection?.previous_food_reaction ||
    allergySection?.suspected_food
  ) {
    warnings.push(
      `Dị ứng thức ăn nghi ngờ: ${allergySection.suspected_food ?? 'Có'}.`,
    );
  }
  if (selfHistorySection?.anaphylaxis_history) {
    warnings.push(
      selfHistorySection.anaphylaxis_history_details
        ? `Tiền sử phản vệ: ${selfHistorySection.anaphylaxis_history_details}.`
        : 'Có tiền sử phản vệ.',
    );
  }
  if (selfHistorySection?.drug_allergy) {
    warnings.push(
      selfHistorySection.drug_allergy_details
        ? `Dị ứng thuốc: ${selfHistorySection.drug_allergy_details}.`
        : 'Có tiền sử dị ứng thuốc.',
    );
  }

  if (warnings.length === 0 && detail?.answers) {
    const allergyAnswer = detail.answers.find(ans => {
      const qid = ans.question_id.toLowerCase();
      const text = `${ans.answer_text ?? ''} ${
        ans.answer_value ?? ''
      }`.toLowerCase();
      const isAllergyQuestion =
        qid.includes('allergy') ||
        qid.includes('anaphylaxis') ||
        qid.includes('di-ung') ||
        qid.includes('phan-ve');
      if (isAllergyQuestion) {
        return (
          text.includes('yes') || text.includes('có') || text.includes('nsaid')
        );
      }
      return (
        text.includes('dị ứng') ||
        text.includes('phản vệ') ||
        text.includes('nsaid')
      );
    });
    if (allergyAnswer) {
      warnings.push(
        `Bệnh nhân khai báo yếu tố dị ứng: ${
          allergyAnswer.answer_text ?? allergyAnswer.answer_value ?? 'Có'
        }.`,
      );
    }
  }

  if (warnings.length === 0) {
    return null;
  }
  return `${warnings.join(' ')} Xác nhận lại trước khi kê đơn.`;
}

function buildPreExamSummaryData(params: {
  detail?: MedicalRecordDetail | null;
  latestExam?: ExamRecord;
  draft?: ClinicalDraftRecord | null;
  photoCount: number;
}) {
  const { detail, latestExam, draft, photoCount } = params;
  const answers = detail?.answers ?? [];
  const chronicFindings =
    latestExam?.clinical_findings &&
    latestExam.clinical_findings.record_type === 'MAN'
      ? (latestExam.clinical_findings as ChronicExamFindings)
      : undefined;

  const group2Draft = draft?.sections?.group2_orientation as
    | {
        onset_duration_weeks?: number | null;
        disease_course_manifestation?: string | null;
      }
    | undefined;
  const diagnosisDraft = draft?.sections?.diagnosis as
    | Partial<ChronicDiagnosis>
    | undefined;

  const onsetAnswer = answers.find(
    a => a.question_id.includes('onset') || a.question_id.includes('khoi-phat'),
  );
  const onsetText =
    group2Draft?.onset_duration_weeks != null
      ? `${group2Draft.onset_duration_weeks} tuần`
      : onsetAnswer?.answer_text ??
        onsetAnswer?.answer_value ??
        'Chưa ghi nhận';

  const manifestRaw =
    group2Draft?.disease_course_manifestation ??
    diagnosisDraft?.disease_course_manifestation;
  let manifestationText = 'Chưa ghi nhận';
  if (manifestRaw === 'San phu + phu mach') {
    manifestationText = 'Sẩn phù + phù mạch';
  } else if (manifestRaw === 'Chi san phu') {
    manifestationText = 'Chỉ sẩn phù';
  } else if (manifestRaw === 'Chi phu mach') {
    manifestationText = 'Chỉ phù mạch';
  } else if (
    chronicFindings?.currently_has_wheals &&
    chronicFindings?.currently_has_angioedema
  ) {
    manifestationText = 'Sẩn phù + phù mạch';
  } else if (chronicFindings?.currently_has_wheals) {
    manifestationText = 'Chỉ sẩn phù';
  } else if (chronicFindings?.currently_has_angioedema) {
    manifestationText = 'Chỉ phù mạch';
  } else {
    const rashAnswer = answers.find(a => a.question_id === 'q-has-rash');
    if (rashAnswer?.answer_value === 'yes') {
      manifestationText = 'Có mảng sẩn / ban đỏ';
    }
  }

  const angioedemaStatus =
    manifestRaw === 'Chi phu mach' ||
    manifestRaw === 'San phu + phu mach' ||
    chronicFindings?.currently_has_angioedema === true ||
    chronicFindings?.angioedema_during_episode === true
      ? 'Có'
      : chronicFindings?.currently_has_angioedema === false
      ? 'Không'
      : 'Chưa rõ';

  const whealDraft = draft?.sections?.wheal as
    | { triggers?: string[]; wheal_exacerbating_factors?: string }
    | undefined;
  const triggersText =
    whealDraft?.triggers && whealDraft.triggers.length > 0
      ? whealDraft.triggers.join(', ')
      : chronicFindings?.wheal_exacerbating_factors ||
        whealDraft?.wheal_exacerbating_factors ||
        'Chưa ghi nhận';

  const priorMeds = draft?.priorMedications ?? [];
  const adherenceText =
    priorMeds.length > 0
      ? priorMeds.some(m => m.response_note?.toLowerCase().includes('chưa đều'))
        ? 'Chưa đều'
        : 'Đang dùng'
      : 'Chưa đánh giá';

  return {
    onsetText,
    manifestationText,
    angioedemaStatus,
    triggersText,
    adherenceText,
    photoCountText: `${photoCount} ảnh`,
  };
}

interface ProgressTaskItem {
  id: string;
  title: string;
  description: string;
  done: boolean;
}

function buildProgressChecklist(
  recordType: ClinicalRecordType,
  draft?: ClinicalDraftRecord | null,
  latestExam?: ExamRecord,
): { tasks: ProgressTaskItem[]; doneGroups: number; totalGroups: number } {
  const sections = draft?.sections ?? {};
  const hasGroup1 =
    Boolean(sections.group1_storage) ||
    latestExam?.serum_sample_collected !== undefined;
  const hasGroup2 =
    Boolean(sections.group2_orientation) ||
    Boolean(sections.wheal) ||
    Boolean(sections.angioedema) ||
    Boolean(latestExam?.clinical_findings);
  const hasHistory =
    Boolean(sections.history) ||
    Boolean(sections.selfHistory) ||
    Boolean(sections.allergyContext);
  const hasPhysical = Boolean(sections.physicalExam);
  const hasLabs = Boolean(sections.labs);
  const hasCindu = Boolean(sections.cindu);
  const hasDiagnosis = Boolean(sections.diagnosis);
  const hasTreatment = Boolean(sections.treatment);
  const hasFollowUp =
    Boolean(sections.followUp) || Boolean(latestExam?.follow_up_date);

  if (recordType === 'CAP') {
    const tasks: ProgressTaskItem[] = [
      {
        id: 'cap-orient',
        title: 'Khởi phát & triệu chứng cấp',
        description: hasGroup2
          ? 'Đã ghi nhận biểu hiện cấp tính'
          : 'Cần xác nhận triệu chứng cấp tính',
        done: hasGroup1 || hasGroup2,
      },
      {
        id: 'cap-history-exam',
        title: 'Dị ứng, tiền sử & sinh hiệu',
        description:
          hasHistory || hasPhysical
            ? 'Đã kiểm tra yếu tố khởi phát'
            : 'Rà soát tiền sử dị ứng & sinh hiệu',
        done: hasHistory && hasPhysical,
      },
      {
        id: 'cap-treatment',
        title: 'Chẩn đoán, xử trí & dặn dò',
        description:
          hasDiagnosis || hasTreatment || hasFollowUp
            ? 'Đã cập nhật phác đồ xử trí'
            : 'Cần hoàn thiện trước khi ký',
        done: hasDiagnosis && hasTreatment && hasFollowUp,
      },
    ];
    const doneGroups = [
      hasGroup1,
      hasGroup2,
      hasHistory,
      hasPhysical,
      hasLabs,
      hasDiagnosis,
      hasTreatment,
      hasFollowUp,
    ].filter(Boolean).length;
    return { tasks, doneGroups, totalGroups: 8 };
  }

  const tasks: ProgressTaskItem[] = [
    {
      id: 'man-wheal-angio',
      title: 'Sẩn phù & phù mạch',
      description: hasGroup2
        ? 'Đã xác nhận dữ liệu bệnh nhân'
        : 'Xác nhận khởi phát & biểu hiện',
      done: hasGroup1 || hasGroup2,
    },
    {
      id: 'man-cindu-proms',
      title: 'CIndU & thang điểm',
      description:
        hasCindu || hasLabs
          ? 'Đã cập nhật test & cận lâm sàng'
          : 'Kiểm tra cận lâm sàng & test kích thích',
      done: hasLabs || hasCindu,
    },
    {
      id: 'man-tx-followup',
      title: 'Điều trị & tái khám',
      description:
        hasTreatment && hasFollowUp
          ? 'Đã sẵn sàng hoàn tất'
          : 'Cần hoàn thiện trước khi ký',
      done: hasTreatment && hasFollowUp,
    },
  ];
  const doneGroups = [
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
  return { tasks, doneGroups, totalGroups: 9 };
}

/**
 * Doctor Pre-Exam Summary Screen (`#patient` in V3 mockup).
 * Surfaces allergy/anaphylaxis red banner, 4 KPI tiles, patient-reported summary,
 * and progress checklist before opening `#source` or `#record`.
 */
export function DoctorPreExamSummaryScreen({
  route,
  navigation,
}: DoctorPreExamSummaryScreenProps): React.JSX.Element {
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

  const [claimError, setClaimError] = useState<string | null>(null);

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
          (err.code === '9994' || err.code === '1004' || err.status === 404)
        ) {
          return null;
        }
        throw err;
      }
    },
  });

  const exams = useMemo(() => examsQuery.data ?? [], [examsQuery.data]);
  const latestExam = useMemo(() => {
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
  const activeExamId = latestExam?.exam_id ?? routeExamId;
  const recordType = inferRecordType(exams, detail);

  const patientDetailQuery = useQuery({
    queryKey: ['doctor', 'patient-detail', resolvedPatientId],
    queryFn: async () => {
      try {
        return await getDoctorPatientDetail(resolvedPatientId);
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
    enabled: Boolean(resolvedPatientId),
  });

  const patientDetail = patientDetailQuery.data;
  const bhytNumber = patientDetail?.healthInsuranceNumber ?? null;
  const bhytValidUntil = patientDetail?.healthInsuranceValidUntil ?? null;
  const bhytExpired = isBhytExpired(bhytValidUntil);
  const bhytDateLabel = bhytValidUntil
    ? formatDisplayDate(bhytValidUntil)
    : null;
  const bhytValueText = bhytNumber
    ? `${bhytNumber}${
        bhytDateLabel ? ` · Hạn ${bhytDateLabel}` : ''
      }${bhytExpired ? ' (Hết hạn)' : ''}`
    : 'Chưa có BHYT';

  const promsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examProms(activeExamId ?? ''),
    queryFn: () => getExamProms(activeExamId!),
    enabled: Boolean(activeExamId) && recordType === 'MAN',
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

  const lesionPhotosQuery = useQuery({
    queryKey: DOCTOR_CASE_QUERY_KEYS.lesionPhotos(medicalRecordId),
    queryFn: async () => {
      try {
        return await getCaseLesionPhotos(medicalRecordId);
      } catch {
        return [];
      }
    },
  });

  const attachmentsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.recordAttachments(medicalRecordId),
    queryFn: async () => {
      try {
        return await getRecordAttachments(medicalRecordId);
      } catch {
        return [];
      }
    },
  });

  const claimMutation = useMutation({
    mutationFn: () => claimDoctorMedicalRecord(medicalRecordId),
    onSuccess: () => {
      setClaimError(null);
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
      });
    },
    onError: error => {
      setClaimError(getDoctorCaseErrorMessage(error));
    },
  });

  const [draft, setDraft] = useState<ClinicalDraftRecord | null>(() =>
    clinicalDraftStore.getDraft(medicalRecordId),
  );
  const [promsScores, setPromsScores] = useState<PromsLocalScores | null>(() =>
    promsLocalAdapter.getScores(medicalRecordId, activeExamId),
  );

  useEffect(() => {
    setDraft(clinicalDraftStore.getDraft(medicalRecordId));
    setPromsScores(promsLocalAdapter.getScores(medicalRecordId, activeExamId));
    const unsubscribeStore = clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId) {
        setDraft(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
    const unsubscribeFocus = navigation.addListener?.('focus', () => {
      setDraft(clinicalDraftStore.getDraft(medicalRecordId));
      setPromsScores(
        promsLocalAdapter.getScores(medicalRecordId, activeExamId),
      );
    });
    return () => {
      unsubscribeStore();
      unsubscribeFocus?.();
    };
  }, [medicalRecordId, activeExamId, navigation]);

  useEffect(() => {
    if (!promsQuery.data) {
      return;
    }
    const synced = promsLocalAdapter.syncFromBackend(
      medicalRecordId,
      promsQuery.data,
    );
    setPromsScores(synced);
  }, [medicalRecordId, promsQuery.data]);

  const isLoading =
    (detailQuery.isLoading || examsQuery.isLoading) &&
    !detail &&
    exams.length === 0;

  if (isLoading) {
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-pre-exam-summary-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải tóm tắt trước khám..."
          testID="pre-exam-loading"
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
    const errorObj = detailQuery.error ?? examsQuery.error;
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-pre-exam-summary-screen"
        isOffline={isOffline}
      >
        <StateView
          status="error"
          errorMessage={
            errorObj
              ? getDoctorCaseErrorMessage(errorObj)
              : 'Không tìm thấy thông tin hồ sơ bệnh án.'
          }
          onRetry={() => {
            detailQuery.refetch();
            examsQuery.refetch();
          }}
          testID="pre-exam-error"
        />
      </ScreenContainer>
    );
  }

  const patientName =
    detail?.patient_name ??
    (resolvedPatientId ? `Bệnh nhân ${resolvedPatientId}` : 'Bệnh nhân');
  const resolvedStatus: MedicalRecordStatus =
    detail?.status ?? (latestExam ? 'in_progress' : 'pending');
  const resolvedAssignedDoctorId =
    detail?.assigned_doctor_id ?? routeAssignedDoctorId ?? null;
  const isOtherDoctorAssigned = Boolean(
    resolvedAssignedDoctorId &&
      currentDoctorId &&
      resolvedAssignedDoctorId !== currentDoctorId,
  );
  const isLocked =
    resolvedStatus === 'completed' || resolvedStatus === 'cancelled';

  const allergyWarning = deriveAllergyWarning(detail, draft);
  const uas7Entries = uas7Query.data ?? [];
  const uas7Label =
    uas7Entries.length > 0
      ? `${calculateSevenDayTotal(uas7Entries)} / 42`
      : 'Chưa có';
  const localProms =
    promsScores ?? promsLocalAdapter.getScores(medicalRecordId, activeExamId);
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
  const effectiveUct =
    hasBackendProms && !hasPendingPromsOp
      ? promsQuery.data?.uct_score ?? localProms?.uct ?? null
      : localProms?.uct ?? null;
  const uctLabel = effectiveUct != null ? `${effectiveUct} / 16` : 'Chưa nhập';

  const totalPhotos =
    (lesionPhotosQuery.data?.length ?? 0) +
    (attachmentsQuery.data?.length ?? 0);
  const summaryData = buildPreExamSummaryData({
    detail,
    latestExam,
    draft,
    photoCount: totalPhotos,
  });

  const visitNumber = latestExam?.visit_number ?? 1;
  const visitTitle =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';
  const visitDate =
    latestExam?.exam_date ??
    (detail?.created_at ? detail.created_at.slice(0, 10) : 'Hôm nay');
  const doctorName =
    latestExam?.doctor?.doctor_name ??
    detail?.assigned_doctor_name ??
    'Chưa phân công';

  const diagnosisDraft = draft?.sections?.diagnosis as
    | (Partial<ChronicDiagnosis> & Partial<AcuteDiagnosis>)
    | undefined;
  const typeBadgeLabel =
    diagnosisDraft?.primary_diagnosis ??
    formatAcuteBadgeLabel(diagnosisDraft) ??
    (recordType === 'CAP' ? 'CAP · Cấp tính' : 'MAN · Mạn tính');

  const progress = buildProgressChecklist(recordType, draft, latestExam);
  const progressPercent = Math.round(
    (progress.doneGroups / progress.totalGroups) * 100,
  );

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-pre-exam-summary-screen"
      isOffline={isOffline}
    >
      {/* Top Patient Identity Strip */}
      <View style={styles.identityHeader}>
        <View style={styles.identityText}>
          <Text
            testID="pre-exam-patient-name"
            style={[
              styles.patientTitle,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            {patientName}
          </Text>
          <Text
            style={[
              styles.patientMeta,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            {resolvedPatientId
              ? `BN-${resolvedPatientId} · HS-${medicalRecordId}`
              : `HS-${medicalRecordId}`}
          </Text>
          <Text
            testID="pre-exam-bhyt-summary"
            style={[
              styles.patientMeta,
              {
                color:
                  bhytNumber && bhytExpired
                    ? theme.colors.warningText
                    : theme.colors.textSecondary,
                fontFamily: theme.typography.fontFamily.medium,
                fontWeight: theme.typography.fontWeight.medium,
              },
            ]}
          >
            {`BHYT: ${bhytValueText}`}
          </Text>
        </View>
        <StatusBadge
          testID="pre-exam-record-status-badge"
          label={RECORD_STATUS_LABELS[resolvedStatus]}
          tone={
            resolvedStatus === 'pending'
              ? 'wait'
              : resolvedStatus === 'completed'
              ? 'ok'
              : resolvedStatus === 'cancelled'
              ? 'red'
              : 'teal'
          }
        />
      </View>

      {claimError ? (
        <ErrorBanner
          testID="pre-exam-claim-error"
          message={claimError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Red Allergy / Anaphylaxis Alert */}
      {allergyWarning ? (
        <AlertBox
          testID="pre-exam-allergy-alert"
          tone="red"
          title="Cảnh báo dị ứng / phản vệ"
          message={allergyWarning}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Pending Claim Action */}
      {resolvedStatus === 'pending' ? (
        <WarmCard
          testID="pre-exam-claim-card"
          style={{ marginBottom: theme.spacing.sm }}
        >
          <AlertBox
            tone="warn"
            title="Hồ sơ đang chờ tiếp nhận"
            message="Cần tiếp nhận ca khám trước khi cập nhật dữ liệu lâm sàng."
            style={{ marginBottom: theme.spacing.sm }}
          />
          <LargeButton
            testID="pre-exam-claim-button"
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
          testID="pre-exam-guard-1009"
          tone="red"
          title="Quyền chỉnh sửa hạn chế (1009)"
          message="Hồ sơ đang được bác sĩ khác phụ trách. Bạn chỉ có thể xem tóm tắt."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="pre-exam-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", không thể chỉnh sửa.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Visit Profile Card */}
      <WarmCard style={{ marginBottom: theme.spacing.smd }}>
        <View style={styles.profileRow}>
          <AvatarBadge name={patientName} variant="patient" size={48} />
          <View style={styles.profileInfo}>
            <Text
              style={[
                styles.visitTitle,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              {visitTitle}
            </Text>
            <Text
              style={[
                styles.visitMeta,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              {visitDate} · {doctorName}
            </Text>
          </View>
          <StatusBadge label={typeBadgeLabel} tone="teal" />
        </View>
      </WarmCard>

      {/* 2x2 Metric Grid */}
      <View style={styles.metricGrid}>
        <MetricTile
          testID="pre-exam-metric-uas7"
          variant="subtle"
          label="UAS7"
          value={uas7Label}
          style={styles.metricItem}
        />
        <MetricTile
          testID="pre-exam-metric-uct"
          variant="subtle"
          label="UCT"
          value={uctLabel}
          style={styles.metricItem}
        />
        <MetricTile
          testID="pre-exam-metric-angioedema"
          variant="subtle"
          label="Phù mạch"
          value={summaryData.angioedemaStatus}
          style={styles.metricItem}
        />
        <MetricTile
          testID="pre-exam-metric-adherence"
          variant="subtle"
          label="Tuân thủ"
          value={summaryData.adherenceText}
          style={styles.metricItem}
        />
      </View>

      {/* Pre-Exam Summary */}
      <SectionHeader
        title="Tóm tắt trước khám"
        style={{ marginTop: theme.spacing.md, marginBottom: theme.spacing.sm }}
      />
      <WarmCard
        testID="pre-exam-summary-card"
        style={{ marginBottom: theme.spacing.smd }}
      >
        <KeyValueRow label="Khởi phát" value={summaryData.onsetText} />
        <KeyValueRow label="Biểu hiện" value={summaryData.manifestationText} />
        <KeyValueRow label="Yếu tố gợi ý" value={summaryData.triggersText} />
        <KeyValueRow
          label="Ảnh bệnh nhân gửi"
          value={summaryData.photoCountText}
          showDivider={false}
        />
      </WarmCard>

      {/* Primary CTAs */}
      <View style={[styles.ctaRow, { gap: theme.spacing.sm }]}>
        <LargeButton
          testID="pre-exam-open-source-button"
          label="Dữ liệu đã khai"
          variant="surface"
          onPress={() => navigation.navigate('DoctorDataSource', forwardParams)}
          style={styles.ctaCol}
        />
        <LargeButton
          testID="pre-exam-open-record-button"
          label="Mở bệnh án"
          variant="primary"
          onPress={() =>
            navigation.navigate('DoctorClinicalRecordHub', forwardParams)
          }
          style={styles.ctaCol}
        />
      </View>

      {/* Progress Section */}
      <SectionHeader
        title="Tiến độ bệnh án"
        rightAccessory={
          <StatusBadge
            testID="pre-exam-progress-badge"
            label={`${progress.doneGroups}/${progress.totalGroups} nhóm`}
            tone="ok"
          />
        }
        style={{ marginTop: theme.spacing.mlg, marginBottom: theme.spacing.sm }}
      />
      <ProgressBar
        progress={progressPercent}
        accessibilityLabel="Tiến độ bệnh án"
        style={{ marginBottom: theme.spacing.sm }}
      />
      <WarmCard testID="pre-exam-progress-card">
        {progress.tasks.map((task, idx) => {
          const isLast = idx === progress.tasks.length - 1;
          return (
            <View
              key={task.id}
              style={[
                styles.taskRow,
                !isLast && [
                  styles.taskRowDivider,
                  { borderBottomColor: theme.colors.borderSubtle },
                ],
              ]}
            >
              <View
                style={[
                  styles.checkBox,
                  {
                    borderColor: task.done
                      ? theme.colors.primary
                      : theme.colors.border,
                    backgroundColor: task.done
                      ? theme.colors.primary
                      : theme.colors.surface,
                  },
                ]}
              >
                {task.done ? (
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
                    {idx + 1}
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
                  {task.title}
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
                  {task.description}
                </Text>
              </View>
            </View>
          );
        })}
      </WarmCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  patientTitle: {
    fontSize: 22,
    lineHeight: 26,
  },
  patientMeta: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
  },
  visitTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  visitMeta: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  metricItem: {
    width: '48%',
    flexGrow: 1,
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
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 11,
  },
  taskRowDivider: {
    borderBottomWidth: 1,
  },
  checkBox: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkNumberText: {
    fontSize: 12,
  },
  taskBody: {
    flex: 1,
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
});
