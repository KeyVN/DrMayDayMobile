import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatMedicineTreatmentGroup,
  type PrescriptionRecord,
} from '../../../contracts/clinical.contract';
import type {
  ClinicalDraftRecord,
  ClinicalRecordType,
  ExamRecord,
  StopMedicationInstruction,
  StopMedicationInstructionInput,
  StopMedicationPlan,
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
  LargeButton,
  ScreenContainer,
  SegmentedControl,
  StateView,
  ToastBanner,
  WarmCard,
  type SegmentedOption,
} from '../../../core/ui';
import {
  clinicalQueryKeys,
  getMedicines,
  getPrescriptions,
} from '../../clinical/api/clinicalRepository';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getDoctorCaseDetail,
} from '../../doctor/api/doctorCaseDetailRepository';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import {
  DOCTOR_CLINICAL_QUERY_KEYS,
  getLegacyPrescriptions,
  getStopMedicationInstructions,
  upsertStopMedicationInstructions,
} from '../api/clinicalCatalogRepository';
import {
  getDoctorClinicalErrorMessage,
  getExamsByRecord,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import {
  DoctorDrugOrderSheet,
  type TreatmentGroupKey,
} from '../components/DoctorDrugOrderSheet';
import { DoctorStopMedicationSheet } from '../components/DoctorStopMedicationSheet';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorTreatmentScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorTreatment'
>;

interface DisplayedMedicationRow {
  id: string;
  name: string;
  meta: string;
  group?: string | null;
}

const OTHER_TREATMENT_CHIPS: ReadonlyArray<{
  key: Exclude<TreatmentGroupKey, 'Khang histamine H1 TH2'>;
  label: string;
}> = [
  { key: 'Sinh hoc/dich', label: 'Sinh học/đích' },
  { key: 'Uc che mien dich', label: 'Ức chế miễn dịch' },
  { key: 'Corticosteroid toan than', label: 'Corticosteroid' },
  { key: 'Khac', label: 'Khác' },
];

const STOP_MED_TOGGLE_OPTIONS: ReadonlyArray<SegmentedOption<'no' | 'yes'>> = [
  { value: 'no', label: 'Không', testID: 'treatment-stop-med-no' },
  { value: 'yes', label: 'Có', testID: 'treatment-stop-med-yes' },
];

const STOP_PURPOSE_LABELS: Record<string, string> = {
  'Test huyet thanh tu than': 'test huyết thanh tự thân',
  'Test kich thich': 'test kích thích',
  Khac: 'khác',
};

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

function formatStopInstructionMeta(item: StopMedicationInstruction): string {
  const parts: string[] = [];
  if (item.ngung_tu_ngay) {
    parts.push(`Ngừng từ ${item.ngung_tu_ngay}`);
  }
  if (item.thoi_gian_ngung_ngay != null) {
    parts.push(`${item.thoi_gian_ngung_ngay} ngày`);
  }
  if (item.muc_dich) {
    const label = STOP_PURPOSE_LABELS[item.muc_dich] ?? item.muc_dich;
    const purposeDetail =
      item.muc_dich === 'Khac' && item.muc_dich_khac_ghi_ro
        ? `${label} (${item.muc_dich_khac_ghi_ro})`
        : label;
    parts.push(`mục đích: ${purposeDetail}`);
  }
  return parts.join(' · ') || 'Ngừng trước lần khám sau';
}

function isFirstStepAntihistamine(name: string, note?: string | null): boolean {
  const lowerName = name.toLowerCase();
  const lowerNote = (note ?? '').toLowerCase();
  return (
    lowerName.includes('cetirizine') ||
    lowerName.includes('fexofenadine') ||
    lowerName.includes('desloratadine') ||
    lowerName.includes('bilastine') ||
    lowerName.includes('loratadine') ||
    lowerName.includes('med-cet') ||
    lowerNote.includes('histamine') ||
    lowerNote.includes('h1')
  );
}

/**
 * Doctor Treatment Screen (`#treatment` in V3 mockup).
 * Stepwise CSU/CAP medication listing, `DoctorDrugOrderSheet` (`drugSheet`),
 * `DoctorStopMedicationSheet` with `is_local_draft` fallback, and legacy Prescription bridge.
 */
export function DoctorTreatmentScreen({
  route,
  navigation,
}: DoctorTreatmentScreenProps): React.JSX.Element {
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
  const [selectedOtherGroup, setSelectedOtherGroup] = useState<
    TreatmentGroupKey | undefined
  >(undefined);
  const [stopEnabled, setStopEnabled] = useState<'no' | 'yes'>('no');
  const [localStopInstructions, setLocalStopInstructions] = useState<
    StopMedicationInstruction[] | null
  >(null);
  const [isStopLocalDraft, setIsStopLocalDraft] = useState(false);
  const [isDrugSheetOpen, setIsDrugSheetOpen] = useState(false);
  const [isStopSheetOpen, setIsStopSheetOpen] = useState(false);
  const [stopSheetError, setStopSheetError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hydratedStopDraft, setHydratedStopDraft] = useState(false);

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

  const prescriptionsQuery = useQuery({
    queryKey: clinicalQueryKeys.prescriptions(medicalRecordId),
    queryFn: () => getPrescriptions(medicalRecordId),
  });

  const legacyPrescriptionsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.legacyPrescriptions({
      recordId: medicalRecordId,
      examId: activeExamId,
    }),
    queryFn: () =>
      getLegacyPrescriptions({
        recordId: medicalRecordId,
        examId: activeExamId,
      }),
  });

  const medicinesQuery = useQuery({
    queryKey: clinicalQueryKeys.medicines(),
    queryFn: () => getMedicines(),
    staleTime: 5 * 60 * 1000,
  });

  const prescriptions = useMemo(
    () => prescriptionsQuery.data ?? [],
    [prescriptionsQuery.data],
  );
  const legacyPrescriptions = useMemo(
    () => legacyPrescriptionsQuery.data ?? [],
    [legacyPrescriptionsQuery.data],
  );
  const primaryPrescriptionId =
    legacyPrescriptions[0]?.prescription_id ?? prescriptions[0]?.id ?? null;

  const stopInstructionsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.stopInstructions(
      primaryPrescriptionId ?? 'none',
    ),
    queryFn: () => getStopMedicationInstructions(primaryPrescriptionId!),
    enabled: Boolean(primaryPrescriptionId),
  });

  // Hydrate stop-medication draft/remote state
  useEffect(() => {
    if (hydratedStopDraft) {
      return;
    }
    const stored = clinicalDraftStore.getDraft(medicalRecordId);
    setDraftState(stored);

    const stopSection = stored?.sections?.stop_instructions as
      | {
          instructions?: StopMedicationInstruction[];
          is_local_draft?: boolean;
        }
      | undefined;
    const treatmentSection = stored?.sections?.treatment as
      | { stop_enabled?: boolean }
      | undefined;

    if (stopSection?.instructions && stopSection.instructions.length > 0) {
      setLocalStopInstructions(stopSection.instructions);
      setIsStopLocalDraft(true);
      setStopEnabled('yes');
      setHydratedStopDraft(true);
      return;
    }
    if (treatmentSection?.stop_enabled) {
      setStopEnabled('yes');
    }
    if (stopInstructionsQuery.data) {
      const plan = stopInstructionsQuery.data;
      if (plan.ngung_thuoc_lan_sau || plan.instructions.length > 0) {
        setStopEnabled('yes');
      }
      if (plan.is_local_draft) {
        setIsStopLocalDraft(true);
      }
      setHydratedStopDraft(true);
    }
  }, [hydratedStopDraft, medicalRecordId, stopInstructionsQuery.data]);

  const stopMutation = useMutation({
    networkMode: 'always',
    mutationFn: (payload: {
      don_thuoc_id: string;
      instructions: StopMedicationInstructionInput[];
    }) => upsertStopMedicationInstructions(payload, { medicalRecordId }),
    onSuccess: (plan: StopMedicationPlan) => {
      setStopSheetError(null);
      setActionError(null);
      setLocalStopInstructions(plan.instructions);
      const localDraft = Boolean(plan.is_local_draft);
      setIsStopLocalDraft(localDraft);

      if (primaryPrescriptionId) {
        queryClient.setQueryData(
          DOCTOR_CLINICAL_QUERY_KEYS.stopInstructions(primaryPrescriptionId),
          plan,
        );
      }

      const nextDraft = clinicalDraftStore.saveDraftSection(
        medicalRecordId,
        'treatment',
        {
          prescription_count: prescriptions.length + legacyPrescriptions.length,
          selected_group: selectedOtherGroup ?? null,
          stop_enabled: true,
          stop_instructions: plan.instructions,
          is_local_draft: localDraft,
        },
        { syncState: localDraft ? 'local_draft' : 'synced' },
      );
      setDraftState(nextDraft);
      setIsStopSheetOpen(false);
      setToastMessage(
        localDraft
          ? 'Đã lưu nháp chỉ dẫn ngừng thuốc cục bộ.'
          : 'Đã lưu chỉ dẫn ngừng thuốc trước lần khám sau.',
      );
    },
    onError: error => {
      const msg = getDoctorClinicalErrorMessage(error);
      setStopSheetError(msg);
      setActionError(msg);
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
        testID="doctor-treatment-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải phác đồ điều trị..."
          testID="treatment-loading"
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
        testID="doctor-treatment-screen"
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
          testID="treatment-error"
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

  // Build displayed medication rows from both modern prescriptions and legacy V3 prescriptions
  const allMedicationRows: DisplayedMedicationRow[] = [];
  for (const rx of prescriptions) {
    for (const item of rx.items) {
      allMedicationRows.push({
        id: `rx-${rx.id}-${item.id}`,
        name: item.medicine_name,
        meta: [item.dosage, item.frequency, item.duration, item.instruction]
          .filter(Boolean)
          .join(' · '),
        group: rx.note,
      });
    }
  }
  for (const lrx of legacyPrescriptions) {
    for (const item of lrx.items) {
      const displayName =
        item.ten_thuoc_bo_sung ?? item.ma_thuoc ?? 'Thuốc điều trị';
      const duplicate = allMedicationRows.some(
        row => row.name.toLowerCase() === displayName.toLowerCase(),
      );
      if (!duplicate) {
        allMedicationRows.push({
          id: `lrx-${lrx.prescription_id}-${item.chi_tiet_id ?? displayName}`,
          name: displayName,
          meta: [item.lieu_dung, item.thoi_gian_dung, lrx.ghi_chu_dieu_tri]
            .filter(Boolean)
            .join(' · '),
          group: lrx.ghi_chu_dieu_tri,
        });
      }
    }
  }

  const h1Rows = allMedicationRows.filter(row =>
    isFirstStepAntihistamine(row.name, row.group),
  );
  const otherRows = allMedicationRows.filter(row => {
    if (isFirstStepAntihistamine(row.name, row.group)) {
      return false;
    }
    if (!selectedOtherGroup) {
      return true;
    }
    const expectedLabel =
      formatMedicineTreatmentGroup(selectedOtherGroup) ?? selectedOtherGroup;
    return (
      !row.group ||
      row.group.toLowerCase().includes(expectedLabel.toLowerCase()) ||
      row.group.toLowerCase().includes(selectedOtherGroup.toLowerCase())
    );
  });

  const displayedStopInstructions: StopMedicationInstruction[] =
    localStopInstructions ?? stopInstructionsQuery.data?.instructions ?? [];

  const saveTreatmentDraft = (overrides?: {
    prescriptionCount?: number;
    stopEnabledVal?: boolean;
    stopList?: StopMedicationInstruction[];
    localDraft?: boolean;
    syncState?: 'synced' | 'local_draft';
  }) => {
    const nextDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'treatment',
      {
        prescription_count:
          overrides?.prescriptionCount ??
          prescriptions.length + legacyPrescriptions.length,
        selected_group: selectedOtherGroup ?? null,
        stop_enabled: overrides?.stopEnabledVal ?? stopEnabled === 'yes',
        stop_instructions: overrides?.stopList ?? displayedStopInstructions,
        is_local_draft: overrides?.localDraft ?? isStopLocalDraft,
      },
      {
        syncState:
          overrides?.syncState ?? (isOffline ? 'local_draft' : 'synced'),
      },
    );
    setDraftState(nextDraft);
  };

  const handlePrescriptionCreated = (
    created: PrescriptionRecord,
    treatmentGroup: string,
  ) => {
    queryClient.setQueryData<PrescriptionRecord[]>(
      clinicalQueryKeys.prescriptions(medicalRecordId),
      old => [created, ...(old ?? [])],
    );
    setActionError(null);
    const nextCount = prescriptions.length + legacyPrescriptions.length + 1;
    saveTreatmentDraft({
      prescriptionCount: nextCount,
      syncState: 'synced',
    });
    const label =
      formatMedicineTreatmentGroup(treatmentGroup) ?? treatmentGroup;
    setToastMessage(`Đã thêm đơn thuốc (${label}).`);
  };

  const handleOpenLegacyPrescription = () => {
    const clinicalParams = {
      medicalRecordId,
      assignedDoctorId: resolvedAssignedDoctorId ?? '',
      examId: activeExamId,
      patientId: resolvedPatientId || undefined,
    };
    const selfRoutes = navigation.getState?.()?.routeNames as
      | string[]
      | undefined;
    if (selfRoutes?.includes('Prescription')) {
      (
        navigation as unknown as {
          navigate: (routeName: string, params: unknown) => void;
        }
      ).navigate('Prescription', clinicalParams);
      return;
    }
    const rootNav = navigation.getParent?.()?.getParent?.() ?? navigation;
    (
      rootNav as {
        navigate: (routeName: string, params: unknown) => void;
      }
    ).navigate('ClinicalFlow', {
      screen: 'Prescription',
      params: clinicalParams,
    });
  };

  const handleSaveStopInstruction = async (
    input: StopMedicationInstructionInput,
  ) => {
    const nextInstructions: StopMedicationInstructionInput[] = [
      ...displayedStopInstructions.map(item => ({
        thuoc_can_ngung: item.thuoc_can_ngung,
        ngung_tu_ngay: item.ngung_tu_ngay ?? null,
        thoi_gian_ngung_ngay: item.thoi_gian_ngung_ngay ?? null,
        muc_dich: item.muc_dich ?? null,
        muc_dich_khac_ghi_ro: item.muc_dich_khac_ghi_ro ?? null,
      })),
      input,
    ];

    if (!primaryPrescriptionId) {
      const savedAt = new Date().toISOString();
      clinicalDraftStore.saveDraftSection(
        medicalRecordId,
        'stop_instructions',
        {
          don_thuoc_id: null,
          instructions: nextInstructions,
          is_local_draft: true,
          saved_at: savedAt,
        },
        { syncState: 'local_draft' },
      );
      setLocalStopInstructions(nextInstructions);
      setIsStopLocalDraft(true);
      saveTreatmentDraft({
        stopEnabledVal: true,
        stopList: nextInstructions,
        localDraft: true,
        syncState: 'local_draft',
      });
      setIsStopSheetOpen(false);
      setToastMessage(
        'Đã lưu nháp chỉ dẫn ngừng thuốc cục bộ (chưa có mã đơn thuốc).',
      );
      return;
    }

    await stopMutation.mutateAsync({
      don_thuoc_id: primaryPrescriptionId,
      instructions: nextInstructions,
    });
  };

  const handleGoToPhotos = () => {
    saveTreatmentDraft({
      syncState: isOffline || isStopLocalDraft ? 'local_draft' : 'synced',
    });
    navigation.navigate('DoctorPhotos', forwardParams);
  };

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-treatment-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="treatment-patient-strip"
        medicalRecordId={medicalRecordId}
        patientName={patientName}
        patientCode={resolvedPatientId ? `BN-${resolvedPatientId}` : null}
        visitLabel={visitLabel}
        draftRecord={draftState}
        isOffline={isOffline}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <ClinicalStepNavBar
        testID="treatment-step-nav"
        currentStep="DoctorTreatment"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorTreatment') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="treatment-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="treatment-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isPending ? (
        <AlertBox
          testID="treatment-guard-pending"
          tone="warn"
          title="Hồ sơ đang chờ tiếp nhận"
          message="Vui lòng tiếp nhận ca khám tại Tổng quan bệnh án trước khi kê đơn điều trị."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="treatment-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật điều trị."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="treatment-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message={`Hồ sơ đã ở trạng thái "${RECORD_STATUS_LABELS[resolvedStatus]}", toàn bộ thao tác kê đơn đã bị khóa.`}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Step 1: 2nd-gen H1 Antihistamines */}
      <WarmCard
        testID="treatment-h1-card"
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
          Kháng Histamine H1 thế hệ 2
        </Text>

        {h1Rows.length === 0 ? (
          <Text
            style={[
              styles.emptyNote,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            Chưa có thuốc kháng H1 thế hệ 2 trong đơn hiện tại.
          </Text>
        ) : (
          h1Rows.map(row => (
            <View
              key={row.id}
              style={[
                styles.drugRow,
                {
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.md,
                  backgroundColor: theme.colors.surface,
                },
              ]}
            >
              <View
                style={[styles.dot, { backgroundColor: theme.colors.primary }]}
              />
              <View style={styles.drugBody}>
                <Text
                  style={[
                    styles.drugName,
                    {
                      color: theme.colors.text,
                      fontFamily: theme.typography.fontFamily.extrabold,
                      fontWeight: theme.typography.fontWeight.extrabold,
                    },
                  ]}
                >
                  {row.name}
                </Text>
                {row.meta ? (
                  <Text
                    style={[
                      styles.drugMeta,
                      {
                        color: theme.colors.textMuted,
                        fontFamily: theme.typography.fontFamily.regular,
                      },
                    ]}
                  >
                    {row.meta}
                  </Text>
                ) : null}
              </View>
            </View>
          ))
        )}
      </WarmCard>

      {/* Other Treatments & Prescription Actions */}
      <WarmCard
        testID="treatment-other-card"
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
          Điều trị khác
        </Text>

        <View
          style={[
            styles.chipWrap,
            { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
          ]}
        >
          {OTHER_TREATMENT_CHIPS.map(chip => (
            <FilterChip
              key={chip.key}
              testID={`treatment-group-chip-${chip.key}`}
              label={chip.label}
              selected={selectedOtherGroup === chip.key}
              tone="ink"
              onPress={() =>
                setSelectedOtherGroup(prev =>
                  prev === chip.key ? undefined : chip.key,
                )
              }
            />
          ))}
        </View>

        {otherRows.map(row => (
          <View
            key={row.id}
            style={[
              styles.drugRow,
              {
                borderColor: theme.colors.border,
                borderRadius: theme.radii.md,
                backgroundColor: theme.colors.surface,
              },
            ]}
          >
            <View
              style={[styles.dot, { backgroundColor: theme.colors.primary }]}
            />
            <View style={styles.drugBody}>
              <Text
                style={[
                  styles.drugName,
                  {
                    color: theme.colors.text,
                    fontFamily: theme.typography.fontFamily.extrabold,
                    fontWeight: theme.typography.fontWeight.extrabold,
                  },
                ]}
              >
                {row.name}
              </Text>
              {row.meta ? (
                <Text
                  style={[
                    styles.drugMeta,
                    {
                      color: theme.colors.textMuted,
                      fontFamily: theme.typography.fontFamily.regular,
                    },
                  ]}
                >
                  {row.meta}
                </Text>
              ) : null}
            </View>
          </View>
        ))}

        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
          <LargeButton
            testID="treatment-add-drug-button"
            label="+ Thêm thuốc / điều trị"
            variant="surface"
            disabled={isEditBlocked || isOffline}
            onPress={() => setIsDrugSheetOpen(true)}
          />
          <LargeButton
            testID="treatment-open-legacy-prescription-button"
            label="Kê đơn đầy đủ (nhiều thuốc)"
            variant="outline"
            size="compact"
            onPress={handleOpenLegacyPrescription}
          />
        </View>
      </WarmCard>

      {/* Stop-medication before next visit */}
      <WarmCard
        testID="treatment-stop-med-card"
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
          Ngừng thuốc trước lần khám sau?
        </Text>

        <SegmentedControl
          testID="treatment-stop-med-toggle"
          options={STOP_MED_TOGGLE_OPTIONS}
          value={stopEnabled}
          disabled={isEditBlocked}
          onChange={val => {
            if (val === 'yes' || val === 'no') {
              setStopEnabled(val);
              saveTreatmentDraft({ stopEnabledVal: val === 'yes' });
            }
          }}
          style={{ marginBottom: theme.spacing.sm }}
        />

        {stopEnabled === 'yes' ? (
          <>
            {!primaryPrescriptionId ? (
              <AlertBox
                testID="treatment-missing-prescription-alert"
                tone="warn"
                title="Chưa có đơn thuốc trên hệ thống"
                message="Chưa có đơn thuốc để gắn chỉ dẫn lên máy chủ. Bạn có thể kê đơn trước hoặc lưu tạm chỉ dẫn ngừng thuốc vào bản nháp cục bộ."
                style={{ marginBottom: theme.spacing.sm }}
              />
            ) : null}

            {isStopLocalDraft ? (
              <AlertBox
                testID="treatment-stop-local-draft-alert"
                tone="warn"
                title="Đã lưu nháp cục bộ"
                message="Chỉ dẫn ngừng thuốc đã được lưu nháp cục bộ trên thiết bị và cần đồng bộ lại khi kết nối ổn định."
                style={{ marginBottom: theme.spacing.sm }}
              />
            ) : null}

            {displayedStopInstructions.map((item, idx) => (
              <View
                key={item.chi_dan_id ?? `${item.thuoc_can_ngung}-${idx}`}
                style={[
                  styles.drugRow,
                  {
                    borderColor: theme.colors.border,
                    borderRadius: theme.radii.md,
                    backgroundColor: theme.colors.surface,
                  },
                ]}
              >
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: theme.colors.primary },
                  ]}
                />
                <View style={styles.drugBody}>
                  <Text
                    style={[
                      styles.drugName,
                      {
                        color: theme.colors.text,
                        fontFamily: theme.typography.fontFamily.extrabold,
                        fontWeight: theme.typography.fontWeight.extrabold,
                      },
                    ]}
                  >
                    {item.thuoc_can_ngung}
                  </Text>
                  <Text
                    style={[
                      styles.drugMeta,
                      {
                        color: theme.colors.textMuted,
                        fontFamily: theme.typography.fontFamily.regular,
                      },
                    ]}
                  >
                    {formatStopInstructionMeta(item)}
                  </Text>
                </View>
              </View>
            ))}

            <LargeButton
              testID="treatment-add-stop-med-button"
              label="+ Thêm thuốc cần ngừng"
              variant="surface"
              disabled={isEditBlocked}
              onPress={() => {
                setStopSheetError(null);
                setIsStopSheetOpen(true);
              }}
              style={{ marginTop: theme.spacing.xs }}
            />
          </>
        ) : null}
      </WarmCard>

      <LargeButton
        testID="treatment-next-photos-button"
        label="Tiếp: Ảnh tổn thương"
        variant="primary"
        onPress={handleGoToPhotos}
      />

      <DoctorDrugOrderSheet
        visible={isDrugSheetOpen}
        onClose={() => setIsDrugSheetOpen(false)}
        medicalRecordId={medicalRecordId}
        assignedDoctorId={resolvedAssignedDoctorId ?? undefined}
        initialGroup={selectedOtherGroup}
        medicines={medicinesQuery.data ?? []}
        disabled={isEditBlocked}
        onCreated={handlePrescriptionCreated}
      />

      <DoctorStopMedicationSheet
        visible={isStopSheetOpen}
        onClose={() => setIsStopSheetOpen(false)}
        onSubmit={handleSaveStopInstruction}
        isSubmitting={stopMutation.isPending}
        errorMessage={stopSheetError}
        disabled={isEditBlocked}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 11,
  },
  emptyNote: {
    fontSize: 13,
    lineHeight: 19,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  drugRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    padding: 13,
    marginBottom: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
    flexShrink: 0,
  },
  drugBody: {
    flex: 1,
  },
  drugName: {
    fontSize: 15,
    lineHeight: 20,
  },
  drugMeta: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
});
