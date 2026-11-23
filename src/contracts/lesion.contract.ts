/**
 * Lesion tracking (3-tier: Episode -> Location -> Photo) and AI Predict port
 * contracts aligned with SLIDE 9, GLOSSARY.md, and ADR-0006.
 */

import type { MediaAttachment } from './media.contract';

export const LESION_MILESTONES = ['start', 'peak', 'normal'] as const;
export type LesionMilestone = (typeof LESION_MILESTONES)[number];

export const LESION_MEDICATION_UNITS = ['hour', 'day'] as const;
export type LesionMedicationUnit = (typeof LESION_MEDICATION_UNITS)[number];

export const LESION_SYMPTOM_SCORE_RANGE = {
  MIN: 0,
  MAX: 10,
} as const;

export interface LesionEpisode {
  id: string;
  medical_record_id: string;
  name: string;
  occurred_at: string;
  context_tags: string[];
  context_other?: string | null;
  medication_name?: string | null;
  medication_taken_ago?: number | null;
  medication_unit?: LesionMedicationUnit | null;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LesionEpisodeCreatePayload {
  medical_record_id: string;
  name: string;
  occurred_at: string;
  context_tags: string[];
  context_other?: string | null;
  medication_name?: string | null;
  medication_taken_ago?: number | null;
  medication_unit?: LesionMedicationUnit | null;
  description?: string | null;
}

export interface LesionEpisodeListParams {
  medical_record_id?: string;
  page?: number;
  limit?: number;
}

export interface LesionLocation {
  id: string;
  episode_id: string;
  body_part: string;
  context_tags?: string[];
  context_other?: string | null;
  medication_name?: string | null;
  medication_taken_ago?: number | null;
  medication_unit?: LesionMedicationUnit | null;
  description?: string | null;
  created_at?: string;
}

export interface LesionLocationCreatePayload {
  episode_id: string;
  body_part: string;
  context_tags?: string[];
  context_other?: string | null;
  medication_name?: string | null;
  medication_taken_ago?: number | null;
  medication_unit?: LesionMedicationUnit | null;
  description?: string | null;
}

export interface LesionPhoto {
  id: string;
  location_id: string;
  attachment_id: string;
  attachment?: Pick<MediaAttachment, 'id' | 'file_url'>;
  milestone: LesionMilestone;
  taken_at: string;
  itch_score: number;
  pain_score: number;
  burn_score: number;
  hives_count?: number | null;
  local_auas?: number | null;
  annotated_url?: string | null;
  created_at?: string;
}

export interface LesionPhotoCreatePayload {
  location_id: string;
  attachment_id: string;
  milestone: LesionMilestone;
  taken_at: string;
  itch_score: number;
  pain_score: number;
  burn_score: number;
  hives_count?: number | null;
  local_auas?: number | null;
  annotated_url?: string | null;
}

export interface AiPredictResult {
  hives_count: number;
  local_auas: number;
  annotated_url?: string | null;
}

/**
 * Seam decoupling EPIC-08 (Lesion UI/flow) from EPIC-09 (AiPredictClient).
 */
export interface AiPredictPort {
  predict(imageUri: string): Promise<AiPredictResult>;
}
