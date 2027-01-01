/**
 * UAS7 daily scoring & 7-day cycle contracts
 * aligned with team backend OpenAPI (`/uas7-scores/*`, `/uas7-cycles/*`)
 * and backward-compatible with existing UAS7 screens.
 */

export const UAS7_SCORE_MIN = 0;
export const UAS7_SCORE_MAX = 3;

export type Uas7ScoreLevel = 0 | 1 | 2 | 3;

export type Uas7DailyStatus = 'HOP_LE' | 'KHONG_HOP_LE' | string;

export type Uas7CycleStatus =
  | 'DANG_HOAT_DONG'
  | 'HOAN_THANH'
  | 'DA_HUY'
  | string;

/**
 * Response from `GET /api/v1/uas7-scores/eligibility`.
 * Includes legacy aliases (`eligible`, `medical_record_id`, `reason`) for existing screens.
 */
export interface Uas7EligibilityResponse {
  eligible: boolean;
  medical_record_id?: string | null;
  reason?: string | null;
  is_eligible?: boolean;
  active_record_id?: string | null;
  active_cycle_id?: string | null;
  current_day_in_cycle?: number | null;
  scored_today?: boolean;
  today_score_id?: string | null;
}

/**
 * OpenAPI request payload for `POST /api/v1/uas7-scores`.
 */
export interface CreateUas7ScoreRequest {
  record_id: number | string;
  hss_score: Uas7ScoreLevel;
  iss_score: Uas7ScoreLevel;
  date: string;
  note?: string | null;
  medication_adherence_status?: string | null;
}

/**
 * OpenAPI response DTO for a single UAS7 score entry.
 */
export interface Uas7ScoreResponse {
  uas7_id: string;
  record_id: string;
  cycle_id: string | null;
  hss_score: Uas7ScoreLevel;
  iss_score: Uas7ScoreLevel;
  total_score: number;
  score_date: string;
  cycle_day_number: number | null;
  daily_status: Uas7DailyStatus | null;
  medication_adherence_status: string | null;
  created_at: string | null;
}

/**
 * OpenAPI request payload for `PUT /api/v1/uas7-scores/{uas7_score_id}`.
 */
export interface UpdateUas7DailyScoreRequest {
  hss_score: Uas7ScoreLevel;
  iss_score: Uas7ScoreLevel;
  note?: string | null;
  medication_adherence_status?: string | null;
}

/**
 * OpenAPI response DTO for `GET/POST /api/v1/patients/{patient_id}/uas7-cycles`
 * and `PUT /api/v1/uas7-cycles/{id}`.
 */
export interface Uas7CycleResponse {
  cycle_id: string;
  patient_id: string;
  start_date: string;
  end_date: string;
  cycle_status: Uas7CycleStatus;
  eligible_day_count: number;
  created_at: string | null;
  updated_at?: string | null;
}

/**
 * OpenAPI response DTO for `GET /api/v1/uas7-cycles/{id}` including daily `logs[]`.
 */
export interface Uas7CycleDetailResponse extends Uas7CycleResponse {
  logs: Uas7ScoreResponse[];
}

/**
 * Request payload for `POST /api/v1/patients/{patient_id}/uas7-cycles`.
 */
export interface CreateUas7CycleRequest {
  start_date: string;
  end_date?: string | null;
}

/**
 * Request payload for `PUT /api/v1/uas7-cycles/{id}`.
 */
export interface UpdateUas7CycleRequest {
  start_date?: string;
  end_date?: string | null;
  cycle_status?: Uas7CycleStatus;
}

/**
 * UI-level payload for submitting daily UAS7 score (`score_date` as `YYYY-MM-DD`).
 */
export interface Uas7SubmitPayload {
  medical_record_id: string;
  score_date: string;
  hss7: Uas7ScoreLevel;
  iss7: Uas7ScoreLevel;
  note?: string | null;
  medication_adherence_status?: string | null;
}

/**
 * Payload for updating an existing daily UAS7 score (`PUT /api/v1/uas7-scores/{uas7_score_id}`).
 */
export interface Uas7UpdateDailyScorePayload {
  hss7: Uas7ScoreLevel;
  iss7: Uas7ScoreLevel;
  note?: string | null;
  medication_adherence_status?: string | null;
}

/**
 * Normalized single daily UAS7 entry returned to screens & charts.
 */
export interface Uas7HistoryEntry {
  id: string;
  medical_record_id?: string;
  cycle_id?: string | null;
  cycle_day_number?: number | null;
  daily_status?: Uas7DailyStatus | null;
  medication_adherence_status?: string | null;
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
  cycle_id?: string;
}
