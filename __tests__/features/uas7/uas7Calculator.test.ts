import type { Uas7HistoryEntry } from '../../../src/contracts/uas7.contract';
import {
  buildWeeklyRollups,
  calculateDailyTotal,
  calculateSevenDayTotal,
  formatLocalScoreDate,
  getUas7SeverityLabel,
  hasSubmittedForDate,
  hasSubmittedToday,
  isValidScoreDate,
  isValidScoreLevel,
} from '../../../src/features/uas7/utils/uas7Calculator';

function makeEntry(
  score_date: string,
  hss7: 0 | 1 | 2 | 3,
  iss7: 0 | 1 | 2 | 3,
  id = `entry-${score_date}`,
): Uas7HistoryEntry {
  return {
    id,
    medical_record_id: 'mr-001',
    score_date,
    hss7,
    iss7,
    daily_total: hss7 + iss7,
    note: null,
  };
}

describe('uas7Calculator', () => {
  it('formats local YYYY-MM-DD date without UTC shift', () => {
    const localDate = new Date(2026, 2, 5, 0, 15, 0); // 2026-03-05 00:15 local
    expect(formatLocalScoreDate(localDate)).toBe('2026-03-05');

    const yearEnd = new Date(2026, 11, 31, 23, 59, 59); // 2026-12-31 23:59 local
    expect(formatLocalScoreDate(yearEnd)).toBe('2026-12-31');
  });

  it('validates score levels (0..3) and YYYY-MM-DD dates', () => {
    expect(isValidScoreLevel(0)).toBe(true);
    expect(isValidScoreLevel(3)).toBe(true);
    expect(isValidScoreLevel(-1)).toBe(false);
    expect(isValidScoreLevel(4)).toBe(false);
    expect(isValidScoreLevel(1.5)).toBe(false);

    expect(isValidScoreDate('2026-05-14')).toBe(true);
    expect(isValidScoreDate('2026-5-14')).toBe(false);
    expect(isValidScoreDate('14-05-2026')).toBe(false);
  });

  it('calculates daily total HSS7 + ISS7 within 0..6', () => {
    expect(calculateDailyTotal(0, 0)).toBe(0);
    expect(calculateDailyTotal(2, 3)).toBe(5);
    expect(calculateDailyTotal(3, 3)).toBe(6);
  });

  it('detects duplicate submission for a given local date and today', () => {
    const entries: Uas7HistoryEntry[] = [
      makeEntry('2026-05-10', 1, 2),
      makeEntry('2026-05-11', 2, 2),
    ];

    expect(hasSubmittedForDate(entries, '2026-05-11')).toBe(true);
    expect(hasSubmittedForDate(entries, '2026-05-12')).toBe(false);

    const todayLocal = new Date(2026, 4, 11, 9, 0, 0); // 2026-05-11
    const tomorrowLocal = new Date(2026, 4, 12, 9, 0, 0); // 2026-05-12
    expect(hasSubmittedToday(entries, todayLocal)).toBe(true);
    expect(hasSubmittedToday(entries, tomorrowLocal)).toBe(false);
  });

  it('calculates 7-day rolling total (0..42) over calendar window', () => {
    const entries: Uas7HistoryEntry[] = [
      makeEntry('2026-05-01', 3, 3), // outside 7-day window ending 2026-05-10
      makeEntry('2026-05-04', 2, 1), // 3 (day 1 of window)
      makeEntry('2026-05-06', 1, 2), // 3
      makeEntry('2026-05-08', 3, 2), // 5
      makeEntry('2026-05-10', 2, 3), // 5 (day 7 of window)
    ];

    // Window [2026-05-04 .. 2026-05-10]: 3 + 3 + 5 + 5 = 16
    expect(calculateSevenDayTotal(entries, '2026-05-10')).toBe(16);
    expect(calculateSevenDayTotal([])).toBe(0);
  });

  it('groups entries into 7-day weekly rollups sorted ascending', () => {
    const entries: Uas7HistoryEntry[] = [
      makeEntry('2026-05-10', 2, 2), // week 2: 4
      makeEntry('2026-05-01', 1, 1), // week 1: 2
      makeEntry('2026-05-07', 2, 3), // week 1: 5 -> week 1 total = 7
      makeEntry('2026-05-08', 3, 3), // week 2: 6 -> week 2 total = 10
    ];

    const rollups = buildWeeklyRollups(entries);
    expect(rollups).toHaveLength(2);
    expect(rollups[0]).toMatchObject({
      week_start: '2026-05-01',
      week_end: '2026-05-07',
      weekly_total: 7,
    });
    expect(rollups[0].entries.map(e => e.score_date)).toEqual([
      '2026-05-01',
      '2026-05-07',
    ]);
    expect(rollups[1]).toMatchObject({
      week_start: '2026-05-08',
      week_end: '2026-05-14',
      weekly_total: 10,
    });
  });

  it('maps weekly total to clinical severity bands', () => {
    expect(getUas7SeverityLabel(0)).toBe('Không có triệu chứng');
    expect(getUas7SeverityLabel(5)).toBe('Kiểm soát tốt');
    expect(getUas7SeverityLabel(12)).toBe('Nhẹ');
    expect(getUas7SeverityLabel(20)).toBe('Trung bình');
    expect(getUas7SeverityLabel(35)).toBe('Nặng');
  });
});
