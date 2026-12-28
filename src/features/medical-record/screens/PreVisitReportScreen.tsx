import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MEDICATION_ADHERENCE_REGULAR,
  NON_ADHERENCE_REASON_OTHER,
} from '../../../contracts/preVisitReport.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import {
  ErrorBanner,
  OfflineBanner,
  StateView,
  formatDisplayDate,
} from '../../../core/ui';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideNoteCallout,
  SlideOptionCard,
  SlidePillBadge,
} from '../../patient-screening/ui';
import {
  getPreVisitReportErrorMessage,
  isPreVisitReportLockedError,
  isPreVisitReportNotFoundError,
  preVisitReportRepository,
  type PreVisitReportResponse,
} from '../api/preVisitReportRepository';
import {
  PREVISIT_PHOTO_TIMELINE_QUERY_KEY,
  PreVisitPhotoTimelineCard,
  fetchEpisodePhotoGroups,
} from '../components/PreVisitPhotoTimelineCard';

export type PreVisitReportScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'PreVisitReport'
>;

export const PRE_VISIT_REPORT_QUERY_KEY = (examId: string) =>
  ['pre-visit-report', examId] as const;

export const MEDICATION_ADHERENCE_NOT_PRESCRIBED = 'khong_ke_thuoc';

const SLIDE_ADHERENCE_OPTIONS = [
  { value: 'dung_deu', label: 'Dùng đều đặn đúng như đơn' },
  { value: 'dung_khong_deu', label: 'Có dùng nhưng không đều đặn' },
  { value: 'tu_dung_thuoc', label: 'Đã tự dừng thuốc giữa chừng' },
  {
    value: MEDICATION_ADHERENCE_NOT_PRESCRIBED,
    label: 'Lần trước không được kê thuốc',
  },
] as const;

const SLIDE_NON_ADHERENCE_REASON_OPTIONS = [
  { value: 'quen_uong', label: 'Quên uống' },
  { value: 'tu_giam_khi_do', label: 'Thấy đỡ nên tự giảm' },
  { value: 'tac_dung_phu', label: 'Tác dụng phụ' },
  { value: 'dung_khong_do', label: 'Dùng mà không đỡ' },
  { value: 'khong_mua_duoc', label: 'Không mua được' },
  { value: 'khac', label: 'Khác' },
] as const;

const SLIDE_TREATMENT_RESPONSE_OPTIONS = [
  { value: 'het_trieu_chung', label: 'Hết hẳn triệu chứng' },
  { value: 'do_nhieu', label: 'Đỡ nhiều' },
  { value: 'do_mot_phan', label: 'Đỡ một phần' },
  { value: 'khong_do', label: 'Không đỡ' },
  { value: 'nang_hon', label: 'Nặng hơn trước' },
] as const;

export const SIDE_EFFECT_CHIP_OPTIONS = [
  { value: 'sleepiness', label: 'Buồn ngủ', chipLabel: 'Buồn ngủ' },
  { value: 'dry_mouth', label: 'Khô miệng', chipLabel: 'Khô miệng' },
  { value: 'headache', label: 'Đau đầu', chipLabel: 'Đau đầu' },
  { value: 'weight_gain', label: 'Tăng cân', chipLabel: 'Tăng cân' },
  { value: 'other', label: 'Khác', chipLabel: 'Khác (ghi rõ)' },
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

type PreVisitStep = 0 | 1 | 2;

function requiresNonAdherenceReason(adherence: string): boolean {
  return (
    Boolean(adherence) &&
    adherence !== MEDICATION_ADHERENCE_REGULAR &&
    adherence !== MEDICATION_ADHERENCE_NOT_PRESCRIBED
  );
}

/**
 * Slide 15 (B.9a -> B.9b -> B.10): Ink-toned 3-step pre-visit report flow
 * preserving full `preVisitReportRepository` API, side-effect chip sync,
 * lock handling (1005), and embedded B.10 photo timeline.
 */
export function PreVisitReportScreen({
  navigation,
  route,
}: PreVisitReportScreenProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const {
    examId,
    medicalRecordId,
    followUpDate: routeFollowUpDate,
  } = route.params;
  const { isOffline } = useNetworkStatus();

  const [step, setStep] = useState<PreVisitStep>(0);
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
    if (isOffline) {
      return;
    }
    queryClient
      .prefetchQuery({
        queryKey: PREVISIT_PHOTO_TIMELINE_QUERY_KEY(medicalRecordId, 3),
        queryFn: () => fetchEpisodePhotoGroups(medicalRecordId, 3),
        staleTime: 60_000,
      })
      .catch(() => undefined);
  }, [isOffline, medicalRecordId, queryClient]);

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
    mutationFn: () => {
      const needsReasons = requiresNonAdherenceReason(medicationAdherence);
      return preVisitReportRepository.upsertPreVisitReport(examId, {
        medication_adherence: medicationAdherence,
        non_adherence_reasons: needsReasons ? nonAdherenceReasons : [],
        non_adherence_other_reason: needsReasons
          ? nonAdherenceOtherReason.trim() || null
          : null,
        has_side_effects: hasSideEffects,
        side_effects_description: hasSideEffects
          ? sideEffectsDescription.trim() || null
          : null,
        treatment_response: treatmentResponse,
        question_for_doctor: questionForDoctor.trim() || null,
      });
    },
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
    requiresNonAdherenceReason(medicationAdherence);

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

  const validateStep0 = (): string | null => {
    if (!medicationAdherence) {
      return 'Vui lòng chọn mức độ tuân thủ thuốc.';
    }
    if (
      requiresNonAdherenceReason(medicationAdherence) &&
      nonAdherenceReasons.length === 0
    ) {
      return 'Vui lòng chọn ít nhất 1 lý do chưa dùng thuốc đều.';
    }
    if (
      requiresNonAdherenceReason(medicationAdherence) &&
      nonAdherenceReasons.includes(NON_ADHERENCE_REASON_OTHER) &&
      !nonAdherenceOtherReason.trim()
    ) {
      return 'Vui lòng ghi rõ lý do khác.';
    }
    return null;
  };

  const validateStep1 = (): string | null => {
    if (hasSideEffects && !sideEffectsDescription.trim()) {
      return 'Vui lòng mô tả tác dụng phụ bạn đã gặp.';
    }
    if (!treatmentResponse) {
      return 'Vui lòng chọn mức độ đáp ứng điều trị.';
    }
    return null;
  };

  const handleNextStep = () => {
    setActionError(null);
    setSuccessMessage(null);

    if (step === 0) {
      if (!isReadOnly) {
        const err = validateStep0();
        if (err) {
          setValidationError(err);
          return;
        }
      }
      setValidationError(null);
      setStep(1);
      return;
    }

    if (step === 1) {
      if (!isReadOnly) {
        const err = validateStep1();
        if (err) {
          setValidationError(err);
          return;
        }
      }
      setValidationError(null);
      setStep(2);
    }
  };

  const handleBack = () => {
    setValidationError(null);
    if (step > 0) {
      setStep(prev => (prev - 1) as PreVisitStep);
      return;
    }
    navigation?.goBack?.();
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

    const step0Error = validateStep0();
    if (step0Error) {
      setStep(0);
      setValidationError(step0Error);
      return;
    }

    const step1Error = validateStep1();
    if (step1Error) {
      setStep(1);
      setValidationError(step1Error);
      return;
    }

    setValidationError(null);
    upsertMutation.mutate();
  };

  if (reportQuery.isLoading) {
    return (
      <SlideFlowShell
        testID="previsit-report-screen"
        tone="ink"
        eyebrow="B.9 TUÂN THỦ ĐIỀU TRỊ"
        badges={<SlidePillBadge label="MỚI" variant="new" />}
        scrollable={false}
      >
        <OfflineBanner
          testID="previsit-offline-banner"
          isOffline={isOffline}
          style={styles.bannerSpacing}
        />
        <StateView
          testID="previsit-report-loading"
          status="loading"
          loadingMessage="Đang tải báo cáo trước tái khám..."
        />
      </SlideFlowShell>
    );
  }

  if (reportQuery.isError) {
    return (
      <SlideFlowShell
        testID="previsit-report-screen"
        tone="ink"
        eyebrow="B.9 TUÂN THỦ ĐIỀU TRỊ"
        badges={<SlidePillBadge label="MỚI" variant="new" />}
        scrollable={false}
      >
        <OfflineBanner
          testID="previsit-offline-banner"
          isOffline={isOffline}
          style={styles.bannerSpacing}
        />
        <StateView
          testID="previsit-report-error"
          status="error"
          errorMessage={getPreVisitReportErrorMessage(reportQuery.error)}
          onRetry={() => {
            reportQuery.refetch().catch(() => undefined);
          }}
        />
      </SlideFlowShell>
    );
  }

  const eyebrowText =
    step === 0
      ? 'B.9 TUÂN THỦ ĐIỀU TRỊ'
      : step === 1
      ? 'B.9 TÁC DỤNG PHỤ & ĐÁP ỨNG'
      : 'B.10 THƯ VIỆN ẢNH THEO DÕI';

  const screenTitle =
    step === 0
      ? 'Từ lần khám trước, bạn dùng thuốc thế nào?'
      : step === 1
      ? 'Bạn có gặp tác dụng phụ nào không?'
      : 'Ảnh tổn thương qua từng lần khám';

  const statusBadgeVariant = isLocked
    ? 'draft'
    : existingReport
    ? 'auto'
    : 'neutral';
  const statusBadgeLabel = isLocked
    ? 'Đã khóa'
    : existingReport
    ? 'Đã gửi'
    : 'Chưa gửi';

  const showNewBadge = step === 0 || step === 2;
  const progressValue = (step + 1) / 3;

  return (
    <SlideFlowShell
      testID="previsit-report-screen"
      tone="ink"
      progress={progressValue}
      eyebrow={eyebrowText}
      badges={
        showNewBadge ? <SlidePillBadge label="MỚI" variant="new" /> : undefined
      }
      title={screenTitle}
      onBack={step === 1 ? handleBack : undefined}
      footerSplitBack={step === 1}
      primaryLabel={step < 2 ? 'Tiếp tục' : undefined}
      onPrimaryPress={step < 2 ? handleNextStep : undefined}
      footerExtra={
        step === 2 ? (
          <View style={styles.footerActionRow}>
            <Pressable
              testID="previsit-report-screen-back-btn"
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              onPress={handleBack}
              style={({ pressed }) => [
                styles.splitBackButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.backArrowText}>←</Text>
            </Pressable>
            <Pressable
              testID="previsit-submit-btn"
              accessibilityRole="button"
              accessibilityState={{
                disabled: isReadOnly || upsertMutation.isPending,
                busy: upsertMutation.isPending,
              }}
              disabled={isReadOnly || upsertMutation.isPending}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.footerPrimaryButton,
                isReadOnly || upsertMutation.isPending
                  ? styles.footerPrimaryDisabled
                  : null,
                pressed && !(isReadOnly || upsertMutation.isPending)
                  ? styles.pressed
                  : null,
              ]}
            >
              {upsertMutation.isPending ? (
                <ActivityIndicator color={SLIDE_COLORS.onSolid} />
              ) : (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.footerPrimaryLabel,
                    isReadOnly ? styles.footerPrimaryLabelDisabled : null,
                  ]}
                >
                  {isLocked ? 'Báo cáo đã bị khóa' : 'Gửi cho bác sĩ'}
                </Text>
              )}
            </Pressable>
          </View>
        ) : undefined
      }
    >
      <OfflineBanner
        testID="previsit-offline-banner"
        isOffline={isOffline}
        style={styles.bannerSpacing}
      />

      <View testID="previsit-summary-card" style={styles.metaStrip}>
        <Text numberOfLines={1} style={styles.metaStripText}>
          {`Ngày hẹn: ${displayFollowUpDate || 'Chưa cập nhật'}`}
        </Text>
        <SlidePillBadge
          testID="previsit-status-badge"
          label={statusBadgeLabel}
          variant={statusBadgeVariant}
        />
      </View>

      {isLocked ? (
        <View style={styles.bannerSpacing}>
          <SlideNoteCallout
            testID="previsit-locked-banner"
            variant="danger"
            body="Báo cáo trước tái khám đã bị khóa vì bác sĩ đã mở phiên tái khám. Bạn chỉ có thể xem lại nội dung đã gửi."
          />
        </View>
      ) : null}

      <ErrorBanner
        testID="previsit-error-banner"
        message={isLocked ? null : validationError ?? actionError}
        style={styles.bannerSpacing}
      />

      {successMessage ? (
        <View style={styles.bannerSpacing}>
          <SlideNoteCallout
            testID="previsit-success-banner"
            variant="teal"
            body={successMessage}
          />
        </View>
      ) : null}

      {step === 0 ? (
        <View testID="previsit-step-b9a" style={styles.stepContent}>
          <View style={styles.optionList}>
            {SLIDE_ADHERENCE_OPTIONS.map(option => (
              <SlideOptionCard
                key={option.value}
                testID={`adherence-option-${option.value}`}
                label={option.label}
                mode="single"
                tone="ink"
                hideIndicator
                selected={medicationAdherence === option.value}
                disabled={isReadOnly}
                onPress={() => {
                  setMedicationAdherence(option.value);
                  setValidationError(null);
                  if (!requiresNonAdherenceReason(option.value)) {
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
              style={styles.subSection}
            >
              <Text style={styles.uppercaseLabel}>
                VÌ SAO KHÔNG ĐỀU? (CHỌN NHIỀU)
              </Text>
              <View style={styles.chipWrap}>
                {SLIDE_NON_ADHERENCE_REASON_OPTIONS.map(option => {
                  const selected = nonAdherenceReasons.includes(option.value);
                  return (
                    <Pressable
                      key={option.value}
                      testID={`non-adherence-reason-${option.value}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: isReadOnly }}
                      disabled={isReadOnly}
                      onPress={() => toggleNonAdherenceReason(option.value)}
                      style={({ pressed }) => [
                        styles.chip,
                        selected ? styles.chipSelected : styles.chipUnselected,
                        isReadOnly ? styles.disabled : null,
                        pressed && !isReadOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected
                            ? styles.chipTextSelected
                            : styles.chipTextUnselected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {nonAdherenceReasons.includes(NON_ADHERENCE_REASON_OTHER) ||
              nonAdherenceOtherReason.trim().length > 0 ? (
                <TextInput
                  testID="non-adherence-other-input"
                  value={nonAdherenceOtherReason}
                  onChangeText={setNonAdherenceOtherReason}
                  editable={!isReadOnly}
                  multiline
                  placeholder="Nhập thêm lý do khác (nếu có)"
                  placeholderTextColor={SLIDE_COLORS.textMuted}
                  textAlignVertical="top"
                  style={[
                    styles.textAreaCompact,
                    isReadOnly ? styles.inputDisabled : null,
                  ]}
                />
              ) : null}
            </View>
          ) : null}

          <SlideNoteCallout
            testID="previsit-reassurance-box"
            variant="sand"
            body={PREVISIT_REASSURANCE_MESSAGE}
          />
        </View>
      ) : null}

      {step === 1 ? (
        <View testID="previsit-step-b9b" style={styles.stepContent}>
          <View style={styles.segmentedRow}>
            <Pressable
              testID="previsit-side-effects-yes"
              accessibilityRole="radio"
              accessibilityState={{
                checked: hasSideEffects,
                selected: hasSideEffects,
                disabled: isReadOnly,
              }}
              disabled={isReadOnly}
              onPress={() => {
                setHasSideEffects(true);
                setValidationError(null);
              }}
              style={({ pressed }) => [
                styles.segmentedButton,
                hasSideEffects
                  ? styles.segmentedSelected
                  : styles.segmentedUnselected,
                isReadOnly ? styles.disabled : null,
                pressed && !isReadOnly ? styles.pressed : null,
              ]}
            >
              <Text
                style={[
                  styles.segmentedText,
                  hasSideEffects
                    ? styles.segmentedTextSelected
                    : styles.segmentedTextUnselected,
                ]}
              >
                Có
              </Text>
            </Pressable>

            <Pressable
              testID="previsit-side-effects-no"
              accessibilityRole="radio"
              accessibilityState={{
                checked: !hasSideEffects,
                selected: !hasSideEffects,
                disabled: isReadOnly,
              }}
              disabled={isReadOnly}
              onPress={() => {
                setHasSideEffects(false);
                setSideEffectsDescription('');
                setValidationError(null);
              }}
              style={({ pressed }) => [
                styles.segmentedButton,
                !hasSideEffects
                  ? styles.segmentedSelected
                  : styles.segmentedUnselected,
                isReadOnly ? styles.disabled : null,
                pressed && !isReadOnly ? styles.pressed : null,
              ]}
            >
              <Text
                style={[
                  styles.segmentedText,
                  !hasSideEffects
                    ? styles.segmentedTextSelected
                    : styles.segmentedTextUnselected,
                ]}
              >
                Không
              </Text>
            </Pressable>
          </View>

          {hasSideEffects ? (
            <View
              testID="previsit-side-effects-details"
              style={styles.subSection}
            >
              <View style={styles.chipWrap}>
                {SIDE_EFFECT_CHIP_OPTIONS.map(option => {
                  const selected = selectedSideEffectLabels.includes(
                    option.label,
                  );
                  return (
                    <Pressable
                      key={option.value}
                      testID={`side-effect-chip-${option.value}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: isReadOnly }}
                      disabled={isReadOnly}
                      onPress={() => toggleSideEffectChip(option.label)}
                      style={({ pressed }) => [
                        styles.chip,
                        selected ? styles.chipSelected : styles.chipUnselected,
                        isReadOnly ? styles.disabled : null,
                        pressed && !isReadOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected
                            ? styles.chipTextSelected
                            : styles.chipTextUnselected,
                        ]}
                      >
                        {option.chipLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {selectedSideEffectLabels.includes('Khác') ||
              parseSideEffectsDescription(sideEffectsDescription).note.length >
                0 ? (
                <TextInput
                  testID="side-effects-description-input"
                  value={sideEffectsDescription}
                  onChangeText={setSideEffectsDescription}
                  editable={!isReadOnly}
                  multiline
                  placeholder="Mô tả thêm tác dụng phụ bạn đã gặp..."
                  placeholderTextColor={SLIDE_COLORS.textMuted}
                  textAlignVertical="top"
                  style={[
                    styles.textAreaCompact,
                    isReadOnly ? styles.inputDisabled : null,
                  ]}
                />
              ) : null}
            </View>
          ) : null}

          <View style={styles.responseSection}>
            <Text style={styles.sectionQuestion}>
              Bạn tự đánh giá mức đáp ứng với phác đồ hiện tại?
            </Text>
            <View style={styles.optionList}>
              {SLIDE_TREATMENT_RESPONSE_OPTIONS.map(option => (
                <SlideOptionCard
                  key={option.value}
                  testID={`response-option-${option.value}`}
                  label={option.label}
                  mode="single"
                  tone="ink"
                  hideIndicator
                  selected={treatmentResponse === option.value}
                  disabled={isReadOnly}
                  onPress={() => {
                    setTreatmentResponse(option.value);
                    setValidationError(null);
                  }}
                />
              ))}
            </View>
          </View>

          <TextInput
            testID="question-for-doctor-input"
            value={questionForDoctor}
            onChangeText={setQuestionForDoctor}
            editable={!isReadOnly}
            multiline
            placeholder="Bạn muốn hỏi bác sĩ điều gì trước buổi khám này? (không bắt buộc)"
            placeholderTextColor={SLIDE_COLORS.textMuted}
            textAlignVertical="top"
            style={[
              styles.textAreaQuestion,
              isReadOnly ? styles.inputDisabled : null,
            ]}
          />
        </View>
      ) : null}

      {step === 2 ? (
        <View testID="previsit-step-b10" style={styles.stepContent}>
          <PreVisitPhotoTimelineCard
            medicalRecordId={existingReport?.record_id || medicalRecordId}
            isOffline={isOffline}
            readOnly={isLocked}
          />
          <SlideNoteCallout
            testID="previsit-photo-infra-note"
            variant="sand"
            body="Dùng chung hạ tầng lưu ảnh với chức năng đối chiếu ảnh ở Bước 3."
          />
        </View>
      ) : null}
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  bannerSpacing: {
    marginBottom: 12,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  metaStripText: {
    flex: 1,
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  stepContent: {
    gap: 12,
  },
  optionList: {
    gap: 8,
  },
  subSection: {
    gap: 8,
  },
  uppercaseLabel: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 38,
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  chipUnselected: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  chipText: {
    fontSize: 13,
    lineHeight: 18,
  },
  chipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  chipTextUnselected: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  segmentedRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  segmentedButton: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  segmentedSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  segmentedUnselected: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  segmentedText: {
    fontSize: 15,
    lineHeight: 20,
  },
  segmentedTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  segmentedTextUnselected: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  responseSection: {
    gap: 8,
    marginTop: 0,
  },
  sectionQuestion: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  textAreaCompact: {
    minHeight: 68,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  textAreaQuestion: {
    minHeight: 72,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  inputDisabled: {
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    color: SLIDE_COLORS.textMuted,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.86,
  },
  footerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  splitBackButton: {
    width: SLIDE_METRICS.touchMin,
    height: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrowText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 18,
    lineHeight: 20,
  },
  footerPrimaryButton: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  footerPrimaryDisabled: {
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  footerPrimaryLabel: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  footerPrimaryLabelDisabled: {
    color: SLIDE_COLORS.textDisabled,
  },
});
