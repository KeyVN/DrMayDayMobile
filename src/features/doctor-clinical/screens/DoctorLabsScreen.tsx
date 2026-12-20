import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ClinicalDraftRecord,
  ClinicalRecordType,
  ExamRecord,
  LabResultRecord,
  UpsertLabResultsPayload,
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
  KeyValueRow,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  SourceBadge,
  StateView,
  StatusBadge,
  ToastBanner,
  WarmCard,
} from '../../../core/ui';
import {
  clinicalQueryKeys,
  getLabRequests,
} from '../../clinical/api/clinicalRepository';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getDoctorCaseDetail,
} from '../../doctor/api/doctorCaseDetailRepository';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import {
  DOCTOR_CLINICAL_QUERY_KEYS,
  getLabResults,
  upsertLabResults,
} from '../api/clinicalCatalogRepository';
import {
  getDoctorClinicalErrorMessage,
  getExamsByRecord,
} from '../api/examRepository';
import {
  CLINICAL_STEPS,
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import {
  DoctorLabEntrySheet,
  type DoctorLabEntryFields,
} from '../components/DoctorLabEntrySheet';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorLabsScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorLabs'
>;

const ANTI_TPO_HIGH_THRESHOLD = 34;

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

const TRI_STATE_DISPLAY: Record<string, string> = {
  'Duong tinh': 'Dương tính',
  'Am tinh': 'Âm tính',
  'Chua lam': 'Chưa thực hiện',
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

function formatLabNumber(
  value: number | null | undefined,
  unit: string,
): string {
  if (value === null || value === undefined) {
    return 'Chưa có';
  }
  return unit ? `${value} ${unit}` : String(value);
}

function formatPairValues(
  first: number | null | undefined,
  second: number | null | undefined,
  unit: string,
): string {
  if (first == null && second == null) {
    return 'Chưa có';
  }
  return `${first ?? '—'} / ${second ?? '—'} ${unit}`;
}

function formatQualitativeResult(value: string | null | undefined): string {
  if (!value) {
    return 'Chưa có';
  }
  return TRI_STATE_DISPLAY[value] ?? value;
}

function preserveHisFields(
  source: Partial<LabResultRecord> | null | undefined,
): Partial<UpsertLabResultsPayload> {
  if (!source) {
    return {};
  }
  return {
    wbc: source.wbc ?? undefined,
    eo: source.eo ?? undefined,
    crp: source.crp ?? undefined,
    tsh: source.tsh ?? undefined,
    anti_tpo: source.anti_tpo ?? undefined,
    ige_toan_phan: source.ige_toan_phan ?? undefined,
    ft3: source.ft3 ?? undefined,
    ft4: source.ft4 ?? undefined,
    mau_lang_1h: source.mau_lang_1h ?? undefined,
    mau_lang_2h: source.mau_lang_2h ?? undefined,
    sieu_am_tuyen_giap: source.sieu_am_tuyen_giap ?? undefined,
    lym: source.lym ?? undefined,
    neu: source.neu ?? undefined,
    plt: source.plt ?? undefined,
    tryptase_cap: source.tryptase_cap ?? undefined,
    tryptase_nen: source.tryptase_nen ?? undefined,
  };
}

/**
 * Doctor Labs Screen (`#labs` in Warm Paper & Ink V3).
 * Separates HIS laboratory metrics from doctor-entered immunological tests,
 * connects `DoctorLabEntrySheet` (`labSheet`) to `upsertLabResults`, and supports CAP/MAN flows.
 */
export function DoctorLabsScreen({
  route,
  navigation,
}: DoctorLabsScreenProps): React.JSX.Element {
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
  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  const labResultsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.labResults(activeExamId ?? 'none'),
    enabled: Boolean(activeExamId),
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
  });

  const labRequestsQuery = useQuery({
    queryKey: clinicalQueryKeys.labRequests(medicalRecordId),
    queryFn: async () => {
      try {
        return await getLabRequests(medicalRecordId);
      } catch {
        return [];
      }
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

  const upsertLabMutation = useMutation({
    mutationFn: (payload: UpsertLabResultsPayload) => upsertLabResults(payload),
    onSuccess: saved => {
      setSheetError(null);
      setActionError(null);
      clinicalDraftStore.removePendingOp(medicalRecordId, 'labs:results');
      const remaining = clinicalDraftStore.getPendingOps(medicalRecordId);
      const synced = clinicalDraftStore.saveDraftSection(
        medicalRecordId,
        'labs',
        saved,
        { syncState: remaining.length > 0 ? 'local_draft' : 'synced' },
      );
      setDraftState(synced);
      setSheetVisible(false);
      setToastMessage('Đã lưu kết quả cận lâm sàng.');
      if (activeExamId) {
        queryClient.setQueryData(
          DOCTOR_CLINICAL_QUERY_KEYS.labResults(activeExamId),
          saved,
        );
      }
    },
    onError: (err, variables) => {
      const msg = getDoctorClinicalErrorMessage(err);
      setSheetError(msg);
      const opPayload: Record<string, unknown> = { ...variables };
      delete opPayload.record_id;
      delete opPayload.phien_kham_id;
      const errored = clinicalDraftStore.enqueuePendingOp(
        medicalRecordId,
        {
          opKey: 'labs:results',
          type: 'upsert_lab_results',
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
        testID="doctor-labs-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải dữ liệu cận lâm sàng..."
          testID="labs-loading"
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
        testID="doctor-labs-screen"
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
          testID="labs-error"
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
  const isEditBlocked = isLocked || isOtherDoctorAssigned;

  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  const draftLabs = draftState?.sections?.labs as
    | Partial<LabResultRecord>
    | undefined;
  const resolvedLab: Partial<LabResultRecord> | null =
    labResultsQuery.data ?? draftLabs ?? null;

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

  const handleOpenLabEntrySheet = () => {
    if (isEditBlocked) {
      return;
    }
    setSheetError(null);
    setSheetVisible(true);
  };

  const handleSubmitLabEntry = (fields: DoctorLabEntryFields) => {
    const mergedPayload: UpsertLabResultsPayload = {
      ...preserveHisFields(resolvedLab),
      ...fields,
      record_id: medicalRecordId,
      phien_kham_id: activeExamId ?? '',
    };

    const savedDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'labs',
      mergedPayload,
      { syncState: 'local_draft' },
    );
    setDraftState(savedDraft);

    if (isOffline) {
      const opPayload: Record<string, unknown> = { ...mergedPayload };
      delete opPayload.record_id;
      delete opPayload.phien_kham_id;
      const queued = clinicalDraftStore.enqueuePendingOp(medicalRecordId, {
        opKey: 'labs:results',
        type: 'upsert_lab_results',
        examId: activeExamId ?? null,
        payload: opPayload,
      });
      setDraftState(queued);
      setSheetVisible(false);
      setToastMessage('Đã lưu nháp CLS cục bộ (ngoại tuyến).');
      return;
    }

    if (!activeExamId) {
      setSheetError(
        'Chưa có phiên khám hiện hoạt — vui lòng tạo phiên khám trước khi gửi CLS.',
      );
      return;
    }

    upsertLabMutation.mutate(mergedPayload);
  };

  const handleOpenClinicalFlowLabRequest = () => {
    const clinicalParams = {
      medicalRecordId,
      assignedDoctorId: resolvedAssignedDoctorId ?? currentDoctorId ?? '',
      examId: activeExamId,
      patientId: resolvedPatientId || undefined,
    };
    const selfRoutes = navigation.getState?.()?.routeNames as
      | string[]
      | undefined;
    if (selfRoutes?.includes('LabRequest')) {
      (
        navigation as unknown as {
          navigate: (routeName: string, params: unknown) => void;
        }
      ).navigate('LabRequest', clinicalParams);
      return;
    }
    const rootNav = navigation.getParent?.()?.getParent?.() ?? navigation;
    (
      rootNav as {
        navigate: (routeName: string, params: unknown) => void;
      }
    ).navigate('ClinicalFlow', {
      screen: 'LabRequest',
      params: clinicalParams,
    });
  };

  const handleNextStep = () => {
    if (resolvedLab && !draftState?.sections?.labs) {
      const hasPending =
        clinicalDraftStore.getPendingOps(medicalRecordId).length > 0;
      const saved = clinicalDraftStore.saveDraftSection(
        medicalRecordId,
        'labs',
        resolvedLab,
        { syncState: isOffline || hasPending ? 'local_draft' : 'synced' },
      );
      setDraftState(saved);
    }
    navigation.navigate(
      recordType === 'CAP' ? 'DoctorDiagnosis' : 'DoctorCinduTest',
      forwardParams,
    );
  };

  const antiTpoValue = resolvedLab?.anti_tpo;
  const isAntiTpoElevated =
    antiTpoValue != null && antiTpoValue > ANTI_TPO_HIGH_THRESHOLD;
  const labRequests = labRequestsQuery.data ?? [];

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-labs-screen"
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
          Cận lâm sàng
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
          HIS + bác sĩ nhập
        </Text>
      </View>

      <PatientStrip
        testID="labs-patient-strip"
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
        testID="labs-step-nav"
        currentStep="DoctorLabs"
        completedSteps={completedSteps}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorLabs') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="labs-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="labs-action-error"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {labResultsQuery.isError ? (
        <ErrorBanner
          testID="labs-query-error"
          message={getDoctorClinicalErrorMessage(labResultsQuery.error)}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {!activeExamId ? (
        <AlertBox
          testID="labs-missing-exam-alert"
          tone="warn"
          title="Chưa có phiên khám hiện hoạt"
          message="Vui lòng tạo phiên khám tại Tổng quan bệnh án trước khi gửi kết quả cận lâm sàng lên hệ thống."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOtherDoctorAssigned && !isLocked ? (
        <AlertBox
          testID="labs-guard-1009"
          tone="red"
          title="Không có quyền chỉnh sửa (1009)"
          message="Chỉ bác sĩ phụ trách hồ sơ mới được phép cập nhật kết quả cận lâm sàng."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isLocked ? (
        <AlertBox
          testID="labs-guard-1010"
          tone="info"
          title="Hồ sơ đã khóa (1010)"
          message="Hồ sơ đã hoàn tất hoặc hủy, toàn bộ thao tác chỉnh sửa đã bị khóa."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {/* Block 1: HIS Results */}
      <SectionHeader
        testID="labs-his-header"
        title="Kết quả từ HIS"
        rightAccessory={<SourceBadge source="his" label="HIS" />}
        style={{ marginBottom: theme.spacing.sm }}
      />
      <WarmCard
        testID="labs-his-card"
        style={{ marginBottom: theme.spacing.md }}
      >
        <KeyValueRow
          label="WBC"
          value={formatLabNumber(resolvedLab?.wbc, 'G/L')}
        />
        <KeyValueRow
          label="EOS"
          value={formatLabNumber(resolvedLab?.eo, 'G/L')}
        />
        <KeyValueRow
          label="CRP"
          value={formatLabNumber(resolvedLab?.crp, 'mg/L')}
        />
        <KeyValueRow
          label="TSH"
          value={formatLabNumber(resolvedLab?.tsh, 'μU/mL')}
        />
        <KeyValueRow
          label="Anti-TPO (định lượng)"
          value={
            isAntiTpoElevated ? (
              <Text
                testID="labs-anti-tpo-elevated"
                style={[
                  styles.elevatedValue,
                  {
                    color: theme.colors.warning,
                    fontFamily: theme.typography.fontFamily.bold,
                    fontWeight: theme.typography.fontWeight.bold,
                  },
                ]}
              >
                {`${antiTpoValue} IU/mL ↑`}
              </Text>
            ) : (
              formatLabNumber(antiTpoValue, 'IU/mL')
            )
          }
        />
        <KeyValueRow
          label="IgE toàn phần"
          value={formatLabNumber(resolvedLab?.ige_toan_phan, 'IU/mL')}
        />
        <KeyValueRow
          label="FT3 / FT4"
          value={formatPairValues(resolvedLab?.ft3, resolvedLab?.ft4, 'pmol/L')}
        />
        <KeyValueRow
          label="Máu lắng 1h / 2h"
          value={formatPairValues(
            resolvedLab?.mau_lang_1h,
            resolvedLab?.mau_lang_2h,
            'mm',
          )}
        />
        <KeyValueRow
          label="Siêu âm tuyến giáp"
          value={resolvedLab?.sieu_am_tuyen_giap ?? 'Chưa có'}
          showDivider={recordType === 'CAP'}
        />

        {recordType === 'CAP' ? (
          <>
            <KeyValueRow
              label="LYM"
              value={formatLabNumber(resolvedLab?.lym, 'G/L')}
            />
            <KeyValueRow
              label="NEU"
              value={formatLabNumber(resolvedLab?.neu, 'G/L')}
            />
            <KeyValueRow
              label="PLT"
              value={formatLabNumber(resolvedLab?.plt, 'G/L')}
            />
            <KeyValueRow
              label="Tryptase cấp / nền"
              value={formatPairValues(
                resolvedLab?.tryptase_cap,
                resolvedLab?.tryptase_nen,
                'ng/mL',
              )}
            />
            <KeyValueRow
              label="NLR"
              value={formatLabNumber(resolvedLab?.nlr, '')}
            />
            <KeyValueRow
              label="PLR"
              value={formatLabNumber(resolvedLab?.plr, '')}
              showDivider={false}
            />
          </>
        ) : null}
      </WarmCard>

      {/* Block 2: Doctor-entered Specific Tests */}
      <SectionHeader
        testID="labs-doctor-header"
        title="Xét nghiệm đặc hiệu"
        rightAccessory={<StatusBadge label="BS nhập" tone="teal" />}
        style={{ marginBottom: theme.spacing.sm }}
      />
      <WarmCard
        testID="labs-doctor-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <KeyValueRow
          label="ASST"
          value={formatQualitativeResult(resolvedLab?.test_huyet_thanh_tu_than)}
        />
        <KeyValueRow
          label="Đường kính ASST"
          value={formatLabNumber(resolvedLab?.asst_duong_kinh_mm, 'mm')}
        />
        <KeyValueRow
          label="BAT"
          value={formatQualitativeResult(resolvedLab?.bat_ket_qua)}
        />
        <KeyValueRow
          label="IgE kháng TPO (định tính)"
          value={formatQualitativeResult(resolvedLab?.ige_khang_tpo_ket_qua)}
        />
        <KeyValueRow
          label="IgE kháng IL-24"
          value={formatQualitativeResult(resolvedLab?.ige_khang_il24_ket_qua)}
        />
        <KeyValueRow
          label="ANA Hep2"
          value={formatQualitativeResult(resolvedLab?.ana_hep2)}
        />
        <KeyValueRow
          label="XN khác"
          value={resolvedLab?.xet_nghiem_khac ?? 'Chưa có'}
        />
        <KeyValueRow
          label="Ghi chú CLS khác"
          value={resolvedLab?.can_lam_sang_khac_ghi_chu ?? 'Chưa có'}
          showDivider={false}
        />
      </WarmCard>

      <LargeButton
        testID="labs-open-entry-sheet-button"
        label="+ Thêm kết quả bác sĩ nhập"
        variant="surface"
        disabled={isEditBlocked}
        onPress={handleOpenLabEntrySheet}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <AlertBox
        testID="labs-anti-tpo-distinction-alert"
        tone="info"
        title="Phân biệt Anti-TPO (HIS) & IgE kháng TPO (BS nhập)"
        message="Anti-TPO trong khối HIS là chỉ số định lượng (IU/mL); IgE kháng TPO trong khối bác sĩ nhập là xét nghiệm định tính (Dương tính / Âm tính / Chưa làm)."
        style={{ marginBottom: theme.spacing.sm }}
      />

      {/* Supplementary Legacy Lab Requests */}
      {labRequests.length > 0 ? (
        <WarmCard
          testID="labs-legacy-requests-card"
          variant="subtle"
          style={{ marginBottom: theme.spacing.sm }}
        >
          <Text
            style={[
              styles.subCardTitle,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              },
            ]}
          >
            Phiếu chỉ định XN truyền thống ({labRequests.length})
          </Text>
          {labRequests
            .flatMap(req => req.items)
            .map((item, idx, arr) => (
              <KeyValueRow
                key={item.id}
                label={item.test_name}
                value={item.result_value ?? 'Chờ kết quả'}
                showDivider={idx < arr.length - 1}
              />
            ))}
        </WarmCard>
      ) : null}

      <LargeButton
        testID="labs-open-lab-request-button"
        label="Chỉ định XN (ClinicalFlow)"
        variant="surface"
        size="compact"
        disabled={isOffline}
        onPress={handleOpenClinicalFlowLabRequest}
        style={{ marginBottom: theme.spacing.md }}
      />

      <LargeButton
        testID="labs-next-step-button"
        label={recordType === 'CAP' ? 'Tiếp: Chẩn đoán' : 'Tiếp: Test CIndU'}
        variant="primary"
        onPress={handleNextStep}
      />

      <DoctorLabEntrySheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        recordType={recordType}
        initialLabResult={resolvedLab}
        isOffline={isOffline}
        isSubmitting={upsertLabMutation.isPending}
        submitError={sheetError}
        onSubmit={handleSubmitLabEntry}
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
  elevatedValue: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'right',
  },
  subCardTitle: {
    fontSize: 14,
    lineHeight: 19,
    marginBottom: 6,
  },
});
