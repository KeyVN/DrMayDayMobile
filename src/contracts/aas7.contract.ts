/**
 * AAS7 (Angioedema Activity Score) daily diary contracts
 * aligned with team backend OpenAPI (`/api/v1/aas7-scores*`).
 *
 * Note on OpenAPI field naming differences:
 * - `CreateAasScoreRequest` / `AasScoreResponse` use `aas_id`, `onset_at`, `record_id`.
 * - `Aas7DailyScoreResponse` (GET patient list) uses `aas7_score_id`, `onset_time`, `chronic_record_id`.
 */

export const AAS7_SCORE_MIN = 0;
export const AAS7_SCORE_MAX = 3;

export type Aas7ScoreLevel = 0 | 1 | 2 | 3;

/**
 * OpenAPI request payload for `POST /api/v1/aas7-scores`.
 */
export interface CreateAasScoreRequest {
  record_id: number | string;
  date: string;
  has_swelling_episode: boolean;
  onset_at?: string | null;
  discomfort_level?: Aas7ScoreLevel | null;
  activity_limitation?: Aas7ScoreLevel | null;
  appearance_impact?: Aas7ScoreLevel | null;
  overall_severity?: Aas7ScoreLevel | null;
}

/**
 * OpenAPI request payload for `PUT /api/v1/aas7-scores/{aas7_score_id}`.
 */
export interface UpdateAasScoreRequest {
  has_swelling_episode: boolean;
  onset_at?: string | null;
  discomfort_level?: Aas7ScoreLevel | null;
  activity_limitation?: Aas7ScoreLevel | null;
  appearance_impact?: Aas7ScoreLevel | null;
  overall_severity?: Aas7ScoreLevel | null;
}

/**
 * Normalized OpenAPI response DTO for `POST /api/v1/aas7-scores`
 * and `PUT /api/v1/aas7-scores/{aas7_score_id}`.
 */
export interface AasScoreResponse {
  aas_id: string;
  record_id: string;
  patient_id: string;
  tracking_date: string;
  has_swelling_episode: boolean;
  onset_at: string | null;
  discomfort_level: Aas7ScoreLevel;
  activity_limitation: Aas7ScoreLevel;
  appearance_impact: Aas7ScoreLevel;
  overall_severity: Aas7ScoreLevel;
  daily_aas_score: number;
  updated_at: string | null;
}

/**
 * Normalized OpenAPI response DTO for `GET /api/v1/aas7-scores/patient/{patient_id}`.
 */
export interface Aas7DailyScoreResponse {
  aas7_score_id: string;
  patient_id: string;
  chronic_record_id: string;
  tracking_date: string;
  has_swelling_episode: boolean;
  onset_time: string | null;
  discomfort_level: Aas7ScoreLevel;
  activity_limitation: Aas7ScoreLevel;
  appearance_impact: Aas7ScoreLevel;
  overall_severity: Aas7ScoreLevel;
  daily_aas_score: number;
  updated_at: string | null;
}

export interface Aas7HistoryParams {
  patient_id?: string;
  from_date?: string;
  to_date?: string;
}
