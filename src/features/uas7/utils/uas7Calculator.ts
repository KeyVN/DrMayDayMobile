import {
  UAS7_SCORE_MAX,
  UAS7_SCORE_MIN,
  type Uas7HistoryEntry,
  type Uas7ScoreLevel,
  type Uas7WeeklyRollup,
} from '../../../contracts/uas7.contract';

const SCORE_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/**
 * Formats a Date as `YYYY-MM-DD` using the device's local calendar date
 * (never UTC `toISOString()`, which shifts dates around midnight in UTC+7).
 */
export function formatLocalScoreDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function isValidScoreDate(value: string): boolean {
  if (!SCORE_DATE_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function isValidScoreLevel(value: number): value is Uas7ScoreLevel {
  return (
    Number.isInteger(value) &&
    value >= UAS7_SCORE_MIN &&
    value <= UAS7_SCORE_MAX
  );
}

/**
 * Calculates daily UAS7 total (`HSS7 + ISS7`, range 0..6).
 */
export function calculateDailyTotal(
  hss7: Uas7ScoreLevel,
  iss7: Uas7ScoreLevel,
): number {
  return hss7 + iss7;
}

export function hasSubmittedForDate(
  entries: readonly Uas7HistoryEntry[],
  targetDate: string,
): boolean {
  return entries.some(entry => entry.score_date === targetDate);
}

export function hasSubmittedToday(
  entries: readonly Uas7HistoryEntry[],
  now: Date = new Date(),
): boolean {
  return hasSubmittedForDate(entries, formatLocalScoreDate(now));
}

export function sortEntriesByDateAsc(
  entries: readonly Uas7HistoryEntry[],
): Uas7HistoryEntry[] {
  return [...entries].sort((a, b) => a.score_date.localeCompare(b.score_date));
}

function toUtcDayEpoch(scoreDate: string): number {
  const [year, month, day] = scoreDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

export function addDaysToScoreDate(scoreDate: string, days: number): string {
  const epoch = toUtcDayEpoch(scoreDate) + days * MS_PER_DAY;
  const date = new Date(epoch);
  const year = date.getUTCFullYear();
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  return `${year}-${month}-${day}`;
}

function diffCalendarDays(fromDate: string, toDate: string): number {
  return Math.round(
    (toUtcDayEpoch(toDate) - toUtcDayEpoch(fromDate)) / MS_PER_DAY,
  );
}

/**
 * Calculates the 7-day UAS7 total (0..42) within the inclusive 7-day window
 * `[endDate - 6 days .. endDate]`.
 */
export function calculateSevenDayTotal(
  entries: readonly Uas7HistoryEntry[],
  referenceDate?: string,
): number {
  if (entries.length === 0) {
    return 0;
  }

  const sorted = sortEntriesByDateAsc(entries);
  const endDate = referenceDate ?? sorted[sorted.length - 1].score_date;
  const startDate = addDaysToScoreDate(endDate, -6);

  const uniqueByDate = new Map<string, Uas7HistoryEntry>();
  for (const entry of sorted) {
    if (entry.score_date >= startDate && entry.score_date <= endDate) {
      uniqueByDate.set(entry.score_date, entry);
    }
  }

  let total = 0;
  for (const entry of uniqueByDate.values()) {
    total += entry.daily_total;
  }
  return total;
}

/**
 * Groups UAS7 entries into consecutive 7-day cycles starting from the earliest entry.
 */
export function buildWeeklyRollups(
  entries: readonly Uas7HistoryEntry[],
): Uas7WeeklyRollup[] {
  if (entries.length === 0) {
    return [];
  }

  const sorted = sortEntriesByDateAsc(entries);
  const firstDate = sorted[0].score_date;
  const buckets = new Map<number, Uas7HistoryEntry[]>();

  for (const entry of sorted) {
    const dayOffset = Math.max(0, diffCalendarDays(firstDate, entry.score_date));
    const weekIndex = Math.floor(dayOffset / 7);
    const list = buckets.get(weekIndex) ?? [];
    list.push(entry);
    buckets.set(weekIndex, list);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a - b)
    .map(([weekIndex, weekEntries]) => {
      const weekStart = addDaysToScoreDate(firstDate, weekIndex * 7);
      const weekEnd = addDaysToScoreDate(weekStart, 6);
      const weeklyTotal = weekEntries.reduce(
        (sum, item) => sum + item.daily_total,
        0,
      );
      return {
        week_start: weekStart,
        week_end: weekEnd,
        weekly_total: weeklyTotal,
        entries: weekEntries,
      };
    });
}

/**
 * Clinical UAS7 7-day severity classification (0..42).
 */
export function getUas7SeverityLabel(weeklyTotal: number): string {
  if (weeklyTotal <= 0) {
    return 'Không có triệu chứng';
  }
  if (weeklyTotal <= 6) {
    return 'Kiểm soát tốt';
  }
  if (weeklyTotal <= 15) {
    return 'Nhẹ';
  }
  if (weeklyTotal <= 27) {
    return 'Trung bình';
  }
  return 'Nặng';
}
