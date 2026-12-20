import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type {
  Uas7CycleDetailResponse,
  Uas7CycleResponse,
  Uas7DailyStatus,
  Uas7HistoryEntry,
  Uas7ScoreResponse,
} from '../../../contracts/uas7.contract';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { StatusBadge, WarmCard, type StatusBadgeTone } from '../../../core/ui';
import {
  addDaysToScoreDate,
  formatLocalScoreDate,
  getUas7SeverityLabel,
} from '../utils/uas7Calculator';

export interface Uas7SevenDayStripProps {
  entries?: readonly Uas7HistoryEntry[];
  cycle?: Uas7CycleDetailResponse | Uas7CycleResponse | null;
  referenceDate?: string;
  title?: string;
  testID?: string;
}

interface DaySlot {
  dayNumber: number;
  label: string;
  scoreDate: string | null;
  totalScore: number | null;
  dailyStatus: Uas7DailyStatus | null;
  isToday: boolean;
}

function isCycleDetail(
  cycle: Uas7CycleDetailResponse | Uas7CycleResponse | null | undefined,
): cycle is Uas7CycleDetailResponse {
  return Boolean(cycle && 'logs' in cycle && Array.isArray(cycle.logs));
}

function getDailyPalette(
  score: number,
  theme: ThemeTokens,
): { accent: string; surface: string } {
  if (score <= 0) {
    return {
      accent: theme.colors.severity0,
      surface: theme.colors.severity0Surface,
    };
  }
  if (score <= 2) {
    return {
      accent: theme.colors.severity1,
      surface: theme.colors.severity1Surface,
    };
  }
  if (score <= 4) {
    return {
      accent: theme.colors.severity2,
      surface: theme.colors.severity2Surface,
    };
  }
  return {
    accent: theme.colors.severity3,
    surface: theme.colors.severity3Surface,
  };
}

function getWeeklyBadgeTone(total: number): StatusBadgeTone {
  if (total === 0) {
    return 'ok';
  }
  if (total <= 15) {
    return 'teal';
  }
  if (total <= 27) {
    return 'wait';
  }
  return 'danger';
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
 * 7-day UAS7 cycle strip (`N1`–`N7`) styled with Warm Paper V3 severity tokens.
 */
export function Uas7SevenDayStrip({
  entries = [],
  cycle = null,
  referenceDate,
  title = 'Dải 7 ngày chu kỳ UAS7',
  testID = 'uas7-seven-day-strip',
}: Uas7SevenDayStripProps): React.JSX.Element {
  const theme = useTheme();
  const todayLocal = useMemo(() => formatLocalScoreDate(new Date()), []);
  const anchorDate = referenceDate ?? todayLocal;

  const { slots, totalScore, scoredCount } = useMemo(() => {
    const startDate =
      cycle?.start_date && cycle.start_date.length >= 10
        ? cycle.start_date.slice(0, 10)
        : addDaysToScoreDate(anchorDate, -6);

    const sourceItems = isCycleDetail(cycle)
      ? cycle.logs.map(normalizeLogToSlotData)
      : entries
          .filter(entry =>
            cycle?.cycle_id && entry.cycle_id
              ? entry.cycle_id === cycle.cycle_id
              : true,
          )
          .map(normalizeEntryToSlotData);

    const byDayNumber = new Map<number, (typeof sourceItems)[number]>();
    const byDate = new Map<string, (typeof sourceItems)[number]>();

    for (const item of sourceItems) {
      if (
        item.cycleDayNumber &&
        item.cycleDayNumber >= 1 &&
        item.cycleDayNumber <= 7
      ) {
        byDayNumber.set(item.cycleDayNumber, item);
      }
      byDate.set(item.scoreDate, item);
    }

    const builtSlots: DaySlot[] = Array.from({ length: 7 }, (_, idx) => {
      const dayNumber = idx + 1;
      const expectedDate = addDaysToScoreDate(startDate, idx);
      const match = byDayNumber.get(dayNumber) ?? byDate.get(expectedDate);
      const slotDate = match?.scoreDate ?? expectedDate;
      return {
        dayNumber,
        label: `N${dayNumber}`,
        scoreDate: slotDate,
        totalScore: match ? match.totalScore : null,
        dailyStatus: match?.dailyStatus ?? null,
        isToday: slotDate === anchorDate || slotDate === todayLocal,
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
  }, [anchorDate, cycle, entries, todayLocal]);

  const severityLabel = getUas7SeverityLabel(totalScore);

  return (
    <WarmCard testID={testID} style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerTitleCol}>
          <Text
            style={[
              styles.title,
              {
                color: theme.colors.text,
                fontSize: theme.typography.label,
                fontFamily: theme.typography.fontFamily.bold,
              },
            ]}
          >
            {title}
          </Text>
          <Text
            style={[
              styles.tabularNums,
              styles.subtitleMeta,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            {`${scoredCount}/7 ngày đã chấm`}
          </Text>
        </View>

        <View style={styles.totalCol}>
          <Text
            testID={`${testID}-total`}
            style={[
              styles.totalValue,
              styles.tabularNums,
              {
                color: theme.colors.primary,
                fontSize: theme.typography.title,
                fontFamily: theme.typography.fontFamily.extrabold,
              },
            ]}
          >
            {`${totalScore}/42`}
          </Text>
          <StatusBadge
            testID={`${testID}-severity`}
            label={severityLabel}
            tone={getWeeklyBadgeTone(totalScore)}
          />
        </View>
      </View>

      <View style={[styles.stripRow, { marginTop: theme.spacing.sm }]}>
        {slots.map(slot => {
          const isScored = slot.totalScore !== null;
          const palette = isScored
            ? getDailyPalette(slot.totalScore ?? 0, theme)
            : null;
          const borderColor = slot.isToday
            ? theme.colors.primary
            : palette
            ? palette.accent
            : theme.colors.border;
          const backgroundColor = palette
            ? palette.surface
            : theme.colors.surfaceSubtle;

          const statusDotColor =
            slot.dailyStatus === 'KHONG_HOP_LE'
              ? theme.colors.danger
              : slot.dailyStatus === 'HOP_LE'
              ? theme.colors.success
              : null;

          return (
            <View
              key={slot.label}
              testID={`${testID}-day-${slot.dayNumber}`}
              accessibilityLabel={`${slot.label} ${
                isScored ? `${slot.totalScore} trên 6 điểm` : 'chưa chấm điểm'
              }${slot.isToday ? ', hôm nay' : ''}`}
              style={[
                styles.dayCell,
                slot.isToday ? styles.dayCellToday : styles.dayCellDefault,
                isScored || slot.isToday
                  ? styles.dayCellSolid
                  : styles.dayCellDashed,
                {
                  borderColor,
                  backgroundColor,
                  borderRadius: theme.radii.sm,
                },
              ]}
            >
              <Text
                style={[
                  styles.dayLabel,
                  {
                    color: slot.isToday
                      ? theme.colors.primary
                      : theme.colors.textSecondary,
                    fontSize: theme.typography.caption,
                    fontFamily: slot.isToday
                      ? theme.typography.fontFamily.extrabold
                      : theme.typography.fontFamily.semibold,
                  },
                ]}
              >
                {slot.label}
              </Text>
              <Text
                style={[
                  styles.dayScore,
                  styles.tabularNums,
                  {
                    color: palette ? palette.accent : theme.colors.textMuted,
                    fontSize: theme.typography.body,
                    fontFamily: theme.typography.fontFamily.extrabold,
                  },
                ]}
              >
                {isScored ? String(slot.totalScore) : '—'}
              </Text>
              {statusDotColor ? (
                <View
                  testID={`${testID}-status-${slot.dayNumber}`}
                  style={[
                    styles.statusDot,
                    { backgroundColor: statusDotColor },
                  ]}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </WarmCard>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitleCol: {
    flex: 1,
  },
  totalCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  title: {
    fontWeight: '700',
  },
  totalValue: {
    fontWeight: '800',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  subtitleMeta: {
    marginTop: 2,
  },
  stripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayCell: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    position: 'relative',
  },
  dayCellToday: {
    borderWidth: 2,
  },
  dayCellDefault: {
    borderWidth: 1,
  },
  dayCellSolid: {
    borderStyle: 'solid',
  },
  dayCellDashed: {
    borderStyle: 'dashed',
  },
  dayLabel: {
    fontWeight: '600',
  },
  dayScore: {
    marginTop: 2,
    fontWeight: '800',
  },
  statusDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
