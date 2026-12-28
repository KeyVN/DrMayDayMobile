import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type {
  Uas7CycleDetailResponse,
  Uas7CycleResponse,
  Uas7DailyStatus,
  Uas7HistoryEntry,
  Uas7ScoreResponse,
} from '../../../contracts/uas7.contract';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlidePillBadge,
  type SlidePillBadgeVariant,
} from '../../patient-screening/ui';
import {
  addDaysToScoreDate,
  formatLocalScoreDate,
  getUas7SeverityLabel,
} from '../utils/uas7Calculator';

export interface Uas7SevenDayStripProps {
  entries?: readonly Uas7HistoryEntry[];
  cycle?: Uas7CycleDetailResponse | Uas7CycleResponse | null;
  referenceDate?: string;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  title?: string;
  hideHeader?: boolean;
  testID?: string;
}

interface DaySlot {
  dayNumber: number;
  dayCode: string;
  weekdayLabel: string;
  scoreDate: string;
  totalScore: number | null;
  dailyStatus: Uas7DailyStatus | null;
  isSelected: boolean;
}

const WEEKDAY_SHORT_VI: readonly string[] = [
  'CN',
  'T2',
  'T3',
  'T4',
  'T5',
  'T6',
  'T7',
];

export function getVietnameseWeekdayShort(scoreDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(scoreDate);
  if (!match) {
    return '';
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return WEEKDAY_SHORT_VI[utcDay] ?? '';
}

function isCycleDetail(
  cycle: Uas7CycleDetailResponse | Uas7CycleResponse | null | undefined,
): cycle is Uas7CycleDetailResponse {
  return Boolean(cycle && 'logs' in cycle && Array.isArray(cycle.logs));
}

function getWeeklyBadgeVariant(total: number): SlidePillBadgeVariant {
  if (total === 0) {
    return 'auto';
  }
  if (total <= 15) {
    return 'acute';
  }
  if (total <= 27) {
    return 'draft';
  }
  return 'new';
}

function normalizeLogToSlotData(log: Uas7ScoreResponse): {
  scoreDate: string;
  totalScore: number;
  cycleDayNumber: number | null;
  dailyStatus: Uas7DailyStatus | null;
} {
  return {
    scoreDate: log.score_date,
    totalScore: log.total_score,
    cycleDayNumber: log.cycle_day_number,
    dailyStatus: log.daily_status,
  };
}

function normalizeEntryToSlotData(entry: Uas7HistoryEntry): {
  scoreDate: string;
  totalScore: number;
  cycleDayNumber: number | null;
  dailyStatus: Uas7DailyStatus | null;
} {
  return {
    scoreDate: entry.score_date,
    totalScore: entry.daily_total,
    cycleDayNumber: entry.cycle_day_number ?? null,
    dailyStatus: entry.daily_status ?? null,
  };
}

/**
 * Slide 16 (PL-A): Flat Teal-toned 7-day strip showing Vietnamese weekdays (`T2..CN`),
 * solid Teal filled tiles for scored days, Teal-outlined active tile for the selected
 * day, and optional tap-to-backfill selection while keeping backward compatibility
 * with `Uas7HistoryScreen`.
 */
export function Uas7SevenDayStrip({
  entries = [],
  cycle = null,
  referenceDate,
  selectedDate,
  onSelectDate,
  title = 'Dải 7 ngày chu kỳ UAS7',
  hideHeader = false,
  testID = 'uas7-seven-day-strip',
}: Uas7SevenDayStripProps): React.JSX.Element {
  const todayLocal = useMemo(() => formatLocalScoreDate(new Date()), []);
  const anchorDate = selectedDate ?? referenceDate ?? todayLocal;

  const { slots, totalScore, scoredCount } = useMemo(() => {
    const anchorYmd = anchorDate.slice(0, 10);
    const cycleStart =
      cycle?.start_date && cycle.start_date.length >= 10
        ? cycle.start_date.slice(0, 10)
        : null;
    const isWithinCycle = Boolean(
      cycleStart && anchorYmd <= addDaysToScoreDate(cycleStart, 6),
    );
    const startDate =
      isWithinCycle && cycleStart
        ? cycleStart
        : addDaysToScoreDate(anchorYmd, -6);

    const sourceItems = isCycleDetail(cycle)
      ? cycle.logs.map(normalizeLogToSlotData)
      : entries
          .filter(entry =>
            isWithinCycle && cycle?.cycle_id && entry.cycle_id
              ? entry.cycle_id === cycle.cycle_id
              : true,
          )
          .map(normalizeEntryToSlotData);

    const byDayNumber = new Map<number, (typeof sourceItems)[number]>();
    const byDate = new Map<string, (typeof sourceItems)[number]>();

    for (const item of sourceItems) {
      if (
        isWithinCycle &&
        item.cycleDayNumber &&
        item.cycleDayNumber >= 1 &&
        item.cycleDayNumber <= 7
      ) {
        byDayNumber.set(item.cycleDayNumber, item);
      }
      byDate.set(item.scoreDate.slice(0, 10), item);
    }

    const builtSlots: DaySlot[] = Array.from({ length: 7 }, (_, idx) => {
      const dayNumber = idx + 1;
      const expectedDate = addDaysToScoreDate(startDate, idx);
      const match = isWithinCycle
        ? byDayNumber.get(dayNumber) ?? byDate.get(expectedDate)
        : byDate.get(expectedDate);
      const slotDate = match?.scoreDate ?? expectedDate;
      return {
        dayNumber,
        dayCode: `N${dayNumber}`,
        weekdayLabel: getVietnameseWeekdayShort(slotDate) || `N${dayNumber}`,
        scoreDate: slotDate,
        totalScore: match ? match.totalScore : null,
        dailyStatus: match?.dailyStatus ?? null,
        isSelected: slotDate.slice(0, 10) === anchorYmd,
      };
    });

    let sum = 0;
    let count = 0;
    for (const slot of builtSlots) {
      if (slot.totalScore !== null) {
        sum += slot.totalScore;
        count += 1;
      }
    }

    return { slots: builtSlots, totalScore: sum, scoredCount: count };
  }, [anchorDate, cycle, entries]);

  const severityLabel = getUas7SeverityLabel(totalScore);

  return (
    <View testID={testID} style={styles.container}>
      {!hideHeader ? (
        <View style={styles.headerRow}>
          <View style={styles.headerTitleCol}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[styles.subtitleMeta, styles.tabularNums]}>
              {`${scoredCount}/7 ngày đã chấm`}
            </Text>
          </View>

          <View style={styles.totalCol}>
            <Text
              testID={`${testID}-total`}
              style={[styles.totalValue, styles.tabularNums]}
            >
              {`${totalScore}/42`}
            </Text>
            <SlidePillBadge
              testID={`${testID}-severity`}
              label={severityLabel}
              variant={getWeeklyBadgeVariant(totalScore)}
            />
          </View>
        </View>
      ) : null}

      <View style={styles.stripRow}>
        {slots.map(slot => {
          const isScored = slot.totalScore !== null;
          const isFuture = slot.scoreDate > todayLocal;
          const canSelect = Boolean(onSelectDate) && !isFuture;

          const statusDotStyle =
            slot.dailyStatus === 'KHONG_HOP_LE'
              ? styles.statusDotDanger
              : slot.dailyStatus === 'HOP_LE'
              ? styles.statusDotOk
              : null;

          const tileStyle = [
            styles.dayCell,
            slot.isSelected
              ? styles.dayCellSelected
              : isScored
              ? styles.dayCellScored
              : styles.dayCellUnscored,
            isScored && slot.isSelected ? styles.dayCellScoredSelected : null,
            isFuture ? styles.dayCellFuture : null,
          ];

          const content = (
            <>
              <Text
                style={[
                  styles.dayLabel,
                  slot.isSelected
                    ? styles.dayLabelSelected
                    : isScored
                    ? styles.dayLabelScored
                    : styles.dayLabelUnscored,
                ]}
                numberOfLines={1}
              >
                {slot.weekdayLabel}
              </Text>
              <Text
                style={[
                  styles.dayScore,
                  styles.tabularNums,
                  slot.isSelected
                    ? styles.dayScoreSelected
                    : isScored
                    ? styles.dayScoreScored
                    : styles.dayScoreUnscored,
                ]}
              >
                {isScored ? String(slot.totalScore) : '·'}
              </Text>
              {statusDotStyle ? (
                <View
                  testID={`${testID}-status-${slot.dayNumber}`}
                  style={[styles.statusDot, statusDotStyle]}
                />
              ) : null}
              {slot.isSelected ? (
                <View
                  testID={`${testID}-active-bar-${slot.dayNumber}`}
                  style={[styles.activeBar, styles.activeBarTeal]}
                />
              ) : null}
            </>
          );

          const a11yLabel = `${slot.dayCode} (${slot.weekdayLabel}) ${
            isScored ? `${slot.totalScore} trên 6 điểm` : 'chưa chấm điểm'
          }${slot.isSelected ? ', đang chọn' : ''}`;

          if (canSelect) {
            return (
              <Pressable
                key={slot.dayCode}
                testID={`${testID}-day-${slot.dayNumber}`}
                accessibilityRole="button"
                accessibilityLabel={a11yLabel}
                accessibilityState={{ selected: slot.isSelected }}
                onPress={() => onSelectDate?.(slot.scoreDate)}
                style={({ pressed }) => [
                  ...tileStyle,
                  pressed ? styles.pressed : null,
                ]}
              >
                {content}
              </Pressable>
            );
          }

          return (
            <View
              key={slot.dayCode}
              testID={`${testID}-day-${slot.dayNumber}`}
              accessibilityLabel={a11yLabel}
              style={tileStyle}
            >
              {content}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  totalCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 13,
    lineHeight: 18,
  },
  subtitleMeta: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
  },
  totalValue: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 18,
    lineHeight: 22,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  stripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayCell: {
    flex: 1,
    minHeight: 58,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    position: 'relative',
  },
  dayCellScored: {
    backgroundColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.teal,
  },
  dayCellScoredSelected: {
    borderWidth: 2.5,
    borderColor: SLIDE_COLORS.teal,
    backgroundColor: SLIDE_COLORS.surface,
  },
  activeBar: {
    position: 'absolute',
    bottom: 4,
    width: 18,
    height: 3,
    borderRadius: 2,
  },
  activeBarTeal: {
    backgroundColor: SLIDE_COLORS.tealDark,
  },
  dayCellSelected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.teal,
  },
  dayCellUnscored: {
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
  },
  dayCellFuture: {
    opacity: 0.65,
  },
  dayLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  dayLabelScored: {
    color: SLIDE_COLORS.onSolidMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  dayLabelSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  dayLabelUnscored: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  dayScore: {
    marginTop: 4,
    fontSize: 16,
    lineHeight: 20,
  },
  dayScoreScored: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
  },
  dayScoreSelected: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
  },
  dayScoreUnscored: {
    color: SLIDE_COLORS.textDisabled,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  statusDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusDotOk: {
    backgroundColor: SLIDE_COLORS.autoBg,
  },
  statusDotDanger: {
    backgroundColor: SLIDE_COLORS.danger,
  },
  pressed: {
    opacity: 0.85,
  },
});
