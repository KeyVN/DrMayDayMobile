/**
 * UAS7 daily scoring & weekly rollup contracts
 * aligned with SLIDE 6 (`uas701`, `uas702`, `uas704`) and GLOSSARY.md.
 */

export const UAS7_SCORE_MIN = 0;
export const UAS7_SCORE_MAX = 3;

export type Uas7ScoreLevel = 0 | 1 | 2 | 3;

/**
 * Response from `uas701` checking whether the Patient has an active Medical Record
 * eligible for daily UAS7 scoring.
 */
export interface Uas7EligibilityResponse {
  eligible: boolean;
  medical_record_id?: string | null;
  reason?: string | null;
}

/**
 * Payload for `uas702` daily UAS7 score submission.
 * `score_date` must be formatted as `YYYY-MM-DD` (local date).
 */
export interface Uas7SubmitPayload {
  medical_record_id: string;
  score_date: string;
  hss7: Uas7ScoreLevel;
  iss7: Uas7ScoreLevel;
  note?: string | null;
}

/**
 * Payload for updating an existing daily UAS7 score (`PUT /api/v1/uas7-scores/{scoreId}`).
 */
export interface Uas7UpdateDailyScorePayload {
  hss7: Uas7ScoreLevel;
  iss7: Uas7ScoreLevel;
}

/**
 * Single daily UAS7 entry returned by `uas704`.
 */
export interface Uas7HistoryEntry {
  id: string;
  medical_record_id?: string;
  score_date: string;
  hss7: Uas7ScoreLevel;
  iss7: Uas7ScoreLevel;
  daily_total: number;
  note?: string | null;
  created_at?: string;
}

/**
 * Aggregated 7-day UAS7 rollup for charts and Doctor/Patient review.
 */
export interface Uas7WeeklyRollup {
  week_start: string;
  week_end: string;
  weekly_total: number;
  entries: Uas7HistoryEntry[];
}

export interface Uas7HistoryParams {
  medical_record_id?: string;
  from_date?: string;
  to_date?: string;
}
