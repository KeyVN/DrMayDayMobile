import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MEDICATION_ADHERENCE_REGULAR,
  NON_ADHERENCE_REASON_OTHER,
} from '../../../contracts/preVisitReport.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  ErrorBanner,
  FilterChip,
  FormField,
  KeyValueRow,
  LargeButton,
  OfflineBanner,
  ScreenContainer,
  StateView,
  StatusBadge,
  WarmCard,
  formatDisplayDate,
} from '../../../core/ui';
import {
  MEDICATION_ADHERENCE_OPTIONS,
  NON_ADHERENCE_REASON_OPTIONS,
  TREATMENT_RESPONSE_OPTIONS,
  getPreVisitReportErrorMessage,
  isPreVisitReportLockedError,
  isPreVisitReportNotFoundError,
  preVisitReportRepository,
  type PreVisitReportResponse,
} from '../api/preVisitReportRepository';
import { PreVisitPhotoTimelineCard } from '../components/PreVisitPhotoTimelineCard';

export type PreVisitReportScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'PreVisitReport'
>;

export const PRE_VISIT_REPORT_QUERY_KEY = (examId: string) =>
  ['pre-visit-report', examId] as const;

export const SIDE_EFFECT_CHIP_OPTIONS = [
  { value: 'sleepiness', label: 'Buồn ngủ' },
  { value: 'dry_mouth', label: 'Khô miệng' },
  { value: 'headache', label: 'Đau đầu' },
  { value: 'weight_gain', label: 'Tăng cân' },
  { value: 'other', label: 'Khác' },
] as const;

export const PREVISIT_REASSURANCE_MESSAGE =
  'Trả lời thật giúp bác sĩ điều chỉnh phác đồ đúng — không ai đánh giá bạn.';

const SIDE_EFFECT_SEPARATOR = ' — ';

export function parseSideEffectsDescription(
  description: string | null | undefined,
): { selectedLabels: string[]; note: string } {
  const raw = (description ?? '').trim();
  if (!raw) {
    return { selectedLabels: [], note: '' };
  }

  const labelByLower = new Map<string, string>(
    SIDE_EFFECT_CHIP_OPTIONS.map(option => [
      option.label.toLowerCase(),
      option.label,
    ]),
  );

  const separatorIndex = raw.indexOf(SIDE_EFFECT_SEPARATOR);
  const head = separatorIndex >= 0 ? raw.slice(0, separatorIndex) : raw;
  const tail =
    separatorIndex >= 0
      ? raw.slice(separatorIndex + SIDE_EFFECT_SEPARATOR.length).trim()
      : '';

  const selectedSet = new Set<string>();
  const unmatchedParts: string[] = [];

  for (const part of head.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const matched = labelByLower.get(trimmed.toLowerCase());
    if (matched) {
      selectedSet.add(matched);
    } else {
      unmatchedParts.push(trimmed);
    }
  }

  const noteParts = [...unmatchedParts];
  if (tail) {
    noteParts.push(tail);
  }

  const selectedLabels = SIDE_EFFECT_CHIP_OPTIONS.filter(option =>
    selectedSet.has(option.label),
  ).map(option => option.label);

  return {
    selectedLabels,
    note: noteParts.join(', '),
  };
}

export function composeSideEffectsDescription(
  selectedLabels: readonly string[],
  note: string,
): string {
  const selectedSet = new Set(selectedLabels);
  const orderedLabels = SIDE_EFFECT_CHIP_OPTIONS.filter(option =>
    selectedSet.has(option.label),
  ).map(option => option.label);
  const trimmedNote = note.trim();

  if (orderedLabels.length > 0 && trimmedNote) {
    return `${orderedLabels.join(', ')}${SIDE_EFFECT_SEPARATOR}${trimmedNote}`;
  }
  if (orderedLabels.length > 0) {
    return orderedLabels.join(', ');
  }
  return trimmedNote;
}

export function PreVisitReportScreen({
  route,
}: PreVisitReportScreenProps): React.JSX.Element {
  const theme = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const queryClient = useQueryClient();
  const {
    examId,
    medicalRecordId,
    followUpDate: routeFollowUpDate,
  } = route.params;
  const { isOffline } = useNetworkStatus();

  const [medicationAdherence, setMedicationAdherence] = useState<string>('');
  const [nonAdherenceReasons, setNonAdherenceReasons] = useState<string[]>([]);
  const [nonAdherenceOtherReason, setNonAdherenceOtherReason] = useState('');
  const [hasSideEffects, setHasSideEffects] = useState(false);
  const [sideEffectsDescription, setSideEffectsDescription] = useState('');
  const [treatmentResponse, setTreatmentResponse] = useState<string>('');
  const [questionForDoctor, setQuestionForDoctor] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverLocked, setServerLocked] = useState(false);
  const [hasHydratedForm, setHasHydratedForm] = useState(false);

  const reportQuery = useQuery<PreVisitReportResponse | null>({
    queryKey: PRE_VISIT_REPORT_QUERY_KEY(examId),
    queryFn: async () => {
      try {
        return await preVisitReportRepository.getPreVisitReport(examId);
      } catch (err) {
        if (isPreVisitReportNotFoundError(err)) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
  });

  useEffect(() => {
    if (reportQuery.isSuccess && !hasHydratedForm) {
      const existing = reportQuery.data;
      if (existing) {
        setMedicationAdherence(existing.medication_adherence);
        setNonAdherenceReasons(existing.non_adherence_reasons ?? []);
        setNonAdherenceOtherReason(existing.non_adherence_other_reason ?? '');
        setHasSideEffects(Boolean(existing.has_side_effects));
        setSideEffectsDescription(existing.side_effects_description ?? '');
        setTreatmentResponse(existing.treatment_response);
        setQuestionForDoctor(existing.question_for_doctor ?? '');
        setServerLocked(Boolean(existing.locked));
      }
      setHasHydratedForm(true);
    }
  }, [reportQuery.isSuccess, reportQuery.data, hasHydratedForm]);

  const upsertMutation = useMutation({
    mutationFn: () =>
      preVisitReportRepository.upsertPreVisitReport(examId, {
        medication_adherence: medicationAdherence,
        non_adherence_reasons:
          medicationAdherence !== MEDICATION_ADHERENCE_REGULAR
            ? nonAdherenceReasons
            : [],
        non_adherence_other_reason:
          medicationAdherence !== MEDICATION_ADHERENCE_REGULAR
            ? nonAdherenceOtherReason.trim() || null
            : null,
        has_side_effects: hasSideEffects,
        side_effects_description: hasSideEffects
          ? sideEffectsDescription.trim() || null
          : null,
        treatment_response: treatmentResponse,
        question_for_doctor: questionForDoctor.trim() || null,
      }),
    onSuccess: saved => {
      setActionError(null);
      setValidationError(null);
      setSuccessMessage('Đã lưu báo cáo trước tái khám thành công.');
      setServerLocked(Boolean(saved.locked));
      queryClient.setQueryData(PRE_VISIT_REPORT_QUERY_KEY(examId), saved);
    },
    onError: err => {
      setSuccessMessage(null);
      if (isPreVisitReportLockedError(err)) {
        setServerLocked(true);
        setValidationError(null);
        setActionError(null);
        return;
      }
      setActionError(getPreVisitReportErrorMessage(err));
    },
  });

  const existingReport = reportQuery.data ?? null;
  const isLocked = Boolean(existingReport?.locked || serverLocked);
  const isReadOnly = isLocked || isOffline;
  const displayFollowUpDate = formatDisplayDate(
    existingReport?.follow_up_date ?? routeFollowUpDate,
  );
  const showNonAdherenceSection =
    Boolean(medicationAdherence) &&
    medicationAdherence !== MEDICATION_ADHERENCE_REGULAR;

  const selectedSideEffectLabels = useMemo(
    () => parseSideEffectsDescription(sideEffectsDescription).selectedLabels,
    [sideEffectsDescription],
  );

  const toggleSideEffectChip = (label: string) => {
    if (isReadOnly) {
      return;
    }
    const parsed = parseSideEffectsDescription(sideEffectsDescription);
    const nextLabels = parsed.selectedLabels.includes(label)
      ? parsed.selectedLabels.filter(item => item !== label)
      : [...parsed.selectedLabels, label];
    setSideEffectsDescription(
      composeSideEffectsDescription(nextLabels, parsed.note),
    );
  };

  const toggleNonAdherenceReason = (value: string) => {
    if (isReadOnly) {
      return;
    }
    setNonAdherenceReasons(prev =>
      prev.includes(value)
        ? prev.filter(item => item !== value)
        : [...prev, value],
    );
  };

  const handleSubmit = () => {
    setActionError(null);
    setSuccessMessage(null);

    if (isOffline) {
      setValidationError(
        'Đang ngoại tuyến — không thể gửi báo cáo trước tái khám khi mất kết nối mạng.',
      );
      return;
    }
    if (isLocked) {
      setValidationError(
        'Báo cáo trước tái khám đã bị khóa vì bác sĩ đã mở phiên tái khám.',
      );
      return;
    }
    if (!medicationAdherence) {
      setValidationError('Vui lòng chọn mức độ tuân thủ thuốc.');
      return;
    }
    if (
      medicationAdherence !== MEDICATION_ADHERENCE_REGULAR &&
      nonAdherenceReasons.length === 0
    ) {
      setValidationError('Vui lòng chọn ít nhất 1 lý do chưa dùng thuốc đều.');
      return;
    }
    if (
      medicationAdherence !== MEDICATION_ADHERENCE_REGULAR &&
      nonAdherenceReasons.includes(NON_ADHERENCE_REASON_OTHER) &&
      !nonAdherenceOtherReason.trim()
    ) {
      setValidationError('Vui lòng ghi rõ lý do khác.');
      return;
    }
    if (!treatmentResponse) {
      setValidationError('Vui lòng chọn mức độ đáp ứng điều trị.');
      return;
    }
    if (hasSideEffects && !sideEffectsDescription.trim()) {
      setValidationError('Vui lòng mô tả tác dụng phụ bạn đã gặp.');
      return;
    }

    setValidationError(null);
    upsertMutation.mutate();
  };

  if (reportQuery.isLoading) {
    return (
      <ScreenContainer
        testID="previsit-report-screen"
        edges={['left', 'right']}
        isOffline={isOffline}
        showOfflineBanner
      >
        <StateView
          testID="previsit-report-loading"
          status="loading"
          loadingMessage="Đang tải báo cáo trước tái khám..."
        />
      </ScreenContainer>
    );
  }

  if (reportQuery.isError) {
    return (
      <ScreenContainer
        testID="previsit-report-screen"
        edges={['left', 'right']}
        isOffline={isOffline}
        showOfflineBanner
      >
        <StateView
          testID="previsit-report-error"
          status="error"
          errorMessage={getPreVisitReportErrorMessage(reportQuery.error)}
          onRetry={() => {
            reportQuery.refetch().catch(() => undefined);
          }}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      testID="previsit-report-screen"
      edges={['left', 'right']}
      scrollable
      isOffline={isOffline}
      showOfflineBanner={false}
    >
      <OfflineBanner
        testID="previsit-offline-banner"
        isOffline={isOffline}
        style={dynamicStyles.sectionSpacing}
      />

      <WarmCard
        testID="previsit-summary-card"
        accentColor={isLocked ? theme.colors.warning : theme.colors.primary}
        style={dynamicStyles.sectionSpacing}
      >
        <View style={[styles.headerRow, dynamicStyles.headerRowGap]}>
          <View style={[styles.titleWithIcon, dynamicStyles.titleRowGap]}>
            <AppIcon
              name="calendar"
              size={theme.icon.md}
              color={isLocked ? theme.colors.warning : theme.colors.primary}
            />
            <Text style={dynamicStyles.summaryTitle}>
              Báo cáo trước tái khám (B.9)
            </Text>
          </View>
          <StatusBadge
            testID="previsit-status-badge"
            label={
              isLocked ? 'Đã khóa' : existingReport ? 'Đã gửi' : 'Chưa gửi'
            }
            tone={isLocked ? 'warning' : existingReport ? 'success' : 'neutral'}
          />
        </View>

        <View style={dynamicStyles.kvGroup}>
          <KeyValueRow label="Mã lượt khám" value={examId} />
          <KeyValueRow
            label="Ngày hẹn tái khám"
            value={displayFollowUpDate || 'Chưa cập nhật'}
            showDivider={false}
          />
        </View>
      </WarmCard>

      {isLocked ? (
        <AlertBox
          testID="previsit-locked-banner"
          tone="warn"
          message="Báo cáo trước tái khám đã bị khóa vì bác sĩ đã mở phiên tái khám. Bạn chỉ có thể xem lại nội dung đã gửi."
          style={dynamicStyles.sectionSpacing}
        />
      ) : null}

      <ErrorBanner
        testID="previsit-error-banner"
        message={isLocked ? null : validationError ?? actionError}
        style={dynamicStyles.sectionSpacing}
      />

      {successMessage ? (
        <AlertBox
          testID="previsit-success-banner"
          tone="success"
          message={successMessage}
          style={dynamicStyles.sectionSpacing}
        />
      ) : null}

      <WarmCard
        testID="previsit-adherence-card"
        style={dynamicStyles.sectionSpacing}
      >
        <Text style={dynamicStyles.cardTitle}>
          1. Mức độ tuân thủ dùng thuốc *
        </Text>
        <AlertBox
          testID="previsit-reassurance-box"
          tone="info"
          message={PREVISIT_REASSURANCE_MESSAGE}
          style={dynamicStyles.reassuranceBox}
        />
        <View style={[styles.chipWrap, dynamicStyles.chipGroup]}>
          {MEDICATION_ADHERENCE_OPTIONS.map(option => (
            <FilterChip
              key={option.value}
              testID={`adherence-option-${option.value}`}
              label={option.label}
              tone="teal"
              selected={medicationAdherence === option.value}
              disabled={isReadOnly}
              onPress={() => {
                setMedicationAdherence(option.value);
                if (option.value === MEDICATION_ADHERENCE_REGULAR) {
                  setNonAdherenceReasons([]);
                  setNonAdherenceOtherReason('');
                }
              }}
            />
          ))}
        </View>

        {showNonAdherenceSection ? (
          <View
            testID="previsit-non-adherence-section"
            style={dynamicStyles.nonAdherenceSection}
          >
            <Text style={dynamicStyles.fieldLabel}>
              Lý do chưa dùng thuốc đều (có thể chọn nhiều)
            </Text>
            <View style={[styles.chipWrap, dynamicStyles.subChipGroup]}>
              {NON_ADHERENCE_REASON_OPTIONS.map(option => (
                <FilterChip
                  key={option.value}
                  testID={`non-adherence-reason-${option.value}`}
                  label={option.label}
                  tone="ink"
                  selected={nonAdherenceReasons.includes(option.value)}
                  disabled={isReadOnly}
                  onPress={() => toggleNonAdherenceReason(option.value)}
                />
              ))}
            </View>

            <FormField
              testID="non-adherence-other-input"
              label="Ghi chú lý do khác"
              placeholder="Nhập thêm lý do (nếu có)"
              value={nonAdherenceOtherReason}
              onChangeText={setNonAdherenceOtherReason}
              editable={!isReadOnly}
              multiline
              containerStyle={dynamicStyles.fieldContainerTopSm}
            />
          </View>
        ) : null}
      </WarmCard>

      <WarmCard
        testID="previsit-side-effects-card"
        style={dynamicStyles.sectionSpacing}
      >
        <View style={styles.switchRow}>
          <View style={styles.switchLabelWrap}>
            <Text style={dynamicStyles.cardTitle}>
              2. Có gặp tác dụng phụ không?
            </Text>
            <Text style={dynamicStyles.switchSubtitle}>
              Bật nếu bạn thấy buồn ngủ, chóng mặt, đau dạ dày hoặc triệu chứng
              bất thường.
            </Text>
          </View>
          <Switch
            testID="previsit-side-effects-switch"
            value={hasSideEffects}
            disabled={isReadOnly}
            onValueChange={value => {
              setHasSideEffects(value);
              if (!value) {
                setSideEffectsDescription('');
              }
            }}
            accessibilityLabel="Có gặp tác dụng phụ không"
          />
        </View>

        {hasSideEffects ? (
          <View style={dynamicStyles.sideEffectsDetails}>
            <Text style={dynamicStyles.sideEffectsChipLabel}>
              Chọn nhanh tác dụng phụ (có thể chọn nhiều)
            </Text>
            <View style={dynamicStyles.sideEffectsChipWrap}>
              {SIDE_EFFECT_CHIP_OPTIONS.map(option => (
                <FilterChip
                  key={option.value}
                  testID={`side-effect-chip-${option.value}`}
                  label={option.label}
                  tone="ink"
                  selected={selectedSideEffectLabels.includes(option.label)}
                  disabled={isReadOnly}
                  onPress={() => toggleSideEffectChip(option.label)}
                />
              ))}
            </View>
            <FormField
              testID="side-effects-description-input"
              label="Mô tả tác dụng phụ"
              required
              placeholder="Ví dụ: Buồn ngủ nhẹ sau khi uống thuốc sáng..."
              value={sideEffectsDescription}
              onChangeText={setSideEffectsDescription}
              editable={!isReadOnly}
              multiline
              containerStyle={dynamicStyles.sideEffectsInputContainer}
            />
          </View>
        ) : null}
      </WarmCard>

      <WarmCard
        testID="previsit-response-card"
        style={dynamicStyles.sectionSpacing}
      >
        <Text style={dynamicStyles.cardTitle}>
          3. Mức độ đáp ứng điều trị *
        </Text>
        <View style={[styles.chipWrap, dynamicStyles.chipGroup]}>
          {TREATMENT_RESPONSE_OPTIONS.map(option => (
            <FilterChip
              key={option.value}
              testID={`response-option-${option.value}`}
              label={option.label}
              tone="teal"
              selected={treatmentResponse === option.value}
              disabled={isReadOnly}
              onPress={() => setTreatmentResponse(option.value)}
            />
          ))}
        </View>

        <FormField
          testID="question-for-doctor-input"
          label="4. Câu hỏi gửi bác sĩ"
          placeholder="Nhập điều bạn muốn trao đổi trong lần tái khám tới..."
          value={questionForDoctor}
          onChangeText={setQuestionForDoctor}
          editable={!isReadOnly}
          multiline
          containerStyle={dynamicStyles.fieldContainerTopMd}
        />
      </WarmCard>

      <PreVisitPhotoTimelineCard
        medicalRecordId={existingReport?.record_id || medicalRecordId}
        isOffline={isOffline}
        readOnly={isLocked}
      />

      <LargeButton
        testID="previsit-submit-btn"
        label={
          isLocked
            ? 'Báo cáo đã bị khóa'
            : existingReport
            ? 'Cập nhật báo cáo trước tái khám'
            : 'Gửi báo cáo trước tái khám'
        }
        variant="primary"
        loading={upsertMutation.isPending}
        disabled={isReadOnly}
        onPress={handleSubmit}
        style={dynamicStyles.submitButton}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchLabelWrap: {
    flex: 1,
  },
});

function createDynamicStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    sectionSpacing: {
      marginBottom: theme.spacing.sm,
    },
    headerRowGap: {
      gap: theme.spacing.sm,
    },
    titleRowGap: {
      gap: theme.spacing.xs,
    },
    summaryTitle: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    kvGroup: {
      marginTop: theme.spacing.xs,
    },
    cardTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    chipGroup: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
      paddingVertical: 2,
    },
    subChipGroup: {
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
      paddingVertical: 2,
    },
    nonAdherenceSection: {
      marginTop: theme.spacing.md,
    },
    fieldLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
    fieldContainerTopSm: {
      marginTop: theme.spacing.sm,
    },
    fieldContainerTopMd: {
      marginTop: theme.spacing.md,
    },
    switchSubtitle: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
    reassuranceBox: {
      marginTop: theme.spacing.sm,
    },
    sideEffectsDetails: {
      marginTop: theme.spacing.sm,
    },
    sideEffectsChipLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
    sideEffectsChipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
      paddingVertical: 2,
    },
    sideEffectsInputContainer: {
      marginTop: theme.spacing.sm,
    },
    submitButton: {
      marginBottom: theme.spacing.lg,
    },
  });
}
