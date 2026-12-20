import { createEmptyAllergyTriggersDraft } from '../../../src/contracts/patientScreening.contract';
import {
  hasAnyAllergyTriggerInput,
  mapAllergyDraftToUpsertRequest,
  parseExposureDurationHours,
} from '../../../src/features/patient-screening/api/allergyContextMapper';

describe('allergyContextMapper', () => {
  it('maps all 4 allergy trigger groups to OpenAPI UpsertAllergyContextPayload', () => {
    const draft = createEmptyAllergyTriggersDraft();
    draft.food = {
      suspectedAgent: '  Tôm, cua  ',
      exposureDuration: '30 phút',
      previousSimilarReaction: 'yes',
    };
    draft.medication = {
      suspectedAgent: 'Amoxicillin',
      exposureDuration: '2 giờ',
      previousSimilarReaction: 'no',
    };
    draft.insect = {
      suspectedAgent: 'Ong vò vẽ',
      exposureDuration: '1 ngày',
      previousSimilarReaction: 'unknown',
    };
    draft.other = {
      suspectedAgent: 'Nước lạnh',
      exposureDuration: 'ngay sau khi tắm',
      previousSimilarReaction: 'yes',
    };

    const payload = mapAllergyDraftToUpsertRequest('rec-123', draft);

    expect(payload).toEqual({
      record_id: 'rec-123',
      suspected_food: 'Tôm, cua',
      food_exposure_duration: 0.5,
      previous_food_reaction: true,
      food_history_type: null,
      food_history_details: null,
      suspected_medication: 'Amoxicillin',
      medication_exposure_duration: 2,
      previous_medication_reaction: false,
      medication_history_type: null,
      medication_history_details: null,
      suspected_insect: 'Ong vò vẽ',
      insect_exposure_duration: 24,
      previous_insect_reaction: null,
      insect_history_type: null,
      insect_history_details: null,
      other_suspected_trigger: 'Nước lạnh',
      other_symptom_duration: null,
      previous_other_trigger_reaction: true,
      other_trigger_history_type: null,
      other_trigger_history_details: 'Thời gian tiếp xúc: ngay sau khi tắm',
    });
    expect(hasAnyAllergyTriggerInput(draft)).toBe(true);
  });

  it('maps empty draft cleanly to null fields and detects no input', () => {
    const emptyDraft = createEmptyAllergyTriggersDraft();

    expect(hasAnyAllergyTriggerInput(emptyDraft)).toBe(false);
    expect(mapAllergyDraftToUpsertRequest('rec-empty', emptyDraft)).toEqual({
      record_id: 'rec-empty',
      suspected_food: null,
      food_exposure_duration: null,
      previous_food_reaction: null,
      food_history_type: null,
      food_history_details: null,
      suspected_medication: null,
      medication_exposure_duration: null,
      previous_medication_reaction: null,
      medication_history_type: null,
      medication_history_details: null,
      suspected_insect: null,
      insect_exposure_duration: null,
      previous_insect_reaction: null,
      insect_history_type: null,
      insect_history_details: null,
      other_suspected_trigger: null,
      other_symptom_duration: null,
      previous_other_trigger_reaction: null,
      other_trigger_history_type: null,
      other_trigger_history_details: null,
    });
  });

  it('parses duration strings with decimals, minutes, days, and weeks', () => {
    expect(parseExposureDurationHours('')).toBeNull();
    expect(parseExposureDurationHours('không rõ')).toBeNull();
    expect(parseExposureDurationHours('4')).toBe(4);
    expect(parseExposureDurationHours('1,5 giờ')).toBe(1.5);
    expect(parseExposureDurationHours('45 phút')).toBe(0.75);
    expect(parseExposureDurationHours('2 ngày')).toBe(48);
    expect(parseExposureDurationHours('1 tuần')).toBe(168);
  });

  it('throws when recordId is blank', () => {
    expect(() =>
      mapAllergyDraftToUpsertRequest('   ', createEmptyAllergyTriggersDraft()),
    ).toThrow();
  });
});
