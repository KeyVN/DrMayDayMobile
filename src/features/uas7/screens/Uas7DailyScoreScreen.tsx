import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  Uas7HistoryEntry,
  Uas7ScoreLevel,
} from '../../../contracts/uas7.contract';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import {
  DatePickerField,
  ErrorBanner,
  FormField,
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
  SlidePillBadge,
} from '../../patient-screening/ui';
import {
  checkUas7Eligibility,
  getUas7CycleDetail,
  getUas7Cycles,
  getUas7History,
  isDuplicateUas7Error,
  submitUas7DailyScore,
  updateUas7DailyScore,
  UAS7_DUPLICATE_ERROR_MESSAGE,
  UAS7_QUERY_KEYS,
} from '../api/uas7Repository';
import {
  Uas7SevenDayStrip,
  getVietnameseWeekdayShort,
} from '../components/Uas7SevenDayStrip';
import {
  calculateDailyTotal,
  formatLocalScoreDate,
  hasSubmittedForDate,
} from '../utils/uas7Calculator';

interface ScoreRowOption {
  value: Uas7ScoreLevel;
  label: string;
  scoreLabel: string;
}

/**
 * Slide 16 (PL-A) wheal rows mapped to `hss7` (`hss_score` = Hive Severity Score / sẩn phù).
 */
const WHEAL_ROW_OPTIONS: readonly ScoreRowOption[] = [
  { value: 0, label: 'Không có', scoreLabel: '0đ' },
  { value: 1, label: 'Ít hơn 20 sẩn', scoreLabel: '1đ' },
  { value: 2, label: '20 – 50 sẩn', scoreLabel: '2đ' },
  { value: 3, label: 'Hơn 50 sẩn / mảng lớn', scoreLabel: '3đ' },
];

/**
 * Slide 9 (B.2) itch rows mapped to `iss7` (`iss_score` = Itch Severity Score / ngứa).
 */
const ITCH_ROW_OPTIONS: readonly ScoreRowOption[] = [
  { value: 0, label: 'Không ngứa', scoreLabel: '0đ' },
  { value: 1, label: 'Nhẹ — không ảnh hưởng sinh hoạt', scoreLabel: '1đ' },
  { value: 2, label: 'Ngứa vừa — có ảnh hưởng sinh hoạt', scoreLabel: '2đ' },
  { value: 3, label: 'Ngứa nặng — mất ngủ', scoreLabel: '3đ' },
];

export type Uas7DailyScoreNavProps = Partial<
  NativeStackScreenProps<Uas7StackParamList, 'Uas7DailyScore'>
> & {
  onNavigateHistory?: (medicalRecordId?: string) => void;
  onNavigateAas7Diary?: (params?: {
    medicalRecordId?: string;
    date?: string;
  }) => void;
  useMock?: boolean;
};

interface ScoreRowSelectorProps {
  title: string;
  options: readonly ScoreRowOption[];
  selected: Uas7ScoreLevel;
  onSelect: (value: Uas7ScoreLevel) => void;
  disabled: boolean;
  testIdPrefix: string;
}

function ScoreRowSelector({
  title,
  options,
  selected,
  onSelect,
  disabled,
  testIdPrefix,
}: ScoreRowSelectorProps): React.JSX.Element {
  return (
    <View style={styles.selectorSection}>
      <Text style={styles.selectorTitle}>{title}</Text>
      <View style={styles.rowList}>
        {options.map(option => {
          const isSelected = selected === option.value;
          return (
            <Pressable
              key={option.value}
              testID={`${testIdPrefix}-${option.value}`}
              accessibilityRole="button"
              accessibilityLabel={`${title} ${option.label} ${option.scoreLabel}`}
              accessibilityState={{ selected: isSelected, disabled }}
              disabled={disabled}
              onPress={() => onSelect(option.value)}
              style={({ pressed }) => [
                styles.scoreRow,
                isSelected
                  ? styles.scoreRowSelected
                  : styles.scoreRowUnselected,
                disabled ? styles.disabled : null,
                pressed && !disabled ? styles.pressed : null,
              ]}
            >
              <Text
                style={[
                  styles.scoreRowLabel,
                  isSelected
                    ? styles.scoreRowLabelSelected
                    : styles.scoreRowLabelUnselected,
                ]}
              >
                {option.label}
              </Text>
              <Text
                style={[
                  styles.scoreRowValue,
                  styles.tabularNums,
                  isSelected
                    ? styles.scoreRowValueSelected
                    : styles.scoreRowValueUnselected,
                ]}
              >
                {option.scoreLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const UAS7_LOCAL_NOTES_KEY_PREFIX = 'uas7-local-notes:';

function loadLocalUas7Notes(userId: string): Record<string, string | null> {
  if (!userId) {
    return {};
  }
  try {
    const raw = getMedicalMmkv().getString(
      `${UAS7_LOCAL_NOTES_KEY_PREFIX}${userId}`,
    );
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const result: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === 'string' || v === null) {
          result[k] = v;
        }
      }
      return result;
    }
  } catch {
    // Ignore corrupted local note cache
  }
  return {};
}

function persistLocalUas7Note(
  userId: string,
  scoreDate: string,
  noteValue: string | null,
): Record<string, string | null> {
  const next = { ...loadLocalUas7Notes(userId), [scoreDate]: noteValue };
  if (userId) {
    try {
      getMedicalMmkv().set(
        `${UAS7_LOCAL_NOTES_KEY_PREFIX}${userId}`,
        JSON.stringify(next),
      );
    } catch {
      // Best-effort encrypted local cache fallback
    }
  }
  return next;
}

/**
 * Slide 16 (PL-A) & Slide 9 (B.2): Teal-toned 7-day UAS7 daily diary screen
 * preserving full `uas7Repository` API, duplicate 1005/409 handling, edit mode,
 * backfill date picker, and top utility links to `Uas7History` / `Aas7Diary`.
 */
export function Uas7DailyScoreScreen({
  navigation,
  onNavigateHistory,
  onNavigateAas7Diary,
  useMock,
}: Uas7DailyScoreNavProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const sessionUserId = useSessionStore(
    state => state.user?.personId?.trim() || state.user?.id?.trim() || '',
  );
  const todayLocal = useMemo(() => formatLocalScoreDate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayLocal);

  const [hss7, setHss7] = useState<Uas7ScoreLevel>(0);
  const [iss7, setIss7] = useState<Uas7ScoreLevel>(0);
  const [note, setNote] = useState('');
  const [localNotesByDate, setLocalNotesByDate] = useState<
    Record<string, string | null>
  >(() => loadLocalUas7Notes(sessionUserId));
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

  const eligibilityRecordId =
    eligibilityQuery.data?.medical_record_id?.trim() ||
    eligibilityQuery.data?.active_record_id?.trim() ||
    '';
  const hasBlockingIneligibilityReason = Boolean(
    eligibilityQuery.data?.reason?.trim(),
  );
  const isEligible = Boolean(
    eligibilityQuery.data?.eligible ||
      (eligibilityRecordId && !hasBlockingIneligibilityReason),
  );
  const activeMedicalRecordId =
    isEligible && eligibilityRecordId ? eligibilityRecordId : undefined;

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

  const cyclesQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.cycles(),
    queryFn: () => getUas7Cycles(undefined, { useMock }),
    enabled: Boolean(activeMedicalRecordId),
  });

  const activeCycle = useMemo(() => {
    const list = cyclesQuery.data ?? [];
    return (
      list.find(
        c =>
          c.cycle_status === 'DANG_HOAT_DONG' ||
          c.cycle_status === 'DANG_THEO_DOI',
      ) ??
      list[list.length - 1] ??
      null
    );
  }, [cyclesQuery.data]);

  const activeCycleId = activeCycle?.cycle_id ?? '';
  const cycleDetailQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.cycleDetail(activeCycleId),
    queryFn: () => getUas7CycleDetail(activeCycleId, { useMock }),
    enabled: Boolean(activeCycleId),
  });

  const isTodaySelected = selectedDate === todayLocal;

  const todayEntry = useMemo(
    () =>
      historyQuery.data?.find(entry => entry.score_date === selectedDate) ??
      (lastSubmittedTodayEntry?.score_date === selectedDate
        ? lastSubmittedTodayEntry
        : null),
    [historyQuery.data, lastSubmittedTodayEntry, selectedDate],
  );

  const editableScoreId =
    todayEntry?.id?.trim() ||
    (isTodaySelected
      ? eligibilityQuery.data?.today_score_id?.trim() ?? ''
      : '');

  const resolvedStoredNote =
    todayEntry?.note !== undefined && todayEntry?.note !== null
      ? todayEntry.note
      : Object.prototype.hasOwnProperty.call(localNotesByDate, selectedDate)
      ? localNotesByDate[selectedDate] ?? ''
      : '';

  useEffect(() => {
    if ((todayEntry || editableScoreId) && !isEditingToday) {
      if (todayEntry) {
        setHss7(todayEntry.hss7);
        setIss7(todayEntry.iss7);
      }
      setNote(resolvedStoredNote);
    }
  }, [todayEntry, editableScoreId, isEditingToday, resolvedStoredNote]);

  const alreadySubmittedToday = useMemo(
    () =>
      duplicateLocked ||
      Boolean(todayEntry) ||
      Boolean(isTodaySelected && eligibilityQuery.data?.scored_today) ||
      hasSubmittedForDate(historyQuery.data ?? [], selectedDate),
    [
      duplicateLocked,
      eligibilityQuery.data?.scored_today,
      historyQuery.data,
      isTodaySelected,
      selectedDate,
      todayEntry,
    ],
  );

  const handleSelectedDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    setDuplicateLocked(false);
    setSuccessMode(null);
    setErrorMessage(null);
    setIsEditingToday(false);
    setLastSubmittedTodayEntry(null);
    const existingForDate = historyQuery.data?.find(
      entry => entry.score_date === nextDate,
    );
    if (existingForDate) {
      setHss7(existingForDate.hss7);
      setIss7(existingForDate.iss7);
      const nextNote =
        existingForDate.note !== undefined && existingForDate.note !== null
          ? existingForDate.note
          : localNotesByDate[nextDate] ?? '';
      setNote(nextNote);
    } else {
      setHss7(0);
      setIss7(0);
      setNote('');
    }
  };

  const submitMutation = useMutation({
    mutationFn: () =>
      submitUas7DailyScore(
        {
          medical_record_id: activeMedicalRecordId ?? '',
          score_date: selectedDate,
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
      const trimmedNote = note.trim().length > 0 ? note.trim() : null;
      setErrorMessage(null);
      setSuccessMode('create');
      setDuplicateLocked(true);
      const nextNotes = persistLocalUas7Note(
        sessionUserId,
        selectedDate,
        trimmedNote,
      );
      setLocalNotesByDate(nextNotes);
      setLastSubmittedTodayEntry({
        ...created,
        note: created.note ?? trimmedNote,
      });
      await queryClient.invalidateQueries({
        queryKey: UAS7_QUERY_KEYS.all,
        refetchType: 'all',
      });
    },
    onError: error => {
      setSuccessMode(null);
      if (isDuplicateUas7Error(error)) {
        setDuplicateLocked(true);
        setErrorMessage(UAS7_DUPLICATE_ERROR_MESSAGE);
        queryClient.invalidateQueries({
          queryKey: UAS7_QUERY_KEYS.eligibility(),
        });
        queryClient.invalidateQueries({
          queryKey: ['uas7', 'history'],
          refetchType: 'all',
        });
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
    mutationFn: () => {
      const trimmedNote = note.trim().length > 0 ? note.trim() : null;
      return updateUas7DailyScore(
        editableScoreId,
        { hss7, iss7, note: trimmedNote },
        { useMock },
      );
    },
    onSuccess: async updated => {
      const trimmedNote = note.trim().length > 0 ? note.trim() : null;
      setIsEditingToday(false);
      setErrorMessage(null);
      setSuccessMode('update');
      const nextNotes = persistLocalUas7Note(
        sessionUserId,
        selectedDate,
        trimmedNote,
      );
      setLocalNotesByDate(nextNotes);
      setLastSubmittedTodayEntry({
        ...updated,
        note: updated.note ?? trimmedNote,
      });
      await queryClient.invalidateQueries({
        queryKey: UAS7_QUERY_KEYS.all,
        refetchType: 'all',
      });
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

  const handleOpenAas7Diary = () => {
    const params = {
      medicalRecordId: activeMedicalRecordId,
      date: selectedDate,
    };
    if (onNavigateAas7Diary) {
      onNavigateAas7Diary(params);
      return;
    }
    navigation?.navigate('Aas7Diary', params);
  };

  if (eligibilityQuery.isLoading) {
    return (
      <SlideFlowShell
        testID="uas7-daily-score-screen"
        tone="teal"
        eyebrow="PHỤ LỤC A · UAS7"
        badges={<SlidePillBadge label="ĐÃ CÓ TRÊN APP" variant="app" />}
        scrollable={false}
      >
        <StateView
          status="loading"
          loadingMessage="Đang kiểm tra điều kiện chấm điểm UAS7..."
        />
      </SlideFlowShell>
    );
  }

  if (eligibilityQuery.isError) {
    return (
      <SlideFlowShell
        testID="uas7-daily-score-screen"
        tone="teal"
        eyebrow="PHỤ LỤC A · UAS7"
        badges={<SlidePillBadge label="ĐÃ CÓ TRÊN APP" variant="app" />}
        scrollable={false}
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
      </SlideFlowShell>
    );
  }

  const eligibility = eligibilityQuery.data;
  if (!isEligible || !activeMedicalRecordId) {
    return (
      <SlideFlowShell
        testID="uas7-daily-score-screen"
        tone="teal"
        eyebrow="PHỤ LỤC A · UAS7"
        badges={<SlidePillBadge label="ĐÃ CÓ TRÊN APP" variant="app" />}
        title="Nhật ký 7 ngày"
        primaryLabel="Xem lịch sử UAS7"
        onPrimaryPress={handleOpenHistory}
      >
        <View testID="uas7-ineligible-guide">
          <SlideNoteCallout
            variant="danger"
            title="Chưa đủ điều kiện chấm điểm UAS7"
            body={
              eligibility?.reason ??
              'Bạn cần có một hồ sơ bệnh án đang hoạt động trước khi bắt đầu chấm điểm UAS7 hằng ngày.'
            }
          />
          <View style={styles.guideHintWrap}>
            <SlideNoteCallout
              variant="sand"
              body="Hướng dẫn: Vào mục Hồ sơ bệnh án để khai báo lượt khám mới, sau đó quay lại đây chấm điểm mỗi ngày."
            />
          </View>
          <View style={styles.ineligibleActions}>
            <Pressable
              testID="uas7-ineligible-aas7-btn"
              accessibilityRole="button"
              onPress={handleOpenAas7Diary}
              style={({ pressed }) => [
                styles.secondaryActionButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryActionText}>
                Mở Nhật ký Phù mạch (AAS7)
              </Text>
            </Pressable>
            <Pressable
              testID="uas7-ineligible-records-btn"
              accessibilityRole="button"
              onPress={() => {
                const parent = navigation?.getParent?.() as
                  | { navigate?: (screen: string) => void }
                  | undefined;
                parent?.navigate?.('HomeRecords');
              }}
              style={({ pressed }) => [
                styles.ineligibleLinkBtn,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.ineligibleLinkText}>Về Hồ sơ bệnh án</Text>
            </Pressable>
          </View>
        </View>
      </SlideFlowShell>
    );
  }

  const dailyTotal = calculateDailyTotal(hss7, iss7);
  const isScoreSelectorDisabled = isEditingToday
    ? isOffline || updateMutation.isPending
    : isOffline || alreadySubmittedToday || submitMutation.isPending;
  const isNoteEditable =
    !isOffline &&
    ((!alreadySubmittedToday && !submitMutation.isPending) ||
      (isEditingToday && !updateMutation.isPending));

  const formattedSelectedDate = formatDisplayDate(selectedDate);
  const weekdayShort = getVietnameseWeekdayShort(selectedDate);

  const primaryLabel = isEditingToday
    ? `Lưu thay đổi ${weekdayShort || formattedSelectedDate}`
    : alreadySubmittedToday
    ? `Đã lưu ngày ${weekdayShort || formattedSelectedDate}`
    : weekdayShort
    ? `Lưu ngày ${weekdayShort}`
    : `Lưu ngày ${formattedSelectedDate}`;

  const isPrimaryDisabled = isEditingToday
    ? isOffline || updateMutation.isPending || !editableScoreId
    : isOffline || alreadySubmittedToday || submitMutation.isPending;

  const handlePrimaryPress = () => {
    setErrorMessage(null);
    if (isEditingToday) {
      updateMutation.mutate();
      return;
    }
    submitMutation.mutate();
  };

  const isPrimaryBusy = isEditingToday
    ? updateMutation.isPending
    : submitMutation.isPending;

  return (
    <SlideFlowShell
      testID="uas7-daily-score-screen"
      tone="teal"
      eyebrow="PHỤ LỤC A · UAS7"
      badges={<SlidePillBadge label="ĐÃ CÓ TRÊN APP" variant="app" />}
      title="Nhật ký 7 ngày"
      footerExtra={
        <View style={styles.footerStack}>
          {isOffline ? (
            <Text
              testID="uas7-offline-submit-notice"
              style={styles.offlineHint}
            >
              Nút gửi đang tạm khóa khi ngoại tuyến. Vui lòng kết nối mạng để
              nộp điểm UAS7.
            </Text>
          ) : null}
          <Pressable
            testID="uas7-submit-button"
            accessibilityRole="button"
            accessibilityState={{
              disabled: isPrimaryDisabled || isPrimaryBusy,
              busy: isPrimaryBusy,
            }}
            disabled={isPrimaryDisabled || isPrimaryBusy}
            onPress={handlePrimaryPress}
            style={({ pressed }) => [
              styles.footerPrimaryButton,
              isPrimaryDisabled || isPrimaryBusy
                ? styles.footerPrimaryDisabled
                : null,
              pressed && !(isPrimaryDisabled || isPrimaryBusy)
                ? styles.pressed
                : null,
            ]}
          >
            {isPrimaryBusy ? (
              <ActivityIndicator color={SLIDE_COLORS.onSolid} />
            ) : (
              <Text
                numberOfLines={1}
                style={[
                  styles.footerPrimaryLabel,
                  isPrimaryDisabled ? styles.footerPrimaryLabelDisabled : null,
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

        <View style={styles.utilityRow}>
          <View style={styles.utilityLeft}>
            <Pressable
              testID="uas7-go-history-button"
              accessibilityRole="button"
              onPress={handleOpenHistory}
              style={({ pressed }) => [
                styles.utilityLink,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.utilityLinkText}>Lịch sử</Text>
            </Pressable>
            <Pressable
              testID="uas7-open-aas7-diary-button"
              accessibilityRole="button"
              onPress={handleOpenAas7Diary}
              style={({ pressed }) => [
                styles.utilityLink,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.utilityLinkText}>AAS7</Text>
            </Pressable>
          </View>

          <View style={styles.utilityRight}>
            <DatePickerField
              testID="uas7-score-date-input"
              label="Chọn ngày chấm hoặc điền bù"
              value={selectedDate}
              maxDate={todayLocal}
              compact
              disabled={
                isEditingToday ||
                submitMutation.isPending ||
                updateMutation.isPending
              }
              onChange={handleSelectedDateChange}
            />
            <View style={styles.dailyScorePill}>
              <Text style={[styles.dailyScorePillText, styles.tabularNums]}>
                {`${dailyTotal}/6`}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.hiddenSrMeta}>
          {`Ngày chấm điểm: ${formattedSelectedDate}`}
        </Text>

        <Uas7SevenDayStrip
          entries={historyQuery.data ?? []}
          cycle={cycleDetailQuery.data ?? activeCycle}
          referenceDate={selectedDate}
          selectedDate={selectedDate}
          hideHeader
          onSelectDate={
            isEditingToday ||
            submitMutation.isPending ||
            updateMutation.isPending
              ? undefined
              : handleSelectedDateChange
          }
          title="Tiến độ 7 ngày"
        />

        {successMode ? (
          <SlideNoteCallout
            testID="uas7-submit-success"
            variant="teal"
            body={
              successMode === 'update'
                ? isTodaySelected
                  ? 'Đã cập nhật điểm UAS7 hôm nay thành công.'
                  : `Đã cập nhật điểm UAS7 ngày ${formattedSelectedDate} thành công.`
                : isTodaySelected
                ? 'Đã lưu điểm UAS7 hôm nay thành công.'
                : `Đã lưu điểm UAS7 ngày ${formattedSelectedDate} thành công.`
            }
          />
        ) : null}

        {isEditingToday ? (
          <SlideNoteCallout
            testID="uas7-edit-mode-banner"
            variant="teal"
            body={`Đang chỉnh sửa điểm UAS7 ngày ${formattedSelectedDate}`}
          />
        ) : alreadySubmittedToday ? (
          <SlideNoteCallout
            testID="uas7-duplicate-banner"
            variant="sand"
            body={UAS7_DUPLICATE_ERROR_MESSAGE}
          />
        ) : null}

        {errorMessage && (!alreadySubmittedToday || isEditingToday) ? (
          <ErrorBanner testID="uas7-submit-error" message={errorMessage} />
        ) : null}

        <ScoreRowSelector
          title="Hôm nay bạn có bao nhiêu sẩn phù?"
          options={WHEAL_ROW_OPTIONS}
          selected={hss7}
          onSelect={setHss7}
          disabled={isScoreSelectorDisabled}
          testIdPrefix="uas7-hss7-option"
        />

        <SlideNoteCallout
          testID="uas7-formula-note"
          variant="teal"
          body="Sẩn phù (HSS) + ngứa (ISS) = điểm UAS ngày. Cộng 7 ngày ra UAS7."
        />

        <ScoreRowSelector
          title="Mức độ ngứa hôm nay"
          options={ITCH_ROW_OPTIONS}
          selected={iss7}
          onSelect={setIss7}
          disabled={isScoreSelectorDisabled}
          testIdPrefix="uas7-iss7-option"
        />

        <FormField
          testID="uas7-note-input"
          label="Ghi chú (tùy chọn)"
          value={note}
          onChangeText={setNote}
          editable={isNoteEditable}
          multiline
        />

        {alreadySubmittedToday && !isEditingToday ? (
          <Pressable
            testID="uas7-edit-today-button"
            accessibilityRole="button"
            accessibilityState={{
              disabled:
                isOffline ||
                !editableScoreId ||
                submitMutation.isPending ||
                updateMutation.isPending,
            }}
            disabled={
              isOffline ||
              !editableScoreId ||
              submitMutation.isPending ||
              updateMutation.isPending
            }
            onPress={() => {
              if (todayEntry) {
                setHss7(todayEntry.hss7);
                setIss7(todayEntry.iss7);
              }
              setNote(resolvedStoredNote);
              setErrorMessage(null);
              setSuccessMode(null);
              setIsEditingToday(true);
            }}
            style={({ pressed }) => [
              styles.secondaryActionButton,
              isOffline || !editableScoreId ? styles.disabled : null,
              pressed && !isOffline && editableScoreId ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryActionText}>
              {isTodaySelected
                ? 'Chỉnh sửa điểm hôm nay'
                : `Chỉnh sửa điểm ngày ${formattedSelectedDate}`}
            </Text>
          </Pressable>
        ) : null}

        {isEditingToday ? (
          <Pressable
            testID="uas7-cancel-edit-button"
            accessibilityRole="button"
            accessibilityState={{ disabled: updateMutation.isPending }}
            disabled={updateMutation.isPending}
            onPress={() => {
              if (todayEntry) {
                setHss7(todayEntry.hss7);
                setIss7(todayEntry.iss7);
              }
              setNote(resolvedStoredNote);
              setIsEditingToday(false);
              setErrorMessage(null);
            }}
            style={({ pressed }) => [
              styles.secondaryActionButton,
              updateMutation.isPending ? styles.disabled : null,
              pressed && !updateMutation.isPending ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryActionText}>Hủy chỉnh sửa</Text>
          </Pressable>
        ) : null}
      </View>
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  contentStack: {
    gap: 10,
    paddingBottom: 24,
  },
  guideHintWrap: {
    marginTop: 8,
  },
  ineligibleActions: {
    marginTop: 14,
    gap: 8,
  },
  ineligibleLinkBtn: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ineligibleLinkText: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  utilityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  utilityRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  utilityLink: {
    minHeight: 32,
    borderRadius: 8,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.tealBorder,
    backgroundColor: SLIDE_COLORS.tealSoft,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  utilityLinkText: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 12,
    lineHeight: 15,
  },
  dailyScorePill: {
    minHeight: 32,
    borderRadius: 8,
    backgroundColor: SLIDE_COLORS.tealSoft,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  dailyScorePillText: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 12,
    lineHeight: 15,
  },
  hiddenSrMeta: {
    fontSize: 11,
    lineHeight: 14,
    color: SLIDE_COLORS.textMuted,
    marginTop: -6,
  },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.tealSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  summaryMetaCol: {
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  summaryDate: {
    color: SLIDE_COLORS.tealNoteText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  totalScoreText: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 26,
    lineHeight: 30,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  selectorSection: {
    gap: 7,
  },
  selectorTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  rowList: {
    gap: 7,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  scoreRowSelected: {
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  scoreRowUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  scoreRowLabel: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  scoreRowLabelSelected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  scoreRowLabelUnselected: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  scoreRowValue: {
    fontSize: 15,
    lineHeight: 20,
  },
  scoreRowValueSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  scoreRowValueUnselected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  secondaryActionButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryActionText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 15,
    lineHeight: 20,
  },
  offlineHint: {
    color: SLIDE_COLORS.dangerText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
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
    backgroundColor: SLIDE_COLORS.teal,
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
