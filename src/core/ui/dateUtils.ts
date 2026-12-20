export interface ParsedYmd {
  year: number;
  month: number;
  day: number;
}

export type DateValueMode = 'date' | 'iso';

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/**
 * Formats a `Date` instance as local calendar `YYYY-MM-DD` without UTC shift.
 */
export function formatLocalYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate(),
  )}`;
}

export function getTodayYmd(): string {
  return formatLocalYmd(new Date());
}

/**
 * Extracts a `YYYY-MM-DD` local calendar date from either `YYYY-MM-DD` or ISO datetime strings.
 */
export function extractYmd(value?: string | null): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return parseYmd(trimmed) ? trimmed : null;
  }
  if (trimmed.includes('T')) {
    const parsedIso = new Date(trimmed);
    if (!Number.isNaN(parsedIso.getTime())) {
      return formatLocalYmd(parsedIso);
    }
  }
  const match = /^(\d{4}-\d{2}-\d{2})(?:$|\s)/.exec(trimmed);
  if (!match) {
    return null;
  }
  const parsed = parseYmd(match[1]);
  return parsed ? match[1] : null;
}

/**
 * Strictly parses a `YYYY-MM-DD` string into `{ year, month, day }`, rejecting
 * invalid calendar dates such as `2026-02-30`.
 */
export function parseYmd(value?: string | null): ParsedYmd | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() + 1 !== month ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Formats a `YYYY-MM-DD` or ISO datetime string into friendly `DD/MM/YYYY` for UI display.
 */
export function formatDisplayDate(value?: string | null): string {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  const ymd = extractYmd(trimmed);
  if (!ymd) {
    return trimmed;
  }
  const parsed = parseYmd(ymd);
  if (!parsed) {
    return trimmed;
  }
  return `${pad2(parsed.day)}/${pad2(parsed.month)}/${parsed.year}`;
}

export function buildYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Converts a selected `YYYY-MM-DD` back into `'date'` (`YYYY-MM-DD`) or `'iso'`
 * (preserving existing time-of-day when available, otherwise using current local time).
 */
export function applyYmdToValue(
  ymd: string,
  previousValue: string | undefined,
  valueMode: DateValueMode = 'date',
): string {
  if (valueMode !== 'iso') {
    return ymd;
  }
  const parsed = parseYmd(ymd);
  if (!parsed) {
    return ymd;
  }
  const prevParsed = previousValue ? new Date(previousValue) : null;
  const timeSource =
    prevParsed && !Number.isNaN(prevParsed.getTime()) ? prevParsed : new Date();
  const next = new Date(
    parsed.year,
    parsed.month - 1,
    parsed.day,
    timeSource.getHours(),
    timeSource.getMinutes(),
    timeSource.getSeconds(),
    timeSource.getMilliseconds(),
  );
  return next.toISOString();
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * Builds Monday-first (`T2..CN`) calendar cells for a given month.
 */
export function buildMonthCalendarCells(
  year: number,
  month: number,
): Array<number | null> {
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const leadingEmptyCount = (firstDayOfWeek + 6) % 7;
  const totalDays = getDaysInMonth(year, month);
  const cells: Array<number | null> = [];

  for (let i = 0; i < leadingEmptyCount; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= totalDays; day += 1) {
    cells.push(day);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function isYmdWithinBounds(
  ymd: string,
  minDate?: string,
  maxDate?: string,
): boolean {
  const minYmd = extractYmd(minDate);
  const maxYmd = extractYmd(maxDate);
  if (minYmd && ymd < minYmd) {
    return false;
  }
  if (maxYmd && ymd > maxYmd) {
    return false;
  }
  return true;
}

/**
 * Checks whether a BHYT expiration date (`YYYY-MM-DD` or ISO) is strictly before today (local).
 */
export function isBhytExpired(rawDate?: string | null): boolean {
  if (!rawDate) {
    return false;
  }
  const trimmed = rawDate.trim();
  const ymdMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (ymdMatch) {
    return ymdMatch[1] < formatLocalYmd(new Date());
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return formatLocalYmd(parsed) < formatLocalYmd(new Date());
}
