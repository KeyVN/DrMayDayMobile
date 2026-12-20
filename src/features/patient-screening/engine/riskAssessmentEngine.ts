import {
  ALLERGY_TRIGGER_GROUPS,
  SCREENING_COMORBIDITIES,
  type AllergyTriggerGroupKey,
  type PatientScreeningSession,
  type RiskAssessmentResult,
  type RiskReason,
  type ScreeningComorbidityKey,
} from '../../../contracts/patientScreening.contract';

export const RISK_ASSESSMENT_DISCLAIMER =
  'Ngưỡng cảnh báo cụ thể đang chờ bác sĩ lâm sàng chốt.';

/**
 * 5 bệnh nền nặng kích hoạt cảnh báo nguy cơ cao.
 * Viêm mũi dị ứng (`allergic_rhinitis`) và viêm da cơ địa (`atopic_dermatitis`)
 * được giữ ngoài danh sách này để tránh cảnh báo giả.
 */
export const HIGH_RISK_COMORBIDITIES: ReadonlyArray<ScreeningComorbidityKey> = [
  'asthma',
  'copd',
  'cardiovascular',
  'recurrent_syncope',
  'mast_cell_disorder',
];

const HIGH_RISK_COMORBIDITY_SET: ReadonlySet<ScreeningComorbidityKey> = new Set(
  HIGH_RISK_COMORBIDITIES,
);

const COMORBIDITY_LABEL_MAP: ReadonlyMap<ScreeningComorbidityKey, string> =
  new Map(SCREENING_COMORBIDITIES.map(item => [item.key, item.label]));

const TRIGGER_GROUP_TITLE_MAP: ReadonlyMap<AllergyTriggerGroupKey, string> =
  new Map(ALLERGY_TRIGGER_GROUPS.map(item => [item.key, item.title]));

export type RiskAssessmentInput = Pick<
  PatientScreeningSession,
  'photoComparison' | 'allergyTriggers'
>;

/**
 * Đánh giá nguy cơ nhập viện / cần đến cơ sở y tế dựa trên dữ liệu sàng lọc Bước 3.
 * Trả về danh sách căn cứ minh bạch (`reasons[]`) để không trở thành hộp đen lâm sàng.
 */
export function evaluateScreeningRisk(
  session: RiskAssessmentInput,
  evaluatedAt: string = new Date().toISOString(),
): RiskAssessmentResult {
  const reasons: RiskReason[] = [];
  const allergyTriggers = session.allergyTriggers;
  const photoComparison = session.photoComparison;

  // 1. Tiền sử phản vệ
  if (allergyTriggers?.hasAnaphylaxisHistory === 'yes') {
    const detail = allergyTriggers.anaphylaxisTriggerDetail.trim();
    reasons.push({
      code: 'anaphylaxis_history',
      title: 'Tiền sử phản vệ',
      detail: detail
        ? `Đã từng bị phản vệ với tác nhân: ${detail}.`
        : 'Đã từng có tiền sử phản vệ trước đây.',
      source: 'anaphylaxis_history',
    });
  }

  // 2. Bệnh nền nguy cơ cao (chỉ xét 5 bệnh nền nặng trong HIGH_RISK_COMORBIDITIES)
  if (allergyTriggers?.comorbidities?.length) {
    const matchedLabels: string[] = [];
    const seen = new Set<ScreeningComorbidityKey>();

    for (const key of allergyTriggers.comorbidities) {
      if (HIGH_RISK_COMORBIDITY_SET.has(key) && !seen.has(key)) {
        seen.add(key);
        matchedLabels.push(COMORBIDITY_LABEL_MAP.get(key) ?? key);
      }
    }

    if (matchedLabels.length > 0) {
      reasons.push({
        code: 'high_risk_comorbidity',
        title: 'Bệnh nền nguy cơ cao',
        detail: `Có bệnh nền cần theo dõi sát: ${matchedLabels.join(', ')}.`,
        source: 'comorbidity',
      });
    }
  }

  // 3. Kết quả so sánh ảnh tổn thương nặng lên nhanh
  if (photoComparison?.outcome === 'worsening_rapidly') {
    const note = photoComparison.note?.trim();
    reasons.push({
      code: 'photo_worsening_rapidly',
      title: 'Tổn thương tiến triển nhanh',
      detail: note
        ? `Tổn thương lan rộng / nặng lên nhanh so với ảnh trước (${note}).`
        : 'Tổn thương lan rộng / nặng lên nhanh so với ảnh trước.',
      source: 'photo_comparison',
    });
  }

  // 4. Dị nguyên nghi ngờ kèm tiền sử phản ứng tương tự
  if (allergyTriggers) {
    const groupKeys: AllergyTriggerGroupKey[] = [
      'food',
      'medication',
      'insect',
      'other',
    ];
    for (const groupKey of groupKeys) {
      const group = allergyTriggers[groupKey];
      const agent = group.suspectedAgent.trim();
      if (agent && group.previousSimilarReaction === 'yes') {
        const groupTitle = TRIGGER_GROUP_TITLE_MAP.get(groupKey) ?? groupKey;
        const duration = group.exposureDuration.trim();
        reasons.push({
          code: `recurrent_allergy_trigger_${groupKey}`,
          title: `Tái phản ứng với dị nguyên (${groupTitle})`,
          detail: duration
            ? `Nghi ngờ tác nhân "${agent}" (khởi phát sau ${duration}) và từng có phản ứng tương tự.`
            : `Nghi ngờ tác nhân "${agent}" và từng có phản ứng tương tự.`,
          source: 'allergy_trigger',
        });
      }
    }
  }

  const hasHighRisk = reasons.length > 0;
  return {
    level: hasHighRisk ? 'high' : 'standard',
    recommendHospital: hasHighRisk,
    reasons,
    evaluatedAt,
  };
}
