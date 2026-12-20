import type { UpsertAllergyContextPayload } from '../../../contracts/doctorClinicalV3.contract';
import type {
  AllergyTriggerGroupDraft,
  AllergyTriggersDraft,
  ScreeningTriState,
} from '../../../contracts/patientScreening.contract';

function normalizeOptionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function mapTriStateToBoolean(value: ScreeningTriState): boolean | null {
  if (value === 'yes') {
    return true;
  }
  if (value === 'no') {
    return false;
  }
  return null;
}

/**
 * Parses patient-entered exposure duration text (e.g. "30 phút", "2 giờ", "1,5 ngày", "4")
 * into a numeric value in hours for OpenAPI `*_exposure_duration` / `other_symptom_duration`.
 * Returns `null` when empty or not parseable into a finite non-negative number.
 */
export function parseExposureDurationHours(raw: string): number | null {
  const normalized = raw.trim().toLowerCase().replace(',', '.');
  if (!normalized) {
    return null;
  }

  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) {
    return null;
  }

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  if (/(phút|phut|\bmin|\bm\b)/.test(normalized)) {
    return Number((value / 60).toFixed(2));
  }
  if (/(ngày|ngay|\bday|\bd\b)/.test(normalized)) {
    return Number((value * 24).toFixed(2));
  }
  if (/(tuần|tuan|\bweek|\bw\b)/.test(normalized)) {
    return Number((value * 24 * 7).toFixed(2));
  }

  return value;
}

function mapGroupDetails(group: AllergyTriggerGroupDraft): string | null {
  const durationText = normalizeOptionalText(group.exposureDuration);
  if (!durationText) {
    return null;
  }
  // Preserve original text when it cannot be converted cleanly to a numeric duration.
  return parseExposureDurationHours(durationText) === null
    ? `Thời gian tiếp xúc: ${durationText}`
    : null;
}

function hasGroupData(group: AllergyTriggerGroupDraft): boolean {
  return Boolean(
    normalizeOptionalText(group.suspectedAgent) ||
      normalizeOptionalText(group.exposureDuration) ||
      group.previousSimilarReaction !== 'unknown',
  );
}

/**
 * Checks whether the patient entered any suspected allergy trigger,
 * anaphylaxis history answer, or comorbidity selection.
 */
export function hasAnyAllergyTriggerInput(draft: AllergyTriggersDraft): boolean {
  return Boolean(
    hasGroupData(draft.food) ||
      hasGroupData(draft.medication) ||
      hasGroupData(draft.insect) ||
      hasGroupData(draft.other) ||
      draft.hasAnaphylaxisHistory !== 'unknown' ||
      normalizeOptionalText(draft.anaphylaxisTriggerDetail) ||
      draft.comorbidities.length > 0 ||
      normalizeOptionalText(draft.otherComorbidityDetail),
  );
}

/**
 * Pure mapper converting Step 3.2 `AllergyTriggersDraft` + `recordId`
 * into an OpenAPI-compatible `PUT /api/v1/allergy-context` request payload.
 */
export function mapAllergyDraftToUpsertRequest(
  recordId: string,
  draft: AllergyTriggersDraft,
): UpsertAllergyContextPayload {
  const normalizedRecordId = recordId.trim();
  if (!normalizedRecordId) {
    throw new Error(
      'recordId is required to map allergy triggers to UpsertAllergyContextPayload.',
    );
  }

  return {
    record_id: normalizedRecordId,
    suspected_food: normalizeOptionalText(draft.food.suspectedAgent),
    food_exposure_duration: parseExposureDurationHours(
      draft.food.exposureDuration,
    ),
    previous_food_reaction: mapTriStateToBoolean(
      draft.food.previousSimilarReaction,
    ),
    food_history_type: null,
    food_history_details: mapGroupDetails(draft.food),
    suspected_medication: normalizeOptionalText(draft.medication.suspectedAgent),
    medication_exposure_duration: parseExposureDurationHours(
      draft.medication.exposureDuration,
    ),
    previous_medication_reaction: mapTriStateToBoolean(
      draft.medication.previousSimilarReaction,
    ),
    medication_history_type: null,
    medication_history_details: mapGroupDetails(draft.medication),
    suspected_insect: normalizeOptionalText(draft.insect.suspectedAgent),
    insect_exposure_duration: parseExposureDurationHours(
      draft.insect.exposureDuration,
    ),
    previous_insect_reaction: mapTriStateToBoolean(
      draft.insect.previousSimilarReaction,
    ),
    insect_history_type: null,
    insect_history_details: mapGroupDetails(draft.insect),
    other_suspected_trigger: normalizeOptionalText(draft.other.suspectedAgent),
    other_symptom_duration: parseExposureDurationHours(
      draft.other.exposureDuration,
    ),
    previous_other_trigger_reaction: mapTriStateToBoolean(
      draft.other.previousSimilarReaction,
    ),
    other_trigger_history_type: null,
    other_trigger_history_details: mapGroupDetails(draft.other),
  };
}
