import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  Aas7DailyScoreResponse,
  Aas7ScoreLevel,
} from '../../../contracts/aas7.contract';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import {
  DatePickerField,
  ErrorBanner,
  OfflineBanner,
  formatDisplayDate,
} from '../../../core/ui';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideNoteCallout,
  SlidePillBadge,
} from '../../patient-screening/ui';
import {
  AAS7_DUPLICATE_ERROR_MESSAGE,
  AAS7_QUERY_KEYS,
  calculateDailyAasScore,
  createAas7Score,
  getAas7ScoresByPatient,
  isAas7ScoreOutOfRangeError,
  isDuplicateAas7Error,
  updateAas7Score,
} from '../api/aas7Repository';
import { checkUas7Eligibility, UAS7_QUERY_KEYS } from '../api/uas7Repository';
import { formatLocalScoreDate } from '../utils/uas7Calculator';

interface ScoreOption {
  value: Aas7ScoreLevel;
  description: string;
}

const DISCOMFORT_OPTIONS: readonly ScoreOption[] = [
  { value: 0, description: 'Không' },
  { value: 1, description: 'Nhẹ' },
  { value: 2, description: 'Vừa' },
  { value: 3, description: 'Nặng' },
];

const ACTIVITY_OPTIONS: readonly ScoreOption[] = [
  { value: 0, description: 'Không hạn chế' },
  { value: 1, description: 'Nhẹ' },
  { value: 2, description: 'Nặng' },
  { value: 3, description: 'Không thể' },
];

const APPEARANCE_OPTIONS: readonly ScoreOption[] = [
  { value: 0, description: 'Không' },
  { value: 1, description: 'Nhẹ' },
  { value: 2, description: 'Trung bình' },
  { value: 3, description: 'Nặng' },
];

const OVERALL_OPTIONS: readonly ScoreOption[] = [
  { value: 0, description: 'Không' },
  { value: 1, description: 'Nhẹ' },
  { value: 2, description: 'Vừa' },
  { value: 3, description: 'Nặng' },
];

export interface Aas7TimeShift {
  id: '0-8' | '8-16' | '16-24';
  label: string;
  defaultTime: string;
  testID: string;
  startHour: number;
  endHour: number;
}

export const AAS7_TIME_SHIFTS: readonly Aas7TimeShift[] = [
  {
    id: '0-8',
    label: '0h – 8h',
    defaultTime: '04:00',
    testID: 'aas7-shift-0-8',
    startHour: 0,
    endHour: 8,
  },
  {
    id: '8-16',
    label: '8h – 16h',
    defaultTime: '12:00',
    testID: 'aas7-shift-8-16',
    startHour: 8,
    endHour: 16,
  },
  {
    id: '16-24',
    label: '16h – 0h',
    defaultTime: '20:00',
    testID: 'aas7-shift-16-24',
    startHour: 16,
    endHour: 24,
  },
];

export function resolveShiftForTime(time: string): Aas7TimeShift['id'] | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  if (hour < 8) {
    return '0-8';
  }
  if (hour < 16) {
    return '8-16';
  }
  return '16-24';
}

export type Aas7DiaryScreenProps = Partial<
  NativeStackScreenProps<Uas7StackParamList, 'Aas7Diary'>
> & {
  medicalRecordId?: string;
  useMock?: boolean;
};

interface AasFourLevelCardProps {
  title: string;
  options: readonly ScoreOption[];
  selected: Aas7ScoreLevel;
  onSelect: (value: Aas7ScoreLevel) => void;
  disabled: boolean;
  testIdPrefix: string;
}

function AasFourLevelCard({
  title,
  options,
  selected,
  onSelect,
  disabled,
  testIdPrefix,
}: AasFourLevelCardProps): React.JSX.Element {
  return (
    <View style={styles.levelCard}>
      <Text style={styles.levelCardTitle}>{title}</Text>
      <View style={styles.optionRow}>
        {options.map(option => {
          const isSelected = selected === option.value;
          return (
            <Pressable
              key={option.value}
              testID={`${testIdPrefix}-${option.value}`}
              accessibilityRole="button"
              accessibilityLabel={`${title} mức ${option.value} - ${option.description}`}
              accessibilityState={{ selected: isSelected, disabled }}
              disabled={disabled}
              onPress={() => onSelect(option.value)}
              style={({ pressed }) => [
                styles.optionButton,
                isSelected
                  ? styles.optionButtonSelected
                  : styles.optionButtonUnselected,
                disabled ? styles.disabled : null,
                pressed && !disabled ? styles.pressed : null,
              ]}
            >
              <Text
                numberOfLines={2}
                style={[
                  styles.optionLabel,
                  isSelected
                    ? styles.optionLabelSelected
                    : styles.optionLabelUnselected,
                ]}
              >
                {option.description}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Slide 16 (PL-B): Ink-toned AAS7 angioedema diary with `CHƯA DUYỆT` pill badge,
 * binary `Có | Không` question, 3 horizontal time shifts (`0h – 8h | 8h – 16h | 16h – 0h`),
 * bordered 4-level severity cards, flat translation disclaimer, and solid Ink submit CTA.
 */
export function Aas7DiaryScreen({
  route,
  medicalRecordId,
  useMock,
}: Aas7DiaryScreenProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const todayLocal = useMemo(() => formatLocalScoreDate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState<string>(
    route?.params?.date ?? todayLocal,
  );
  const [hasSwelling, setHasSwelling] = useState(false);
  const [onsetAt, setOnsetAt] = useState('09:00');
  const [discomfort, setDiscomfort] = useState<Aas7ScoreLevel>(0);
  const [activity, setActivity] = useState<Aas7ScoreLevel>(0);
  const [appearance, setAppearance] = useState<Aas7ScoreLevel>(0);
  const [overall, setOverall] = useState<Aas7ScoreLevel>(0);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [duplicateDetected, setDuplicateDetected] = useState(false);

  const eligibilityQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.eligibility(),
    queryFn: () => checkUas7Eligibility({ useMock }),
  });

  const effectiveRecordId =
    medicalRecordId ??
    route?.params?.medicalRecordId ??
    eligibilityQuery.data?.medical_record_id ??
    '';

  const historyQuery = useQuery({
    queryKey: AAS7_QUERY_KEYS.byPatient(),
    queryFn: () => getAas7ScoresByPatient(undefined, { useMock }),
  });

  const existingEntryForDate: Aas7DailyScoreResponse | null = useMemo(
    () =>
      historyQuery.data?.find(entry => entry.tracking_date === selectedDate) ??
      null,
    [historyQuery.data, selectedDate],
  );

  useEffect(() => {
    if (existingEntryForDate) {
      setHasSwelling(existingEntryForDate.has_swelling_episode);
      setOnsetAt(existingEntryForDate.onset_time ?? '09:00');
      setDiscomfort(existingEntryForDate.discomfort_level);
      setActivity(existingEntryForDate.activity_limitation);
      setAppearance(existingEntryForDate.appearance_impact);
      setOverall(existingEntryForDate.overall_severity);
      setDuplicateDetected(false);
    } else {
      setHasSwelling(false);
      setOnsetAt('09:00');
      setDiscomfort(0);
      setActivity(0);
      setAppearance(0);
      setOverall(0);
    }
  }, [existingEntryForDate]);

  const dailyAasScore = calculateDailyAasScore(
    hasSwelling,
    discomfort,
    activity,
    appearance,
    overall,
  );

  const isUpdateMode = Boolean(existingEntryForDate);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (isUpdateMode && existingEntryForDate) {
        return updateAas7Score(
          existingEntryForDate.aas7_score_id,
          {
            has_swelling_episode: hasSwelling,
            onset_at: hasSwelling ? onsetAt.trim() || null : null,
            discomfort_level: hasSwelling ? discomfort : null,
            activity_limitation: hasSwelling ? activity : null,
            appearance_impact: hasSwelling ? appearance : null,
            overall_severity: hasSwelling ? overall : null,
          },
          { useMock },
        );
      }

      return createAas7Score(
        {
          record_id: effectiveRecordId,
          date: selectedDate,
          has_swelling_episode: hasSwelling,
          onset_at: hasSwelling ? onsetAt.trim() || null : null,
          discomfort_level: hasSwelling ? discomfort : null,
          activity_limitation: hasSwelling ? activity : null,
          appearance_impact: hasSwelling ? appearance : null,
          overall_severity: hasSwelling ? overall : null,
        },
        { useMock },
      );
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setDuplicateDetected(false);
      setSuccessMessage(
        isUpdateMode
          ? `Đã cập nhật nhật ký phù mạch ngày ${formatDisplayDate(
              selectedDate,
            )}.`
          : `Đã lưu nhật ký phù mạch ngày ${formatDisplayDate(selectedDate)}.`,
      );
      await queryClient.invalidateQueries({ queryKey: AAS7_QUERY_KEYS.all });
    },
    onError: error => {
      setSuccessMessage(null);
      if (isDuplicateAas7Error(error)) {
        setDuplicateDetected(true);
        setErrorMessage(AAS7_DUPLICATE_ERROR_MESSAGE);
        queryClient.invalidateQueries({ queryKey: AAS7_QUERY_KEYS.all });
        return;
      }
      if (isAas7ScoreOutOfRangeError(error)) {
        setErrorMessage('Điểm đánh giá AAS7 phải nằm trong khoảng từ 0 đến 3.');
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Không thể lưu nhật ký phù mạch AAS7. Vui lòng thử lại.',
      );
    },
  });

  const isDisabled = isOffline || saveMutation.isPending;
  const formattedDate = formatDisplayDate(selectedDate);
  const isTodaySelected = selectedDate === todayLocal;
  const activeShiftId = useMemo(() => resolveShiftForTime(onsetAt), [onsetAt]);
  const recentHistory = useMemo(
    () => [...(historyQuery.data ?? [])].reverse(),
    [historyQuery.data],
  );

  const primaryLabel = isUpdateMode
    ? isTodaySelected
      ? 'Cập nhật hôm nay'
      : `Cập nhật ngày ${formattedDate}`
    : isTodaySelected
    ? 'Lưu hôm nay'
    : `Lưu ngày ${formattedDate}`;

  const handleSetSwelling = (nextValue: boolean) => {
    if (isDisabled) {
      return;
    }
    setHasSwelling(nextValue);
    setSuccessMessage(null);
    if (!nextValue) {
      setDiscomfort(0);
      setActivity(0);
      setAppearance(0);
      setOverall(0);
    }
  };

  const isSubmitDisabled = isDisabled || (!isUpdateMode && !effectiveRecordId);

  return (
    <SlideFlowShell
      testID="aas7-diary-screen"
      tone="ink"
      eyebrow="PHỤ LỤC B · AAS7"
      eyebrowColor={SLIDE_COLORS.danger}
      badges={<SlidePillBadge label="CHƯA DUYỆT" variant="new" />}
      title="Trong 24 giờ qua, bạn có đợt sưng phù nào không?"
      footerExtra={
        <View style={styles.footerStack}>
          {isOffline ? (
            <Text testID="aas7-offline-notice" style={styles.offlineHint}>
              Đang ngoại tuyến — Không thể gửi hoặc cập nhật nhật ký phù mạch
              AAS7.
            </Text>
          ) : null}
          <Pressable
            testID="aas7-submit-button"
            accessibilityRole="button"
            accessibilityState={{
              disabled: isSubmitDisabled || saveMutation.isPending,
              busy: saveMutation.isPending,
            }}
            disabled={isSubmitDisabled || saveMutation.isPending}
            onPress={() => {
              setErrorMessage(null);
              setSuccessMessage(null);
              saveMutation.mutate();
            }}
            style={({ pressed }) => [
              styles.footerPrimaryButton,
              isSubmitDisabled || saveMutation.isPending
                ? styles.footerPrimaryDisabled
                : null,
              pressed && !(isSubmitDisabled || saveMutation.isPending)
                ? styles.pressed
                : null,
            ]}
          >
            {saveMutation.isPending ? (
              <ActivityIndicator color={SLIDE_COLORS.onSolid} />
            ) : (
              <Text
                numberOfLines={1}
                style={[
                  styles.footerPrimaryLabel,
                  isSubmitDisabled ? styles.footerPrimaryLabelDisabled : null,
                ]}
              >
                {primaryLabel}
              </Text>
            )}
          </Pressable>
        </View>
      }
    >
      <View style={styles.contentStack}>
        <OfflineBanner testID="offline-banner" isOffline={isOffline} />

        <View style={styles.segmentedRow}>
          <Pressable
            testID="aas7-swelling-yes"
            accessibilityRole="radio"
            accessibilityState={{
              checked: hasSwelling,
              selected: hasSwelling,
              disabled: isDisabled,
            }}
            disabled={isDisabled}
            onPress={() => handleSetSwelling(true)}
            style={({ pressed }) => [
              styles.segmentedButton,
              hasSwelling
                ? styles.segmentedSelected
                : styles.segmentedUnselected,
              isDisabled ? styles.disabled : null,
              pressed && !isDisabled ? styles.pressed : null,
            ]}
          >
            <Text
              style={[
                styles.segmentedText,
                hasSwelling
                  ? styles.segmentedTextSelected
                  : styles.segmentedTextUnselected,
              ]}
            >
              Có
            </Text>
          </Pressable>

          <Pressable
            testID="aas7-swelling-no"
            accessibilityRole="radio"
            accessibilityState={{
              checked: !hasSwelling,
              selected: !hasSwelling,
              disabled: isDisabled,
            }}
            disabled={isDisabled}
            onPress={() => handleSetSwelling(false)}
            style={({ pressed }) => [
              styles.segmentedButton,
              !hasSwelling
                ? styles.segmentedSelected
                : styles.segmentedUnselected,
              isDisabled ? styles.disabled : null,
              pressed && !isDisabled ? styles.pressed : null,
            ]}
          >
            <Text
              style={[
                styles.segmentedText,
                !hasSwelling
                  ? styles.segmentedTextSelected
                  : styles.segmentedTextUnselected,
              ]}
            >
              Không
            </Text>
          </Pressable>
        </View>

        <View style={styles.microMetaRow}>
          <DatePickerField
            testID="aas7-date-input"
            label="Ngày ghi nhận"
            value={selectedDate}
            maxDate={todayLocal}
            compact
            iconColor={SLIDE_COLORS.ink}
            disabled={saveMutation.isPending}
            onChange={nextDate => {
              setSelectedDate(nextDate);
              setSuccessMessage(null);
              setErrorMessage(null);
              setDuplicateDetected(false);
            }}
          />
          <View style={styles.scoreBadgePill}>
            <Text
              testID="aas7-daily-score-value"
              style={[styles.scoreBadgeText, styles.tabularNums]}
            >
              {`${dailyAasScore}/12`}
            </Text>
          </View>
        </View>

        {isUpdateMode ? (
          <SlideNoteCallout
            testID="aas7-existing-banner"
            variant="sand"
            body={`Đã có bản ghi ngày ${formattedDate}. Bạn đang ở chế độ cập nhật.`}
          />
        ) : null}

        {successMessage ? (
          <SlideNoteCallout
            testID="aas7-submit-success"
            variant="teal"
            body={successMessage}
          />
        ) : null}

        {errorMessage ? (
          duplicateDetected ? (
            <SlideNoteCallout
              testID="aas7-duplicate-banner"
              variant="danger"
              body={errorMessage}
            />
          ) : (
            <ErrorBanner testID="aas7-submit-error" message={errorMessage} />
          )
        ) : null}

        {hasSwelling ? (
          <View testID="aas7-swelling-details" style={styles.detailsStack}>
            <View style={styles.shiftSection}>
              <View style={styles.shiftHeaderRow}>
                <Text style={styles.uppercaseLabel}>THỜI ĐIỂM TRONG NGÀY</Text>
                <TextInput
                  testID="aas7-onset-input"
                  accessibilityLabel="Giờ khởi phát (HH:mm)"
                  value={onsetAt}
                  onChangeText={setOnsetAt}
                  editable={!isDisabled}
                  placeholder="09:00"
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  style={[styles.inlineTimeInput, styles.tabularNums]}
                />
              </View>
              <View style={styles.shiftRow}>
                {AAS7_TIME_SHIFTS.map(shift => {
                  const selected = activeShiftId === shift.id;
                  return (
                    <Pressable
                      key={shift.id}
                      testID={shift.testID}
                      accessibilityRole="button"
                      accessibilityLabel={`Khung giờ ${shift.label}`}
                      accessibilityState={{ selected, disabled: isDisabled }}
                      disabled={isDisabled}
                      onPress={() => setOnsetAt(shift.defaultTime)}
                      style={({ pressed }) => [
                        styles.shiftChip,
                        selected
                          ? styles.shiftChipSelected
                          : styles.shiftChipUnselected,
                        isDisabled ? styles.disabled : null,
                        pressed && !isDisabled ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.shiftChipText,
                          styles.tabularNums,
                          selected
                            ? styles.shiftChipTextSelected
                            : styles.shiftChipTextUnselected,
                        ]}
                      >
                        {shift.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <AasFourLevelCard
              title="Khó chịu về thể chất (đau, bỏng rát, ngứa)"
              options={DISCOMFORT_OPTIONS}
              selected={discomfort}
              onSelect={setDiscomfort}
              disabled={isDisabled}
              testIdPrefix="aas7-discomfort-option"
            />

            <AasFourLevelCard
              title="Hoạt động hằng ngày"
              options={ACTIVITY_OPTIONS}
              selected={activity}
              onSelect={setActivity}
              disabled={isDisabled}
              testIdPrefix="aas7-activity-option"
            />

            <AasFourLevelCard
              title="Ảnh hưởng đến ngoại hình"
              options={APPEARANCE_OPTIONS}
              selected={appearance}
              onSelect={setAppearance}
              disabled={isDisabled}
              testIdPrefix="aas7-appearance-option"
            />

            <SlideNoteCallout
              testID="aas7-translation-disclaimer"
              variant="danger"
              body="Cấu trúc suy luận theo AAS7 chuẩn — cần đối chiếu bản dịch chính thức trước khi dùng."
            />

            <AasFourLevelCard
              title="Mức độ nghiêm trọng chung"
              options={OVERALL_OPTIONS}
              selected={overall}
              onSelect={setOverall}
              disabled={isDisabled}
              testIdPrefix="aas7-overall-option"
            />
          </View>
        ) : (
          <SlideNoteCallout
            testID="aas7-translation-disclaimer"
            variant="danger"
            body="Cấu trúc suy luận theo AAS7 chuẩn — cần đối chiếu bản dịch chính thức trước khi dùng."
          />
        )}

        <SlideNoteCallout
          testID="aas7-appendix-guide"
          variant="sand"
          title="Hướng dẫn chọn phụ lục"
          body="Có sẩn phù → UAS7 · Có phù mạch → AAS7 · Có cả hai → cả hai phụ lục, cùng 7 ngày."
        />

        {recentHistory.length > 0 ? (
          <View testID="aas7-history-section" style={styles.historySection}>
            <View style={styles.historySectionHeader}>
              <Text style={styles.historySectionTitle}>
                Lịch sử phù mạch gần đây
              </Text>
              <SlidePillBadge
                label={`${recentHistory.length} ngày`}
                variant="neutral"
              />
            </View>

            {recentHistory.map(entry => (
              <View
                key={entry.aas7_score_id}
                testID={`aas7-history-item-${entry.tracking_date}`}
                style={styles.historyCard}
              >
                <View style={styles.historyHeader}>
                  <Text style={[styles.historyDate, styles.tabularNums]}>
                    {formatDisplayDate(entry.tracking_date)}
                  </Text>
                  <SlidePillBadge
                    variant={entry.has_swelling_episode ? 'draft' : 'auto'}
                    label={
                      entry.has_swelling_episode
                        ? `${entry.daily_aas_score}/12`
                        : '0/12'
                    }
                  />
                </View>
                <Text style={styles.historyMeta}>
                  {entry.has_swelling_episode
                    ? `Có đợt phù mạch${
                        entry.onset_time
                          ? ` · Khởi phát: ${entry.onset_time}`
                          : ''
                      }`
                    : 'Không có đợt phù mạch'}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  contentStack: {
    gap: 8,
    paddingBottom: 20,
  },
  microMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  scoreBadgePill: {
    minHeight: 32,
    borderRadius: 8,
    backgroundColor: SLIDE_COLORS.sand,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  scoreBadgeText: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 12,
    lineHeight: 16,
  },
  shiftHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inlineTimeInput: {
    width: 60,
    height: 28,
    borderRadius: 6,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 6,
    paddingVertical: 2,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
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
    backgroundColor: SLIDE_COLORS.inkSoft,
    borderColor: SLIDE_COLORS.ink,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  segmentedUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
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
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.sand,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  summaryMetaCol: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  summarySubtext: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  totalScoreValue: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 24,
    lineHeight: 28,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  detailsStack: {
    gap: 8,
  },
  shiftSection: {
    gap: 6,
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
  shiftRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  shiftChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  shiftChipSelected: {
    backgroundColor: SLIDE_COLORS.inkSoft,
    borderColor: SLIDE_COLORS.ink,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  shiftChipUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  shiftChipText: {
    fontSize: 13,
    lineHeight: 18,
  },
  shiftChipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  shiftChipTextUnselected: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  levelCard: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 10,
    gap: 6,
  },
  levelCardTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  optionButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  optionButtonSelected: {
    backgroundColor: SLIDE_COLORS.inkSoft,
    borderColor: SLIDE_COLORS.ink,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  optionButtonUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  optionLabel: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  optionLabelSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  optionLabelUnselected: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  offlineHint: {
    color: SLIDE_COLORS.dangerText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  historySection: {
    gap: 10,
    marginTop: 4,
  },
  historySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historySectionTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  historyCard: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 12,
    gap: 4,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyDate: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  historyMeta: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.86,
  },
  footerStack: {
    gap: 8,
  },
  footerPrimaryButton: {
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
