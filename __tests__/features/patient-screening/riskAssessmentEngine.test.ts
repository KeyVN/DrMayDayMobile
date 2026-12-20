import {
  createEmptyAllergyTriggersDraft,
  riskAssessmentResultSchema,
} from '../../../src/contracts/patientScreening.contract';
import {
  evaluateScreeningRisk,
  HIGH_RISK_COMORBIDITIES,
  RISK_ASSESSMENT_DISCLAIMER,
} from '../../../src/features/patient-screening/engine/riskAssessmentEngine';

const FIXED_EVALUATED_AT = '2026-12-20T10:00:00.000Z';

describe('riskAssessmentEngine', () => {
  it('exports the clinician disclaimer and exactly 5 high-risk comorbidities', () => {
    expect(RISK_ASSESSMENT_DISCLAIMER).toBe(
      'Ngưỡng cảnh báo cụ thể đang chờ bác sĩ lâm sàng chốt.',
    );
    expect(HIGH_RISK_COMORBIDITIES).toEqual([
      'asthma',
      'copd',
      'cardiovascular',
      'recurrent_syncope',
      'mast_cell_disorder',
    ]);
    expect(HIGH_RISK_COMORBIDITIES).not.toContain('allergic_rhinitis');
    expect(HIGH_RISK_COMORBIDITIES).not.toContain('atopic_dermatitis');
  });

  it('returns standard risk with no reasons for empty session input', () => {
    const result = evaluateScreeningRisk({}, FIXED_EVALUATED_AT);

    expect(riskAssessmentResultSchema.safeParse(result).success).toBe(true);
    expect(result).toEqual({
      level: 'standard',
      recommendHospital: false,
      reasons: [],
      evaluatedAt: FIXED_EVALUATED_AT,
    });
  });

  it('does not trigger high risk for allergic_rhinitis or atopic_dermatitis alone', () => {
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.comorbidities = ['allergic_rhinitis', 'atopic_dermatitis'];

    const result = evaluateScreeningRisk(
      {
        allergyTriggers,
        photoComparison: {
          outcome: 'better',
          comparedAt: '2026-12-20T09:00:00.000Z',
        },
      },
      FIXED_EVALUATED_AT,
    );

    expect(result.level).toBe('standard');
    expect(result.recommendHospital).toBe(false);
    expect(result.reasons).toHaveLength(0);
  });

  it('flags anaphylaxis history and includes trigger detail when provided', () => {
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.hasAnaphylaxisHistory = 'yes';
    allergyTriggers.anaphylaxisTriggerDetail = 'Tôm sú';

    const result = evaluateScreeningRisk(
      { allergyTriggers },
      FIXED_EVALUATED_AT,
    );

    expect(result.level).toBe('high');
    expect(result.recommendHospital).toBe(true);
    expect(result.reasons).toHaveLength(1);
    expect(result.reasons[0].source).toBe('anaphylaxis_history');
    expect(result.reasons[0].detail).toContain('Tôm sú');
  });

  it('flags anaphylaxis history cleanly without empty detail', () => {
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.hasAnaphylaxisHistory = 'yes';
    allergyTriggers.anaphylaxisTriggerDetail = '   ';

    const result = evaluateScreeningRisk(
      { allergyTriggers },
      FIXED_EVALUATED_AT,
    );

    expect(result.level).toBe('high');
    expect(result.reasons).toHaveLength(1);
    expect(result.reasons[0].source).toBe('anaphylaxis_history');
    expect(result.reasons[0].detail).not.toContain('()');
  });

  it('flags only high-risk comorbidities and lists each selected Vietnamese label', () => {
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.comorbidities = [
      'asthma',
      'allergic_rhinitis',
      'cardiovascular',
      'asthma',
      'atopic_dermatitis',
    ];

    const result = evaluateScreeningRisk(
      { allergyTriggers },
      FIXED_EVALUATED_AT,
    );

    expect(result.level).toBe('high');
    expect(result.recommendHospital).toBe(true);
    expect(result.reasons).toHaveLength(1);
    expect(result.reasons[0].source).toBe('comorbidity');
    expect(result.reasons[0].detail).toContain('Hen phế quản');
    expect(result.reasons[0].detail).toContain('Bệnh tim mạch');
    expect(result.reasons[0].detail).not.toContain('Viêm mũi dị ứng');
    expect(result.reasons[0].detail).not.toContain('Viêm da cơ địa');
  });

  it('flags rapidly worsening photo comparison outcome', () => {
    const result = evaluateScreeningRisk(
      {
        photoComparison: {
          outcome: 'worsening_rapidly',
          note: 'Lan ra vùng ngực',
          comparedAt: '2026-12-20T09:30:00.000Z',
        },
      },
      FIXED_EVALUATED_AT,
    );

    expect(result.level).toBe('high');
    expect(result.recommendHospital).toBe(true);
    expect(result.reasons).toHaveLength(1);
    expect(result.reasons[0].source).toBe('photo_comparison');
    expect(result.reasons[0].detail).toContain(
      'Tổn thương lan rộng / nặng lên nhanh so với ảnh trước',
    );
    expect(result.reasons[0].detail).toContain('Lan ra vùng ngực');
  });

  it('flags suspected allergy triggers only when agent is non-empty and previousSimilarReaction is yes', () => {
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.food = {
      suspectedAgent: 'Đậu phộng',
      exposureDuration: '20 phút',
      previousSimilarReaction: 'yes',
    };
    allergyTriggers.medication = {
      suspectedAgent: 'Ibuprofen',
      exposureDuration: '1 giờ',
      previousSimilarReaction: 'no',
    };
    allergyTriggers.insect = {
      suspectedAgent: '   ',
      exposureDuration: '',
      previousSimilarReaction: 'yes',
    };

    const result = evaluateScreeningRisk(
      { allergyTriggers },
      FIXED_EVALUATED_AT,
    );

    expect(result.level).toBe('high');
    expect(result.reasons).toHaveLength(1);
    expect(result.reasons[0].source).toBe('allergy_trigger');
    expect(result.reasons[0].detail).toContain('Đậu phộng');
    expect(result.reasons[0].detail).toContain('20 phút');
    expect(result.reasons[0].detail).not.toContain('Ibuprofen');
  });

  it('combines all 4 reason sources into a schema-valid high-risk assessment', () => {
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.hasAnaphylaxisHistory = 'yes';
    allergyTriggers.anaphylaxisTriggerDetail = 'Ong vò vẽ';
    allergyTriggers.comorbidities = ['copd', 'mast_cell_disorder'];
    allergyTriggers.medication = {
      suspectedAgent: 'Amoxicillin',
      exposureDuration: '30 phút',
      previousSimilarReaction: 'yes',
    };

    const result = evaluateScreeningRisk(
      {
        allergyTriggers,
        photoComparison: {
          outcome: 'worsening_rapidly',
          comparedAt: '2026-12-20T09:45:00.000Z',
        },
      },
      FIXED_EVALUATED_AT,
    );

    expect(riskAssessmentResultSchema.safeParse(result).success).toBe(true);
    expect(result.level).toBe('high');
    expect(result.recommendHospital).toBe(true);
    expect(result.reasons.map(r => r.source)).toEqual([
      'anaphylaxis_history',
      'comorbidity',
      'photo_comparison',
      'allergy_trigger',
    ]);
  });
});
