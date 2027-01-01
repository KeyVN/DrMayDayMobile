import { z } from 'zod';

export type ScreeningBranchType = 'acute' | 'chronic';

export type ScreeningTriState = 'yes' | 'no' | 'unknown';

export type AllergyTriggerGroupKey = 'food' | 'medication' | 'insect' | 'other';

export type PhotoComparisonOutcome =
  | 'better'
  | 'unchanged'
  | 'worsening_rapidly';

export type ScreeningComorbidityKey =
  | 'asthma'
  | 'copd'
  | 'allergic_rhinitis'
  | 'cardiovascular'
  | 'recurrent_syncope'
  | 'mast_cell_disorder'
  | 'atopic_dermatitis';

export type RiskLevel = 'high' | 'standard';

export type RiskReasonSource =
  | 'photo_comparison'
  | 'allergy_trigger'
  | 'anaphylaxis_history'
  | 'comorbidity'
  | 'red_alert';

export interface ScreeningTriStateOption {
  value: ScreeningTriState;
  label: string;
}

export const SCREENING_TRI_STATE_OPTIONS: ReadonlyArray<ScreeningTriStateOption> =
  [
    { value: 'yes', label: 'Có' },
    { value: 'no', label: 'Không' },
    { value: 'unknown', label: 'Không rõ' },
  ];

export interface AllergyTriggerGroupMeta {
  key: AllergyTriggerGroupKey;
  title: string;
  subtitle: string;
  agentLabel: string;
  agentPlaceholder: string;
  durationLabel: string;
  durationPlaceholder: string;
  durationHelperText: string;
}

export const ALLERGY_TRIGGER_GROUPS: ReadonlyArray<AllergyTriggerGroupMeta> = [
  {
    key: 'food',
    title: 'Thức ăn',
    subtitle: 'Hải sản, đậu phộng, sữa, trứng, thực phẩm lạ...',
    agentLabel: 'Thức ăn nghi ngờ',
    agentPlaceholder: 'Ví dụ: Tôm, cua, đậu phộng',
    durationLabel: 'Thời gian từ lúc ăn đến khi nổi triệu chứng',
    durationPlaceholder: 'Ví dụ: 30 phút, 2 giờ',
    durationHelperText: 'Có thể ghi theo phút, giờ hoặc ngày.',
  },
  {
    key: 'medication',
    title: 'Thuốc',
    subtitle:
      'Kháng sinh, giảm đau NSAID, thuốc đông y, thực phẩm chức năng...',
    agentLabel: 'Thuốc nghi ngờ',
    agentPlaceholder: 'Ví dụ: Amoxicillin, Ibuprofen',
    durationLabel: 'Thời gian từ lúc dùng thuốc đến khi nổi triệu chứng',
    durationPlaceholder: 'Ví dụ: 1 giờ, 1 ngày',
    durationHelperText: 'Có thể ghi theo phút, giờ hoặc ngày.',
  },
  {
    key: 'insect',
    title: 'Côn trùng đốt / chích',
    subtitle: 'Ong, kiến lửa, muỗi, sâu róm hoặc côn trùng lạ...',
    agentLabel: 'Loại côn trùng nghi ngờ',
    agentPlaceholder: 'Ví dụ: Ong vò vẽ, kiến lửa',
    durationLabel: 'Thời gian từ lúc bị đốt/chích đến khi nổi triệu chứng',
    durationPlaceholder: 'Ví dụ: 15 phút, 1 giờ',
    durationHelperText: 'Có thể ghi theo phút, giờ hoặc ngày.',
  },
  {
    key: 'other',
    title: 'Yếu tố khác',
    subtitle: 'Nhiệt độ lạnh/nóng, mỹ phẩm, phấn hoa, stress, vận động...',
    agentLabel: 'Yếu tố nghi ngờ khác',
    agentPlaceholder: 'Ví dụ: Nước lạnh, mỹ phẩm mới, phấn hoa',
    durationLabel: 'Thời gian từ lúc tiếp xúc đến khi nổi triệu chứng',
    durationPlaceholder: 'Ví dụ: 20 phút, 3 giờ',
    durationHelperText: 'Có thể ghi theo phút, giờ hoặc ngày.',
  },
];

export interface ScreeningComorbidityMeta {
  key: ScreeningComorbidityKey;
  label: string;
}

/**
 * 7 bệnh nền cần tầm soát theo Slide p6 (Bước 3.2 sàng lọc Bệnh nhân).
 */
export const SCREENING_COMORBIDITIES: ReadonlyArray<ScreeningComorbidityMeta> =
  [
    { key: 'asthma', label: 'Hen phế quản' },
    { key: 'copd', label: 'COPD' },
    { key: 'allergic_rhinitis', label: 'Viêm mũi dị ứng' },
    { key: 'cardiovascular', label: 'Bệnh tim mạch' },
    { key: 'recurrent_syncope', label: 'Ngất tái diễn' },
    { key: 'mast_cell_disorder', label: 'Rối loạn tế bào mast' },
    { key: 'atopic_dermatitis', label: 'Viêm da cơ địa' },
  ];

export interface PhotoComparisonDraft {
  previousPhotoUri?: string | null;
  previousAttachmentId?: string | null;
  previousCapturedAt?: string | null;
  newPhotoUri?: string | null;
  newAttachmentId?: string | null;
  outcome: PhotoComparisonOutcome;
  note?: string;
  comparedAt: string;
}

export interface AllergyTriggerGroupDraft {
  suspectedAgent: string;
  exposureDuration: string;
  previousSimilarReaction: ScreeningTriState;
}

export interface AllergyTriggersDraft {
  food: AllergyTriggerGroupDraft;
  medication: AllergyTriggerGroupDraft;
  insect: AllergyTriggerGroupDraft;
  other: AllergyTriggerGroupDraft;
  hasAnaphylaxisHistory: ScreeningTriState;
  anaphylaxisTriggerDetail: string;
  comorbidities: ScreeningComorbidityKey[];
  otherComorbidityDetail: string;
}

export interface RiskReason {
  code: string;
  title: string;
  detail: string;
  source: RiskReasonSource;
}

export interface RiskAssessmentResult {
  level: RiskLevel;
  recommendHospital: boolean;
  reasons: RiskReason[];
  evaluatedAt: string;
}

export type ScreeningLesionType = 'wheal' | 'angioedema' | 'both';

export type ScreeningWhealDuration = 'lt_1h' | '1_24h' | 'gt_24h';

export interface ScreeningUas7Day1Draft {
  whealScore: number;
  itchScore: number;
  recordedAt: string;
}

export interface PatientScreeningSession {
  userId: string;
  branchType?: ScreeningBranchType;
  lesionType?: ScreeningLesionType;
  whealDuration?: ScreeningWhealDuration;
  templateId?: string;
  photoComparison?: PhotoComparisonDraft;
  allergyTriggers?: AllergyTriggersDraft;
  riskAssessment?: RiskAssessmentResult;
  uas7Day1?: ScreeningUas7Day1Draft;
  updatedAt: string;
}

export function createEmptyAllergyTriggerGroupDraft(): AllergyTriggerGroupDraft {
  return {
    suspectedAgent: '',
    exposureDuration: '',
    previousSimilarReaction: 'unknown',
  };
}

export function createEmptyAllergyTriggersDraft(): AllergyTriggersDraft {
  return {
    food: createEmptyAllergyTriggerGroupDraft(),
    medication: createEmptyAllergyTriggerGroupDraft(),
    insect: createEmptyAllergyTriggerGroupDraft(),
    other: createEmptyAllergyTriggerGroupDraft(),
    hasAnaphylaxisHistory: 'unknown',
    anaphylaxisTriggerDetail: '',
    comorbidities: [],
    otherComorbidityDetail: '',
  };
}

export const screeningBranchTypeSchema = z.enum(['acute', 'chronic']);

export const screeningTriStateSchema = z.enum(['yes', 'no', 'unknown']);

export const photoComparisonOutcomeSchema = z.enum([
  'better',
  'unchanged',
  'worsening_rapidly',
]);

export const screeningComorbidityKeySchema = z.enum([
  'asthma',
  'copd',
  'allergic_rhinitis',
  'cardiovascular',
  'recurrent_syncope',
  'mast_cell_disorder',
  'atopic_dermatitis',
]);

export const riskLevelSchema = z.enum(['high', 'standard']);

export const riskReasonSourceSchema = z.enum([
  'photo_comparison',
  'allergy_trigger',
  'anaphylaxis_history',
  'comorbidity',
  'red_alert',
]);

export const photoComparisonDraftSchema: z.ZodType<PhotoComparisonDraft> =
  z.object({
    previousPhotoUri: z.string().nullable().optional(),
    previousAttachmentId: z.string().nullable().optional(),
    previousCapturedAt: z.string().nullable().optional(),
    newPhotoUri: z.string().nullable().optional(),
    newAttachmentId: z.string().nullable().optional(),
    outcome: photoComparisonOutcomeSchema,
    note: z.string().optional(),
    comparedAt: z.string().min(1),
  });

export const allergyTriggerGroupDraftSchema: z.ZodType<AllergyTriggerGroupDraft> =
  z.object({
    suspectedAgent: z.string(),
    exposureDuration: z.string(),
    previousSimilarReaction: screeningTriStateSchema,
  });

export const allergyTriggersDraftSchema: z.ZodType<AllergyTriggersDraft> =
  z.object({
    food: allergyTriggerGroupDraftSchema,
    medication: allergyTriggerGroupDraftSchema,
    insect: allergyTriggerGroupDraftSchema,
    other: allergyTriggerGroupDraftSchema,
    hasAnaphylaxisHistory: screeningTriStateSchema,
    anaphylaxisTriggerDetail: z.string(),
    comorbidities: z.array(screeningComorbidityKeySchema),
    otherComorbidityDetail: z.string(),
  });

export const riskReasonSchema: z.ZodType<RiskReason> = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  detail: z.string(),
  source: riskReasonSourceSchema,
});

export const riskAssessmentResultSchema: z.ZodType<RiskAssessmentResult> =
  z.object({
    level: riskLevelSchema,
    recommendHospital: z.boolean(),
    reasons: z.array(riskReasonSchema),
    evaluatedAt: z.string().min(1),
  });

export const screeningLesionTypeSchema = z.enum([
  'wheal',
  'angioedema',
  'both',
]);

export const screeningWhealDurationSchema = z.enum([
  'lt_1h',
  '1_24h',
  'gt_24h',
]);

export const screeningUas7Day1DraftSchema: z.ZodType<ScreeningUas7Day1Draft> =
  z.object({
    whealScore: z.number().int().min(0).max(3),
    itchScore: z.number().int().min(0).max(3),
    recordedAt: z.string().min(1),
  });

export const patientScreeningSessionSchema: z.ZodType<PatientScreeningSession> =
  z.object({
    userId: z.string().min(1),
    branchType: screeningBranchTypeSchema.optional(),
    lesionType: screeningLesionTypeSchema.optional(),
    whealDuration: screeningWhealDurationSchema.optional(),
    templateId: z.string().min(1).optional(),
    photoComparison: photoComparisonDraftSchema.optional(),
    allergyTriggers: allergyTriggersDraftSchema.optional(),
    riskAssessment: riskAssessmentResultSchema.optional(),
    uas7Day1: screeningUas7Day1DraftSchema.optional(),
    updatedAt: z.string().min(1),
  });
