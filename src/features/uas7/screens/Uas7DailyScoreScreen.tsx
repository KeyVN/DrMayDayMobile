import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  Uas7HistoryEntry,
  Uas7ScoreLevel,
} from '../../../contracts/uas7.contract';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import {
  checkUas7Eligibility,
  getUas7History,
  isDuplicateUas7Error,
  submitUas7DailyScore,
  updateUas7DailyScore,
  UAS7_DUPLICATE_ERROR_MESSAGE,
  UAS7_QUERY_KEYS,
} from '../api/uas7Repository';
import {
  calculateDailyTotal,
  formatLocalScoreDate,
  hasSubmittedForDate,
} from '../utils/uas7Calculator';

interface ScoreOption {
  value: Uas7ScoreLevel;
  label: string;
  description: string;
}

const HSS7_OPTIONS: readonly ScoreOption[] = [
  { value: 0, label: '0', description: 'Không ngứa' },
  { value: 1, label: '1', description: 'Nhẹ' },
  { value: 2, label: '2', description: 'Trung bình' },
  { value: 3, label: '3', description: 'Nặng' },
];

const ISS7_OPTIONS: readonly ScoreOption[] = [
  { value: 0, label: '0', description: 'Không có sẩn' },
  { value: 1, label: '1', description: 'Nhẹ (< 20)' },
  { value: 2, label: '2', description: 'Vừa (20–50)' },
  { value: 3, label: '3', description: 'Nặng (> 50)' },
];

export type Uas7DailyScoreNavProps = Partial<
  NativeStackScreenProps<Uas7StackParamList, 'Uas7DailyScore'>
> & {
  onNavigateHistory?: (medicalRecordId?: string) => void;
  useMock?: boolean;
};

interface ScoreSelectorProps {
  title: string;
  subtitle: string;
  options: readonly ScoreOption[];
  selected: Uas7ScoreLevel;
  onSelect: (value: Uas7ScoreLevel) => void;
  disabled: boolean;
  testIdPrefix: string;
}

function getSeverityPalette(
  value: Uas7ScoreLevel,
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

function ScoreSelector({
  title,
  subtitle,
  options,
  selected,
  onSelect,
  disabled,
  testIdPrefix,
}: ScoreSelectorProps): React.JSX.Element {
  const theme = useTheme();

  return (
    <View style={[styles.section, { marginBottom: theme.spacing.lg }]}>
      <Text
        style={[
          styles.sectionTitle,
          { color: theme.colors.text, fontSize: theme.typography.title },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.sectionSubtitle,
          {
            color: theme.colors.textMuted,
            fontSize: theme.typography.caption,
            marginBottom: theme.spacing.sm,
          },
        ]}
      >
        {subtitle}
      </Text>

      <View style={styles.optionGrid}>
        {options.map(option => {
          const isSelected = selected === option.value;
          const severity = getSeverityPalette(option.value, theme);
          const cardBackground = disabled
            ? theme.colors.disabledBackground
            : isSelected
            ? severity.surface
            : theme.colors.surface;
          const cardBorder = isSelected
            ? severity.accent
            : theme.colors.border;
          const numberColor = disabled
            ? theme.colors.disabledText
            : isSelected
            ? severity.accent
            : theme.colors.text;
          const descColor = disabled
            ? theme.colors.disabledText
            : isSelected
            ? severity.accent
            : theme.colors.textMuted;

          return (
            <Pressable
              key={option.value}
              testID={`${testIdPrefix}-${option.value}`}
              accessibilityRole="button"
              accessibilityLabel={`${title} mức ${option.value} - ${option.description}`}
              accessibilityState={{ selected: isSelected, disabled }}
              disabled={disabled}
              onPress={() => onSelect(option.value)}
              style={[
                styles.optionButton,
                isSelected && !disabled ? theme.shadows.sm : theme.shadows.none,
                {
                  minHeight: theme.touchTarget.button,
                  borderRadius: theme.radii.md,
                  borderColor: cardBorder,
                  backgroundColor: cardBackground,
                  padding: theme.spacing.sm,
                },
              ]}
            >
              <View
                style={[
                  styles.severityDot,
                  {
                    backgroundColor: disabled
                      ? theme.colors.border
                      : severity.accent,
                  },
                ]}
              />
              <Text
                style={[
                  styles.optionNumber,
                  styles.tabularNums,
                  {
                    color: numberColor,
                    fontSize: theme.typography.title,
                  },
                ]}
              >
                {option.label}
              </Text>
              <Text
                style={[
                  styles.optionDesc,
                  {
                    color: descColor,
                    fontSize: theme.typography.caption,
                  },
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

export function Uas7DailyScoreScreen({
  navigation,
  onNavigateHistory,
  useMock,
}: Uas7DailyScoreNavProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const todayLocal = useMemo(() => formatLocalScoreDate(new Date()), []);

  const [hss7, setHss7] = useState<Uas7ScoreLevel>(0);
  const [iss7, setIss7] = useState<Uas7ScoreLevel>(0);
  const [note, setNote] = useState('');
  const [duplicateLocked, setDuplicateLocked] = useState(false);
  const [lastSubmittedTodayEntry, setLastSubmittedTodayEntry] =
    useState<Uas7HistoryEntry | null>(null);
  const [isEditingToday, setIsEditingToday] = useState(false);
  const [successMode, setSuccessMode] = useState<'create' | 'update' | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const eligibilityQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.eligibility(),
    queryFn: () => checkUas7Eligibility({ useMock }),
  });

  const activeMedicalRecordId =
    eligibilityQuery.data?.eligible && eligibilityQuery.data.medical_record_id
      ? eligibilityQuery.data.medical_record_id
      : undefined;

  const historyQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.history(
      activeMedicalRecordId
        ? { medical_record_id: activeMedicalRecordId }
        : undefined,
    ),
    queryFn: () =>
      getUas7History(
        activeMedicalRecordId
          ? { medical_record_id: activeMedicalRecordId }
          : undefined,
        { useMock },
      ),
    enabled: Boolean(activeMedicalRecordId),
  });

  const todayEntry = useMemo(
    () =>
      historyQuery.data?.find(entry => entry.score_date === todayLocal) ??
      lastSubmittedTodayEntry,
    [historyQuery.data, lastSubmittedTodayEntry, todayLocal],
  );

  useEffect(() => {
    if (todayEntry && !isEditingToday) {
      setHss7(todayEntry.hss7);
      setIss7(todayEntry.iss7);
      setNote(todayEntry.note ?? '');
    }
  }, [todayEntry, isEditingToday]);

  const alreadySubmittedToday = useMemo(
    () =>
      duplicateLocked ||
      Boolean(todayEntry) ||
      hasSubmittedForDate(historyQuery.data ?? [], todayLocal),
    [duplicateLocked, historyQuery.data, todayEntry, todayLocal],
  );

  const submitMutation = useMutation({
    mutationFn: () =>
      submitUas7DailyScore(
        {
          medical_record_id: activeMedicalRecordId ?? '',
          score_date: todayLocal,
          hss7,
          iss7,
          note: note.trim().length > 0 ? note.trim() : null,
        },
        {
          useMock,
          existingEntries: historyQuery.data,
        },
      ),
    onSuccess: async created => {
      setErrorMessage(null);
      setSuccessMode('create');
      setDuplicateLocked(true);
      setLastSubmittedTodayEntry(created);
      await queryClient.invalidateQueries({ queryKey: UAS7_QUERY_KEYS.all });
    },
    onError: error => {
      setSuccessMode(null);
      if (isDuplicateUas7Error(error)) {
        setDuplicateLocked(true);
        setErrorMessage(UAS7_DUPLICATE_ERROR_MESSAGE);
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Không thể gửi điểm UAS7. Vui lòng thử lại.',
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateUas7DailyScore(
        todayEntry?.id ?? '',
        { hss7, iss7 },
        { useMock },
      ),
    onSuccess: async updated => {
      setIsEditingToday(false);
      setErrorMessage(null);
      setSuccessMode('update');
      setLastSubmittedTodayEntry(prev => ({
        ...updated,
        note: todayEntry?.note ?? prev?.note ?? null,
      }));
      await queryClient.invalidateQueries({ queryKey: UAS7_QUERY_KEYS.all });
    },
    onError: error => {
      setSuccessMode(null);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Không thể cập nhật điểm UAS7. Vui lòng thử lại.',
      );
    },
  });

  const handleOpenHistory = () => {
    if (onNavigateHistory) {
      onNavigateHistory(activeMedicalRecordId);
      return;
    }
    navigation?.navigate('Uas7History', {
      medicalRecordId: activeMedicalRecordId,
    });
  };

  if (eligibilityQuery.isLoading) {
    return (
      <ScreenContainer
        testID="uas7-daily-score-screen"
        edges={['left', 'right']}
      >
        <StateView
          status="loading"
          loadingMessage="Đang kiểm tra điều kiện chấm điểm UAS7..."
        />
      </ScreenContainer>
    );
  }

  if (eligibilityQuery.isError) {
    return (
      <ScreenContainer
        testID="uas7-daily-score-screen"
        edges={['left', 'right']}
      >
        <StateView
          status="error"
          errorMessage={
            eligibilityQuery.error instanceof Error
              ? eligibilityQuery.error.message
              : 'Không thể kiểm tra điều kiện chấm điểm UAS7.'
          }
          onRetry={() => {
            eligibilityQuery.refetch();
          }}
        />
      </ScreenContainer>
    );
  }

  const eligibility = eligibilityQuery.data;
  if (!eligibility?.eligible || !activeMedicalRecordId) {
    return (
      <ScreenContainer
        testID="uas7-daily-score-screen"
        edges={['left', 'right']}
      >
        <View
          testID="uas7-ineligible-guide"
          style={[
            styles.guideCard,
            {
              backgroundColor: theme.colors.warningSurface,
              borderColor: theme.colors.warning,
              borderRadius: theme.radii.lg,
              padding: theme.spacing.lg,
            },
          ]}
        >
          <Text
            style={[
              styles.guideTitle,
              {
                color: theme.colors.warning,
                fontSize: theme.typography.title,
                marginBottom: theme.spacing.sm,
              },
            ]}
          >
            Chưa đủ điều kiện chấm điểm UAS7
          </Text>
          <Text
            style={[
              styles.guideText,
              {
                color: theme.colors.text,
                fontSize: theme.typography.body,
                marginBottom: theme.spacing.md,
              },
            ]}
          >
            {eligibility?.reason ??
              'Bạn cần có một hồ sơ bệnh án đang hoạt động trước khi bắt đầu chấm điểm UAS7 hằng ngày.'}
          </Text>
          <Text
            style={[
              styles.guideHint,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.label,
                marginBottom: theme.spacing.md,
              },
            ]}
          >
            Hướng dẫn: Vào mục Hồ sơ bệnh án để khai báo lượt khám mới, sau đó
            quay lại đây chấm điểm mỗi ngày.
          </Text>
          <LargeButton
            testID="uas7-go-history-button"
            label="Xem lịch sử UAS7"
            variant="outline"
            onPress={handleOpenHistory}
          />
        </View>
      </ScreenContainer>
    );
  }

  const dailyTotal = calculateDailyTotal(hss7, iss7);
  const isScoreSelectorDisabled = isEditingToday
    ? isOffline || updateMutation.isPending
    : isOffline || alreadySubmittedToday || submitMutation.isPending;
  const isNoteEditable =
    !isOffline &&
    !alreadySubmittedToday &&
    !isEditingToday &&
    !submitMutation.isPending;

  return (
    <ScreenContainer testID="uas7-daily-score-screen" edges={['left', 'right']}>
      <View
        style={[
          styles.summaryBanner,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderLeftColor: theme.colors.primary,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <View style={styles.summaryRow}>
          <View style={styles.summaryMetaCol}>
            <Text
              style={[
                styles.summaryLabel,
                {
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.label,
                },
              ]}
            >
              Tổng điểm hôm nay
            </Text>
            <Text
              style={[
                styles.tabularNums,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  marginTop: theme.spacing.xxs,
                },
              ]}
            >
              {`Ngày chấm điểm: ${todayLocal}`}
            </Text>
          </View>
          <Text
            style={[
              styles.totalScoreText,
              styles.tabularNums,
              {
                color: theme.colors.primary,
                fontSize: theme.typography.heading,
              },
            ]}
          >
            {`${dailyTotal}/6`}
          </Text>
        </View>
      </View>

      {successMode ? (
        <View
          testID="uas7-submit-success"
          style={[
            styles.noticeBanner,
            {
              backgroundColor: theme.colors.successSurface,
              borderColor: theme.colors.success,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.noticeText,
              {
                color: theme.colors.success,
                fontSize: theme.typography.label,
              },
            ]}
          >
            {successMode === 'update'
              ? 'Đã cập nhật điểm UAS7 hôm nay thành công.'
              : 'Đã lưu điểm UAS7 hôm nay thành công.'}
          </Text>
        </View>
      ) : null}

      {isEditingToday ? (
        <View
          testID="uas7-edit-mode-banner"
          style={[
            styles.noticeBanner,
            {
              backgroundColor: theme.colors.primarySoft,
              borderColor: theme.colors.primaryBorder,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.noticeText,
              {
                color: theme.colors.primary,
                fontSize: theme.typography.label,
              },
            ]}
          >
            {`Đang chỉnh sửa điểm UAS7 ngày ${todayLocal}`}
          </Text>
        </View>
      ) : alreadySubmittedToday ? (
        <View
          testID="uas7-duplicate-banner"
          style={[
            styles.noticeBanner,
            {
              backgroundColor: theme.colors.warningSurface,
              borderColor: theme.colors.warning,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.noticeText,
              {
                color: theme.colors.warning,
                fontSize: theme.typography.label,
              },
            ]}
          >
            {UAS7_DUPLICATE_ERROR_MESSAGE}
          </Text>
        </View>
      ) : null}

      {errorMessage && (!alreadySubmittedToday || isEditingToday) ? (
        <ErrorBanner
          testID="uas7-submit-error"
          message={errorMessage}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <ScoreSelector
        title="HSS7 — Mức độ ngứa"
        subtitle="Chọn mức độ ngứa trong 24 giờ qua (0 đến 3)"
        options={HSS7_OPTIONS}
        selected={hss7}
        onSelect={setHss7}
        disabled={isScoreSelectorDisabled}
        testIdPrefix="uas7-hss7-option"
      />

      <ScoreSelector
        title="ISS7 — Số lượng mảng sẩn phù"
        subtitle="Chọn số lượng mảng sẩn phù trong 24 giờ qua (0 đến 3)"
        options={ISS7_OPTIONS}
        selected={iss7}
        onSelect={setIss7}
        disabled={isScoreSelectorDisabled}
        testIdPrefix="uas7-iss7-option"
      />

      <FormField
        testID="uas7-note-input"
        label="Ghi chú (tùy chọn)"
        placeholder="Ví dụ: ngứa nhiều vào buổi tối, đã uống thuốc..."
        value={note}
        onChangeText={setNote}
        editable={isNoteEditable}
        helperText={
          isEditingToday
            ? 'Ghi chú giữ nguyên khi chỉnh sửa điểm trong ngày.'
            : undefined
        }
        multiline
        containerStyle={{ marginBottom: theme.spacing.lg }}
      />

      {isOffline ? (
        <Text
          testID="uas7-offline-submit-notice"
          style={[
            styles.offlineHint,
            {
              color: theme.colors.warning,
              fontSize: theme.typography.caption,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Nút gửi đang tạm khóa khi ngoại tuyến. Vui lòng kết nối mạng để nộp
          điểm UAS7.
        </Text>
      ) : null}

      <LargeButton
        testID="uas7-submit-button"
        label={
          isEditingToday
            ? 'Lưu thay đổi điểm hôm nay'
            : alreadySubmittedToday
            ? 'Đã chấm điểm hôm nay'
            : 'Gửi điểm UAS7 hôm nay'
        }
        onPress={() => {
          setErrorMessage(null);
          if (isEditingToday) {
            updateMutation.mutate();
            return;
          }
          submitMutation.mutate();
        }}
        loading={
          isEditingToday ? updateMutation.isPending : submitMutation.isPending
        }
        disabled={
          isEditingToday
            ? isOffline || updateMutation.isPending || !todayEntry?.id
            : isOffline || alreadySubmittedToday || submitMutation.isPending
        }
        style={{ marginBottom: theme.spacing.md }}
      />

      {alreadySubmittedToday && !isEditingToday ? (
        <LargeButton
          testID="uas7-edit-today-button"
          label="Chỉnh sửa điểm hôm nay"
          variant="outline"
          disabled={
            isOffline ||
            !todayEntry?.id ||
            submitMutation.isPending ||
            updateMutation.isPending
          }
          onPress={() => {
            if (todayEntry) {
              setHss7(todayEntry.hss7);
              setIss7(todayEntry.iss7);
              setNote(todayEntry.note ?? '');
            }
            setErrorMessage(null);
            setSuccessMode(null);
            setIsEditingToday(true);
          }}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {isEditingToday ? (
        <LargeButton
          testID="uas7-cancel-edit-button"
          label="Hủy chỉnh sửa"
          variant="outline"
          disabled={updateMutation.isPending}
          onPress={() => {
            if (todayEntry) {
              setHss7(todayEntry.hss7);
              setIss7(todayEntry.iss7);
              setNote(todayEntry.note ?? '');
            }
            setIsEditingToday(false);
            setErrorMessage(null);
          }}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <LargeButton
        testID="uas7-go-history-button"
        label="Xem lịch sử & Biểu đồ UAS7"
        variant="outline"
        onPress={handleOpenHistory}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  summaryBanner: {
    borderWidth: 1,
    borderLeftWidth: 4,
  },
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
    fontWeight: '600',
  },
  totalScoreText: {
    fontWeight: '700',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  section: {
    width: '100%',
  },
  sectionTitle: {
    fontWeight: '700',
  },
  sectionSubtitle: {
    marginTop: 2,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  optionButton: {
    width: '48%',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  severityDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  optionNumber: {
    fontWeight: '700',
  },
  optionDesc: {
    textAlign: 'center',
    marginTop: 2,
  },
  guideCard: {
    borderWidth: 1.5,
  },
  guideTitle: {
    fontWeight: '700',
  },
  guideText: {
    lineHeight: 22,
  },
  guideHint: {
    lineHeight: 20,
  },
  noticeBanner: {
    borderWidth: 1.5,
  },
  noticeText: {
    fontWeight: '600',
    lineHeight: 20,
  },
  offlineHint: {
    fontWeight: '600',
  },
});
