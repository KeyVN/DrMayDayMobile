import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  Aas7DailyScoreResponse,
  Aas7ScoreLevel,
} from '../../../contracts/aas7.contract';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  DatePickerField,
  ErrorBanner,
  FormField,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
  WarmCard,
  formatDisplayDate,
} from '../../../core/ui';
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
  label: string;
  description: string;
}

const STANDARD_SEVERITY_OPTIONS: readonly ScoreOption[] = [
  { value: 0, label: '0', description: 'Không' },
  { value: 1, label: '1', description: 'Nhẹ' },
  { value: 2, label: '2', description: 'Vừa' },
  { value: 3, label: '3', description: 'Nặng' },
];

const DISCOMFORT_OPTIONS = STANDARD_SEVERITY_OPTIONS;

const ACTIVITY_OPTIONS: readonly ScoreOption[] = [
  { value: 0, label: '0', description: 'Không ảnh hưởng' },
  { value: 1, label: '1', description: 'Nhẹ' },
  { value: 2, label: '2', description: 'Vừa' },
  { value: 3, label: '3', description: 'Nghiêm trọng' },
];

const APPEARANCE_OPTIONS = STANDARD_SEVERITY_OPTIONS;

const OVERALL_OPTIONS = STANDARD_SEVERITY_OPTIONS;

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

function getSeverityPalette(
  value: Aas7ScoreLevel,
  theme: ThemeTokens,
): { accent: string; surface: string } {
  switch (value) {
    case 0:
      return {
        accent: theme.colors.severity0,
        surface: theme.colors.severity0Surface,
      };
    case 1:
      return {
        accent: theme.colors.severity1,
        surface: theme.colors.severity1Surface,
      };
    case 2:
      return {
        accent: theme.colors.severity2,
        surface: theme.colors.severity2Surface,
      };
    case 3:
      return {
        accent: theme.colors.severity3,
        surface: theme.colors.severity3Surface,
      };
  }
}

interface AasScoreSelectorProps {
  title: string;
  options: readonly ScoreOption[];
  selected: Aas7ScoreLevel;
  onSelect: (value: Aas7ScoreLevel) => void;
  disabled: boolean;
  testIdPrefix: string;
}

function AasScoreSelector({
  title,
  options,
  selected,
  onSelect,
  disabled,
  testIdPrefix,
}: AasScoreSelectorProps): React.JSX.Element {
  const theme = useTheme();

  return (
    <WarmCard style={{ marginBottom: theme.spacing.sm }}>
      <Text
        style={[
          styles.sectionTitle,
          {
            color: theme.colors.text,
            fontSize: theme.typography.label,
            fontFamily: theme.typography.fontFamily.bold,
            marginBottom: theme.spacing.xs,
          },
        ]}
      >
        {title}
      </Text>
      <View style={styles.optionRow}>
        {options.map(option => {
          const isSelected = selected === option.value;
          const palette = getSeverityPalette(option.value, theme);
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
                {
                  borderRadius: theme.radii.md,
                  borderColor: isSelected
                    ? palette.accent
                    : theme.colors.border,
                  backgroundColor: disabled
                    ? theme.colors.disabledBackground
                    : isSelected
                    ? palette.surface
                    : theme.colors.surface,
                  opacity: pressed && !disabled ? 0.86 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.optionNumber,
                  styles.tabularNums,
                  {
                    color: disabled
                      ? theme.colors.disabledText
                      : isSelected
                      ? palette.accent
                      : theme.colors.text,
                    fontSize: theme.typography.body,
                    fontFamily: theme.typography.fontFamily.extrabold,
                  },
                ]}
              >
                {option.label}
              </Text>
              <Text
                style={[
                  styles.optionDesc,
                  {
                    color: disabled
                      ? theme.colors.disabledText
                      : isSelected
                      ? palette.accent
                      : theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                    fontFamily: theme.typography.fontFamily.medium,
                  },
                ]}
                numberOfLines={1}
              >
                {option.description}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </WarmCard>
  );
}

export function Aas7DiaryScreen({
  route,
  medicalRecordId,
  useMock,
}: Aas7DiaryScreenProps): React.JSX.Element {
  const theme = useTheme();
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
  const activeShiftId = useMemo(() => resolveShiftForTime(onsetAt), [onsetAt]);
  const recentHistory = useMemo(
    () => [...(historyQuery.data ?? [])].reverse(),
    [historyQuery.data],
  );

  return (
    <ScreenContainer testID="aas7-diary-screen" edges={['left', 'right']}>
      <DatePickerField
        testID="aas7-date-input"
        label="Ngày ghi nhận"
        value={selectedDate}
        maxDate={todayLocal}
        disabled={saveMutation.isPending}
        onChange={nextDate => {
          setSelectedDate(nextDate);
          setSuccessMessage(null);
          setErrorMessage(null);
          setDuplicateDetected(false);
        }}
        containerStyle={{ marginBottom: theme.spacing.md }}
      />

      <WarmCard variant="summary" style={{ marginBottom: theme.spacing.md }}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryMetaCol}>
            <Text
              style={[
                styles.summaryLabel,
                {
                  color: theme.colors.infoTealText,
                  fontSize: theme.typography.label,
                  fontFamily: theme.typography.fontFamily.bold,
                },
              ]}
            >
              Tổng điểm phù mạch (AAS7)
            </Text>
            <Text
              style={[
                styles.metaCaption,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              {hasSwelling
                ? `Có đợt phù mạch · Ngày ${formattedDate}`
                : `Không phù mạch · Ngày ${formattedDate}`}
            </Text>
          </View>
          <Text
            testID="aas7-daily-score-value"
            style={[
              styles.totalScoreValue,
              styles.tabularNums,
              {
                color: theme.colors.primary,
                fontSize: theme.typography.heading,
                fontFamily: theme.typography.fontFamily.extrabold,
              },
            ]}
          >
            {`${dailyAasScore}/12`}
          </Text>
        </View>
      </WarmCard>

      <AlertBox
        testID="aas7-translation-disclaimer"
        tone="info"
        message="Cấu trúc suy luận theo AAS7 chuẩn — cần đối chiếu bản dịch chính thức trước khi dùng."
        style={styles.cardSpacingMd}
      />

      <WarmCard testID="aas7-appendix-guide" style={styles.cardSpacingMd}>
        <Text
          style={[
            styles.guideTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.label,
              fontFamily: theme.typography.fontFamily.bold,
            },
          ]}
        >
          Hướng dẫn chọn phụ lục
        </Text>
        <Text
          style={[
            styles.guideBody,
            {
              color: theme.colors.textSecondary,
              fontSize: theme.typography.caption,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          Có sẩn phù → UAS7 · Có phù mạch → AAS7 · Có cả hai → cả hai phụ lục,
          cùng 7 ngày.
        </Text>
      </WarmCard>

      {isUpdateMode ? (
        <AlertBox
          testID="aas7-existing-banner"
          tone="info"
          message={`Đã có bản ghi ngày ${formattedDate}. Bạn đang ở chế độ cập nhật.`}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {successMessage ? (
        <AlertBox
          testID="aas7-submit-success"
          tone="success"
          message={successMessage}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {errorMessage ? (
        duplicateDetected ? (
          <AlertBox
            testID="aas7-duplicate-banner"
            tone="warn"
            message={errorMessage}
            style={{ marginBottom: theme.spacing.md }}
          />
        ) : (
          <ErrorBanner
            testID="aas7-submit-error"
            message={errorMessage}
            style={{ marginBottom: theme.spacing.md }}
          />
        )
      ) : null}

      <WarmCard style={{ marginBottom: theme.spacing.md }}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleTextCol}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.body,
                  fontFamily: theme.typography.fontFamily.bold,
                },
              ]}
            >
              Có đợt phù mạch hôm nay không?
            </Text>
            <Text
              style={[
                styles.metaCaption,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              Nếu không có đợt phù mạch, tổng điểm AAS7 trong ngày sẽ là 0.
            </Text>
          </View>
          <Switch
            testID="aas7-swelling-toggle"
            value={hasSwelling}
            disabled={isDisabled}
            onValueChange={nextValue => {
              setHasSwelling(nextValue);
              setSuccessMessage(null);
              if (!nextValue) {
                setDiscomfort(0);
                setActivity(0);
                setAppearance(0);
                setOverall(0);
              }
            }}
          />
        </View>
      </WarmCard>

      {hasSwelling ? (
        <View testID="aas7-swelling-details">
          <WarmCard style={{ marginBottom: theme.spacing.sm }}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.label,
                  fontFamily: theme.typography.fontFamily.bold,
                  marginBottom: theme.spacing.xs,
                },
              ]}
            >
              Thời điểm khởi phát
            </Text>
            <View style={[styles.presetRow, styles.presetRowSpacing]}>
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
                    style={[
                      styles.presetChip,
                      {
                        borderRadius: theme.radii.pill,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.infoSurface
                          : theme.colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabularNums,
                        {
                          color: selected
                            ? theme.colors.primary
                            : theme.colors.textSecondary,
                          fontSize: theme.typography.caption,
                          fontFamily: selected
                            ? theme.typography.fontFamily.bold
                            : theme.typography.fontFamily.medium,
                        },
                      ]}
                    >
                      {shift.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <FormField
              testID="aas7-onset-input"
              label="Giờ khởi phát (HH:mm)"
              value={onsetAt}
              onChangeText={setOnsetAt}
              editable={!isDisabled}
              placeholder="09:00"
            />
          </WarmCard>

          <AasScoreSelector
            title="Mức độ khó chịu (0–3)"
            options={DISCOMFORT_OPTIONS}
            selected={discomfort}
            onSelect={setDiscomfort}
            disabled={isDisabled}
            testIdPrefix="aas7-discomfort-option"
          />

          <AasScoreSelector
            title="Hạn chế sinh hoạt (0–3)"
            options={ACTIVITY_OPTIONS}
            selected={activity}
            onSelect={setActivity}
            disabled={isDisabled}
            testIdPrefix="aas7-activity-option"
          />

          <AasScoreSelector
            title="Ảnh hưởng thẩm mỹ (0–3)"
            options={APPEARANCE_OPTIONS}
            selected={appearance}
            onSelect={setAppearance}
            disabled={isDisabled}
            testIdPrefix="aas7-appearance-option"
          />

          <AasScoreSelector
            title="Mức độ nghiêm trọng chung (0–3)"
            options={OVERALL_OPTIONS}
            selected={overall}
            onSelect={setOverall}
            disabled={isDisabled}
            testIdPrefix="aas7-overall-option"
          />
        </View>
      ) : null}

      {isOffline ? (
        <Text
          testID="aas7-offline-notice"
          style={[
            styles.offlineHint,
            {
              color: theme.colors.warning,
              fontSize: theme.typography.caption,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Đang ngoại tuyến — Không thể gửi hoặc cập nhật nhật ký phù mạch AAS7.
        </Text>
      ) : null}

      <LargeButton
        testID="aas7-submit-button"
        label={
          isUpdateMode
            ? `Cập nhật nhật ký ngày ${formattedDate}`
            : `Lưu nhật ký AAS7 ngày ${formattedDate}`
        }
        loading={saveMutation.isPending}
        disabled={isDisabled || (!isUpdateMode && !effectiveRecordId)}
        onPress={() => {
          setErrorMessage(null);
          setSuccessMessage(null);
          saveMutation.mutate();
        }}
        style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.lg }}
      />

      {recentHistory.length > 0 ? (
        <View testID="aas7-history-section">
          <SectionHeader
            title="Lịch sử phù mạch gần đây"
            rightAccessory={
              <StatusBadge
                label={`${recentHistory.length} ngày`}
                tone="neutral"
              />
            }
            style={{ marginBottom: theme.spacing.sm }}
          />
          {recentHistory.map(entry => (
            <WarmCard
              key={entry.aas7_score_id}
              testID={`aas7-history-item-${entry.tracking_date}`}
              accentColor={
                entry.has_swelling_episode
                  ? theme.colors.severity2
                  : theme.colors.severity0
              }
              style={{ marginBottom: theme.spacing.sm }}
            >
              <View style={styles.historyHeader}>
                <Text
                  style={[
                    styles.tabularNums,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.body,
                      fontFamily: theme.typography.fontFamily.bold,
                    },
                  ]}
                >
                  {formatDisplayDate(entry.tracking_date)}
                </Text>
                <StatusBadge
                  tone={entry.has_swelling_episode ? 'wait' : 'ok'}
                  label={
                    entry.has_swelling_episode
                      ? `${entry.daily_aas_score}/12`
                      : '0/12'
                  }
                />
              </View>
              <Text
                style={{
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  fontFamily: theme.typography.fontFamily.regular,
                  marginTop: theme.spacing.xs,
                }}
              >
                {entry.has_swelling_episode
                  ? `Có đợt phù mạch${
                      entry.onset_time
                        ? ` · Khởi phát: ${entry.onset_time}`
                        : ''
                    }`
                  : 'Không có đợt phù mạch'}
              </Text>
            </WarmCard>
          ))}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryMetaCol: {
    flex: 1,
  },
  summaryLabel: {
    fontWeight: '700',
  },
  totalScoreValue: {
    fontWeight: '800',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  metaCaption: {
    marginTop: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleTextCol: {
    flex: 1,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  cardSpacingMd: {
    marginBottom: 16,
  },
  guideTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  guideBody: {
    lineHeight: 20,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetRowSpacing: {
    marginBottom: 12,
  },
  presetChip: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  optionButton: {
    flex: 1,
    minHeight: 54,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  optionNumber: {
    fontWeight: '800',
  },
  optionDesc: {
    marginTop: 2,
    fontWeight: '500',
  },
  offlineHint: {
    textAlign: 'center',
    fontWeight: '500',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
