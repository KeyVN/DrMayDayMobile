import {
  isValidLesionMilestone,
  isValidMedicationUnit,
  isValidSymptomScore,
  lesionMedicationUnitSchema,
  lesionMilestoneSchema,
  lesionSymptomScoreSchema,
  parseContextTags,
  parseSymptomScore,
  serializeContextTags,
  validateLesionEpisodeInput,
  validateLesionLocationInput,
  validateLesionPhotoInput,
} from '../../../src/features/lesion/utils/lesionValidator';

describe('lesionValidator', () => {
  describe('symptom scores (0..10)', () => {
    it('accepts integers 0..10 as numbers or strings', () => {
      expect(parseSymptomScore(0)).toBe(0);
      expect(parseSymptomScore(10)).toBe(10);
      expect(parseSymptomScore('0')).toBe(0);
      expect(parseSymptomScore(' 7 ')).toBe(7);
      expect(isValidSymptomScore('10')).toBe(true);
      expect(lesionSymptomScoreSchema.parse('5')).toBe(5);
    });

    it('rejects out-of-range, non-integer, or non-numeric scores', () => {
      expect(parseSymptomScore(-1)).toBeNull();
      expect(parseSymptomScore(11)).toBeNull();
      expect(parseSymptomScore('-1')).toBeNull();
      expect(parseSymptomScore('11')).toBeNull();
      expect(parseSymptomScore(3.5)).toBeNull();
      expect(parseSymptomScore('')).toBeNull();
      expect(parseSymptomScore('abc')).toBeNull();
      expect(parseSymptomScore(Number.NaN)).toBeNull();
      expect(parseSymptomScore(Number.POSITIVE_INFINITY)).toBeNull();
      expect(parseSymptomScore(null)).toBeNull();
      expect(isValidSymptomScore(12)).toBe(false);
      expect(() => lesionSymptomScoreSchema.parse(11)).toThrow();
    });
  });

  describe('milestone & medication_unit', () => {
    it('validates milestone strictly in start | peak | normal', () => {
      expect(isValidLesionMilestone('start')).toBe(true);
      expect(isValidLesionMilestone('peak')).toBe(true);
      expect(isValidLesionMilestone('normal')).toBe(true);
      expect(isValidLesionMilestone('end')).toBe(false);
      expect(isValidLesionMilestone(123)).toBe(false);
      expect(lesionMilestoneSchema.parse('peak')).toBe('peak');
      expect(() => lesionMilestoneSchema.parse('invalid')).toThrow();
    });

    it('validates medication_unit strictly in hour | day', () => {
      expect(isValidMedicationUnit('hour')).toBe(true);
      expect(isValidMedicationUnit('day')).toBe(true);
      expect(isValidMedicationUnit('week')).toBe(false);
      expect(isValidMedicationUnit(null)).toBe(false);
      expect(lesionMedicationUnitSchema.parse('day')).toBe('day');
      expect(() => lesionMedicationUnitSchema.parse('minute')).toThrow();
    });
  });

  describe('context_tags JSON serialization & parsing', () => {
    it('serializes trimmed unique tags to JSON array string', () => {
      expect(
        serializeContextTags([' Sau ăn hải sản ', '', 'Sau ăn hải sản', 'Lạnh']),
      ).toBe('["Sau ăn hải sản","Lạnh"]');
    });

    it('parses JSON array strings and arrays safely without throwing', () => {
      expect(parseContextTags('["A", " B ", "A", 123]')).toEqual(['A', 'B']);
      expect(parseContextTags(['X', ' X ', 'Y'])).toEqual(['X', 'Y']);
      expect(parseContextTags('')).toEqual([]);
      expect(parseContextTags('{bad-json')).toEqual([]);
      expect(parseContextTags('{"not":"array"}')).toEqual([]);
      expect(parseContextTags(undefined)).toEqual([]);
    });
  });

  describe('form validators', () => {
    it('validates episode input and catches missing/invalid fields', () => {
      const ok = validateLesionEpisodeInput({
        medical_record_id: 'mr-1',
        name: 'Đợt 1',
        occurred_at: '2026-11-26T10:00:00Z',
        context_tags: ['Lạnh'],
        medication_taken_ago: '2',
        medication_unit: 'hour',
      });
      expect(ok.valid).toBe(true);
      expect(ok.data?.medication_taken_ago).toBe(2);

      const bad = validateLesionEpisodeInput({
        medical_record_id: '',
        name: '   ',
        occurred_at: '',
        context_tags: [],
        medication_taken_ago: -5,
      });
      expect(bad.valid).toBe(false);
      expect(bad.errors.medical_record_id).toBeTruthy();
      expect(bad.errors.name).toBeTruthy();
      expect(bad.errors.occurred_at).toBeTruthy();
      expect(bad.errors.medication_taken_ago).toBeTruthy();

      const missingUnit = validateLesionEpisodeInput({
        medical_record_id: 'mr-1',
        name: 'Đợt 2',
        occurred_at: '2026-11-26T10:00:00Z',
        context_tags: [],
        medication_taken_ago: 3,
      });
      expect(missingUnit.valid).toBe(false);
      expect(missingUnit.errors.medication_unit).toBeTruthy();

      const badUnit = validateLesionEpisodeInput({
        medical_record_id: 'mr-1',
        name: 'Đợt 3',
        occurred_at: '2026-11-26T10:00:00Z',
        context_tags: [],
        medication_taken_ago: 3,
        medication_unit: 'week',
      });
      expect(badUnit.valid).toBe(false);
      expect(badUnit.errors.medication_unit).toBeTruthy();
    });

    it('validates location input', () => {
      const ok = validateLesionLocationInput({
        episode_id: 'ep-1',
        body_part: 'left_arm',
        context_tags: ['Gió'],
      });
      expect(ok.valid).toBe(true);

      const bad = validateLesionLocationInput({
        episode_id: '',
        body_part: '',
      });
      expect(bad.valid).toBe(false);
      expect(bad.errors.episode_id).toBeTruthy();
      expect(bad.errors.body_part).toBeTruthy();
    });

    it('validates photo input including scores, milestone, hives_count, and local_auas', () => {
      const ok = validateLesionPhotoInput({
        location_id: 'loc-1',
        attachment_id: 'att-1',
        milestone: 'start',
        taken_at: '2026-11-26T10:00:00Z',
        itch_score: '8',
        pain_score: 2,
        burn_score: '0',
        hives_count: '15',
        local_auas: '4.5',
      });
      expect(ok.valid).toBe(true);
      expect(ok.data?.itch_score).toBe(8);
      expect(ok.data?.hives_count).toBe(15);

      const bad = validateLesionPhotoInput({
        location_id: '',
        attachment_id: '',
        milestone: 'wrong',
        taken_at: '',
        itch_score: '15',
        pain_score: -1,
        burn_score: 'x',
        hives_count: -2,
        local_auas: -1,
      });
      expect(bad.valid).toBe(false);
      expect(bad.errors.location_id).toBeTruthy();
      expect(bad.errors.attachment_id).toBeTruthy();
      expect(bad.errors.milestone).toBeTruthy();
      expect(bad.errors.taken_at).toBeTruthy();
      expect(bad.errors.itch_score).toBeTruthy();
      expect(bad.errors.pain_score).toBeTruthy();
      expect(bad.errors.burn_score).toBeTruthy();
      expect(bad.errors.hives_count).toBeTruthy();
      expect(bad.errors.local_auas).toBeTruthy();
    });
  });
});
