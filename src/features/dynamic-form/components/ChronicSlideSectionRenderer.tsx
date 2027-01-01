import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  TemplateOption,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';
import { useSessionStore } from '../../../core/session/sessionStore';
import {
  requestCameraAccess,
  requestLibraryAccess,
  showCameraPermissionDenied,
} from '../../media/services/mediaPermissions';
import { loadScreeningDraft } from '../../patient-screening/storage/screeningDraftStore';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideDashedButton,
  SlideNoteCallout,
  SlideOptionCard,
  SlideStepper,
} from '../../patient-screening/ui';
import { parseCheckboxValues } from '../engine/answerReducer';
import { CHRONIC_B_QUESTION_IDS } from '../templates/chronicBTemplateFallback';
import { QuestionItem } from './QuestionItem';
import { MatrixCardField } from './MatrixCardField';
import { MedicationListField } from './MedicationListField';

export const CHRONIC_B3_SUBSTEP_QUESTION_IDS: readonly (readonly string[])[] = [
  [
    CHRONIC_B_QUESTION_IDS.b3CurrentActive,
    CHRONIC_B_QUESTION_IDS.b3WhealPhoto,
    CHRONIC_B_QUESTION_IDS.b3WhealLocations,
  ],
  [
    CHRONIC_B_QUESTION_IDS.b3WhealCircumstances,
    CHRONIC_B_QUESTION_IDS.b3MostFrequentCircumstance,
  ],
  [CHRONIC_B_QUESTION_IDS.b3LesionMatrix],
  [CHRONIC_B_QUESTION_IDS.b3AggravatingFactors],
];

export const CHRONIC_B4_SUBSTEP_QUESTION_IDS: readonly (readonly string[])[] = [
  [CHRONIC_B_QUESTION_IDS.b4Circumstances],
  [
    CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
    CHRONIC_B_QUESTION_IDS.b4AirwaySymptoms,
    CHRONIC_B_QUESTION_IDS.b4Laterality,
    CHRONIC_B_QUESTION_IDS.b4TotalEpisodesCount,
    CHRONIC_B_QUESTION_IDS.b4HospitalVisitCount,
  ],
  [
    CHRONIC_B_QUESTION_IDS.b4DurationWithoutMed,
    CHRONIC_B_QUESTION_IDS.b4DurationWithMed,
    CHRONIC_B_QUESTION_IDS.b4Recent7DaysAas7Bridge,
  ],
];

export function getChronicSubStepCount(section: TemplateSection): number {
  if (section.id === 'cb-sec-b3') {
    return CHRONIC_B3_SUBSTEP_QUESTION_IDS.length;
  }
  if (section.id === 'cb-sec-b4') {
    return CHRONIC_B4_SUBSTEP_QUESTION_IDS.length;
  }
  return 1;
}

export interface ChronicSlideSectionRendererProps {
  section: TemplateSection;
  questions: TemplateQuestion[];
  answers: Record<string, DynamicFormAnswerValue>;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  /** Question IDs actually prefilled from Step 3 (CR-6 guard for B.7 highlight). */
  prefilledQuestionIds?: readonly string[];
  /** Zero-based sub-step index for multi-part B.3 (0..3) and B.4 (0..2). */
  subStepIndex?: number;
  errors: Record<string, string>;
  onTextChange: (qId: string, val: string) => void;
  onRadioSelect: (qId: string, optId: string | null, optVal: string) => void;
  onCheckboxToggle: (qId: string, optVal: string) => void;
  onAttachmentsChange: (qId: string, attachments: MediaAttachment[]) => void;
  onRedAlertTrigger?: (reason: string) => void;
  fallbackRender: () => ReactNode;
}

export interface FamilyMemberEntry {
  id: string;
  relation: string;
  condition: string;
  note: string;
}

const B3_TRIGGER_SHORT_LABELS: Record<string, string> = {
  scratch_friction: 'Gãi, chà xát',
  delayed_pressure: 'Tì đè, đồ chật',
  cold: 'Tiếp xúc lạnh',
  heat: 'Tiếp xúc nóng',
  exercise_sweat: 'Nước nóng, thể dục, ăn cay',
  sunlight: 'Ra nắng',
  water: 'Tiếp xúc nước',
  vibration: 'Rung, lắc',
  contact_substance: 'Vật\u00A0cụ\u00A0thể',
  food_drink: 'Thực phẩm / rượu bia',
  other: 'Khác',
};

function getConciseB2OrderLabel(option: TemplateOption): string {
  const val = option.option_value.toLowerCase();
  if (val.includes('wheal') || val.includes('san_phu')) {
    return 'Sẩn phù';
  }
  if (val.includes('angioedema') || val.includes('phu_mach')) {
    return 'Phù mạch';
  }
  if (
    val.includes('same') ||
    val.includes('simultaneous') ||
    val.includes('dong_thoi') ||
    val.includes('both')
  ) {
    return 'Đồng thời';
  }
  return option.option_label;
}

const PREFILL_ROW_BG = '#EEF4F4';
const PREFILL_ROW_BORDER = '#B7D5D8';
const PREFILL_SUBTEXT_COLOR = '#1F7D86';

const B3_LOCATION_SINGLE_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: 'generalized', label: 'Khắp cơ thể, không cố định' },
  { value: 'specific_sites', label: 'Một vài vị trí đặc biệt (ghi rõ)' },
  { value: 'unknown', label: 'Không rõ / không để ý' },
];

const B3_FREQ_SHORT_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: 'spontaneous_more', label: 'Ngẫu nhiên' },
  { value: 'inducible_more', label: 'Kích thích' },
  { value: 'equal', label: 'Tương đương' },
];

const B4_GENERAL_SLIDE_LABELS: Record<string, string> = {
  spontaneous: 'Ngẫu nhiên',
  physical_trigger: 'Sau áp lực, tì đè — đứng lâu, bê nặng, đồ chật',
  food: 'Sau khi ngủ dậy',
  other: 'Sau khi tiếp xúc lạnh',
};

const B4_DRUG_SLIDE_LABELS: Record<string, string> = {
  nsaids: 'Thuốc giảm đau kháng viêm (NSAIDs)',
  ace_inhibitors: 'Thuốc ức chế men chuyển',
  opioids: 'Opioids',
  other_drugs: 'Thuốc khác (ghi rõ)',
};

const B4_LOC_SLIDE_ORDER = [
  'lips',
  'eyelid',
  'tongue',
  'face',
  'throat_larynx',
  'hands',
  'feet',
  'genital',
] as const;

const B4_LOC_SLIDE_LABELS: Record<string, string> = {
  lips: 'Môi',
  eyelid: 'Mí mắt',
  tongue: 'Lưỡi',
  face: 'Vùng khác trên mặt',
  throat_larynx: 'Họng – thanh quản',
  hands: 'Bàn tay',
  feet: 'Bàn chân',
  genital: 'Bộ phận sinh dục',
};

const B4_ORDER_ROW_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'wheal_first', label: 'Sẩn phù' },
  { value: 'angioedema_first', label: 'Phù mạch' },
  { value: 'simultaneous', label: 'Đồng thời' },
];

const B4_TIMESPAN_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'under_3m', label: 'Trong 3 tháng' },
  { value: '4_to_12m', label: '4–12 tháng' },
  { value: 'over_1y', label: 'Trên 1 năm' },
];

const B7_CYCLE_ORDER = ['yes', 'no', 'unknown'] as const;

function normalizeB7TriState(val: string): 'yes' | 'no' | 'unknown' | '' {
  const lower = val.trim().toLowerCase();
  if (lower === 'yes' || lower === 'co') return 'yes';
  if (lower === 'no' || lower === 'khong') return 'no';
  if (lower === 'unknown' || lower === 'khong_ro') return 'unknown';
  return '';
}

function getB7PillLabel(val: string): string {
  const norm = normalizeB7TriState(val);
  if (norm === 'yes') return 'Có';
  if (norm === 'no') return 'Không';
  if (norm === 'unknown') return 'Không rõ';
  return 'Chưa chọn ▾';
}

function normalizeTriStateOptions(
  options?: TemplateOption[],
): TemplateOption[] {
  if (!options || options.length === 0) {
    return [];
  }
  return options.map(opt => {
    const norm = normalizeB7TriState(opt.option_value);
    return norm ? { ...opt, option_label: getB7PillLabel(norm) } : opt;
  });
}

function getNextB7Value(current: string): (typeof B7_CYCLE_ORDER)[number] {
  const norm = normalizeB7TriState(current);
  const idx = B7_CYCLE_ORDER.indexOf(norm as (typeof B7_CYCLE_ORDER)[number]);
  if (idx < 0) {
    return 'yes';
  }
  return B7_CYCLE_ORDER[(idx + 1) % B7_CYCLE_ORDER.length];
}

function resolveB7OptionForCanonical(
  options: TemplateOption[] | undefined,
  canonical: (typeof B7_CYCLE_ORDER)[number],
): TemplateOption | undefined {
  if (!options || options.length === 0) {
    return undefined;
  }
  return options.find(
    opt => normalizeB7TriState(opt.option_value) === canonical,
  );
}

function formatB7PrefillDetail(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'Đã lấy từ Bước 3 — chỉ cần xác nhận';
  }
  const stripped = trimmed
    .replace(/^(?:Thức ăn|Thuốc|Côn trùng|Yếu tố khác):\s*/i, '')
    .split(/[,;]/)[0]
    .trim();
  return `Đã lấy từ Bước 3: ${stripped || trimmed}`;
}

const DRUG_CIRCUMSTANCE_VALUES = new Set<string>([
  'nsaids',
  'ace_inhibitors',
  'opioids',
  'other_drugs',
]);

const HIT_SLOP_PILL = { top: 4, bottom: 4, left: 2, right: 2 } as const;

const B7_PAIRS: ReadonlyArray<{
  mainId: string;
  liveId: string;
  detailId: string;
  shortLabel: string;
  prefillable?: boolean;
}> = [
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
    liveId: 'MAN_B7_CO_DIA',
    detailId: CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail,
    shortLabel: 'Bệnh lý cơ địa — viêm da cơ địa, hen, viêm mũi dị ứng',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7ThyroidDisease,
    liveId: 'MAN_B7_TUYEN_GIAP',
    detailId: CHRONIC_B_QUESTION_IDS.b7ThyroidDiseaseDetail,
    shortLabel: 'Bệnh lý tuyến giáp',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7AutoimmuneDisease,
    liveId: 'MAN_B7_TU_MIEN',
    detailId: CHRONIC_B_QUESTION_IDS.b7AutoimmuneDiseaseDetail,
    shortLabel: 'Bệnh tự miễn',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
    liveId: 'MAN_B7_DI_UNG',
    detailId: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail,
    shortLabel: 'Tiền sử dị ứng thuốc / thức ăn',
    prefillable: true,
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
    liveId: 'MAN_B7_PHAN_VE',
    detailId: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail,
    shortLabel: 'Đã từng bị phản vệ',
    prefillable: true,
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7ChronicInfection,
    liveId: 'MAN_B7_VIEM_NHIEM_MAN',
    detailId: CHRONIC_B_QUESTION_IDS.b7ChronicInfectionDetail,
    shortLabel: 'Viêm nhiễm mạn tính — viêm xoang, H.pylori...',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7OtherDiseases,
    liveId: 'MAN_B7_BENH_KHAC',
    detailId: CHRONIC_B_QUESTION_IDS.b7OtherDiseasesDetail,
    shortLabel: 'Bệnh lý khác',
  },
];

function getTextValue(
  answers: Record<string, DynamicFormAnswerValue>,
  questionId: string,
): string {
  const answer = answers[questionId];
  return answer?.answer_text ?? answer?.answer_value ?? '';
}

function getRadioValue(
  answers: Record<string, DynamicFormAnswerValue>,
  questionId: string,
): string {
  const answer = answers[questionId];
  return answer?.answer_value ?? answer?.answer_text ?? '';
}

function getCheckboxValues(
  answers: Record<string, DynamicFormAnswerValue>,
  questionId: string,
): string[] {
  const answer = answers[questionId];
  return parseCheckboxValues(answer?.answer_value ?? answer?.answer_text);
}

function getAttachments(
  answers: Record<string, DynamicFormAnswerValue>,
  questionId: string,
): MediaAttachment[] {
  return answers[questionId]?.attachments ?? [];
}

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number.parseInt(trimmed, 10);
  return Number.isFinite(num) ? num : null;
}

function formatAttachmentDate(iso?: string): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}`;
}

export function parseFamilyMemberEntries(
  raw?: string | null,
): FamilyMemberEntry[] {
  if (!raw || raw.trim().length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.flatMap((item, index): FamilyMemberEntry[] => {
        if (!item || typeof item !== 'object') {
          return [];
        }
        const obj = item as Record<string, unknown>;
        return [
          {
            id:
              typeof obj.id === 'string' && obj.id
                ? obj.id
                : `fam-${index + 1}`,
            relation: typeof obj.relation === 'string' ? obj.relation : '',
            condition: typeof obj.condition === 'string' ? obj.condition : '',
            note: typeof obj.note === 'string' ? obj.note : '',
          },
        ];
      });
    }
  } catch {
    // Legacy plain text draft fallback below
  }
  return [
    {
      id: 'fam-1',
      relation: '',
      condition: '',
      note: raw,
    },
  ];
}

export function serializeFamilyMemberEntries(
  entries: readonly FamilyMemberEntry[],
): string {
  return JSON.stringify(entries);
}

function getNextFamilyId(
  entries: readonly FamilyMemberEntry[],
  counterRef: React.MutableRefObject<number>,
): string {
  const existing = new Set(entries.map(item => item.id));
  let candidate = `fam-${counterRef.current}`;
  while (existing.has(candidate)) {
    counterRef.current += 1;
    candidate = `fam-${counterRef.current}`;
  }
  counterRef.current += 1;
  return candidate;
}

function QuestionError({
  questionId,
  message,
}: {
  questionId: string;
  message?: string;
}): React.JSX.Element | null {
  if (!message) {
    return null;
  }
  return (
    <Text
      testID={`question-error-${questionId}`}
      accessibilityRole="alert"
      style={styles.errorText}
    >
      {message}
    </Text>
  );
}

function sortYesNoUnknownOptions(options: TemplateOption[]): TemplateOption[] {
  const rank: Record<string, number> = {
    yes: 0,
    no: 1,
    unknown: 2,
  };
  const allMatch = options.every(
    opt => normalizeB7TriState(opt.option_value) in rank,
  );
  if (!allMatch) {
    return options;
  }
  return [...options].sort(
    (a, b) =>
      (rank[normalizeB7TriState(a.option_value)] ?? 9) -
      (rank[normalizeB7TriState(b.option_value)] ?? 9),
  );
}

function SegmentedRadioRow({
  questionId,
  options,
  selectedValue,
  readOnly,
  compact = false,
  onSelect,
}: {
  questionId: string;
  options: TemplateOption[];
  selectedValue: string;
  readOnly: boolean;
  compact?: boolean;
  onSelect: (optId: string | null, optVal: string) => void;
}): React.JSX.Element {
  const orderedOptions = sortYesNoUnknownOptions(options);
  return (
    <View accessibilityRole="radiogroup" style={styles.segmentRow}>
      {orderedOptions.map(opt => {
        const selected = selectedValue === opt.option_value;
        return (
          <Pressable
            key={opt.id}
            testID={`question-${questionId}-option-${opt.option_value}`}
            disabled={readOnly}
            hitSlop={compact ? HIT_SLOP_PILL : undefined}
            accessibilityRole="radio"
            accessibilityState={{
              selected,
              checked: selected,
              disabled: readOnly,
            }}
            onPress={() => onSelect(opt.id, opt.option_value)}
            style={({ pressed }) => [
              compact ? styles.segmentChipCompact : styles.segmentChip,
              selected
                ? styles.segmentChipSelected
                : readOnly
                ? styles.segmentChipDisabled
                : styles.segmentChipDefault,
              pressed && !readOnly ? styles.pressed : null,
            ]}
          >
            <Text
              numberOfLines={compact ? 1 : 2}
              style={[
                compact
                  ? styles.segmentChipTextCompact
                  : styles.segmentChipText,
                styles.segmentChipTextCenter,
                selected
                  ? styles.segmentChipTextSelected
                  : styles.segmentChipTextDefault,
              ]}
            >
              {opt.option_label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Slide-exact renderer for Chronic Branch B sections B.1–B.8 (Slides 10–14).
 * Palette: Ink #16211F + Warm Sand #EAE7E1/#F1EEE8, danger red #FDF2F0/#C8402F for throat/larynx,
 * and prefill light blue #EEF4F4 for B.7 rows synced from Step 3.
 * Delegates B.9, B.10, and unknown/server sections to `fallbackRender()`.
 */
export function ChronicSlideSectionRenderer({
  section,
  questions,
  answers,
  readOnly,
  isOffline,
  medicalRecordId,
  prefilledQuestionIds,
  subStepIndex = 0,
  errors,
  onTextChange,
  onRadioSelect,
  onCheckboxToggle,
  onAttachmentsChange,
  onRedAlertTrigger,
  fallbackRender,
}: ChronicSlideSectionRendererProps): React.JSX.Element {
  const familyCounterRef = useRef(2);
  const userId = useSessionStore(state => state.user?.id?.trim() ?? '');
  const screeningPhotoFallback = useMemo(() => {
    if (!userId) {
      return null;
    }
    try {
      const draft = loadScreeningDraft(userId);
      const uri = draft?.photoComparison?.newPhotoUri?.trim();
      if (!uri) {
        return null;
      }
      return {
        uri,
        createdAt: draft?.photoComparison?.comparedAt ?? draft?.updatedAt,
      };
    } catch {
      return null;
    }
  }, [userId]);
  const [expandedB7RowId, setExpandedB7RowId] = useState<string | null>(null);
  const [b3CustomSiteText, setB3CustomSiteText] = useState('');
  const [b4TimeSpan, setB4TimeSpan] = useState<string>('4_to_12m');
  const prefilledSet = useMemo(
    () => new Set(prefilledQuestionIds ?? []),
    [prefilledQuestionIds],
  );

  const questionsById = useMemo(() => {
    const map = new Map<string, TemplateQuestion>();
    for (const q of questions) {
      map.set(q.id, q);
    }
    return map;
  }, [questions]);

  const b2WeeksQuestion =
    section.id === 'cb-sec-b2'
      ? questionsById.get(CHRONIC_B_QUESTION_IDS.b2TotalWeeks)
      : undefined;
  const b2WeeksRaw = b2WeeksQuestion
    ? getTextValue(answers, b2WeeksQuestion.id)
    : '';
  useEffect(() => {
    if (b2WeeksQuestion && !readOnly && b2WeeksRaw.trim() === '') {
      onTextChange(b2WeeksQuestion.id, '14');
    }
  }, [b2WeeksQuestion, b2WeeksRaw, onTextChange, readOnly]);

  const handlePickPhoto = (
    questionId: string,
    existing: MediaAttachment[],
    source: 'camera' | 'library',
  ) => {
    const applyResponse = (response: ImagePickerResponse) => {
      if (response.didCancel) {
        return;
      }
      if (response.errorCode === 'permission') {
        showCameraPermissionDenied();
        return;
      }
      const asset = response.assets?.[0];
      if (!asset?.uri) {
        return;
      }
      const nextAttachment: MediaAttachment = {
        id: `local-${Date.now()}`,
        file_url: asset.uri,
        media_type: 'image',
        mime_type: asset.type ?? 'image/jpeg',
        created_at: new Date().toISOString(),
      };
      onAttachmentsChange(questionId, [
        nextAttachment,
        ...existing.slice(0, 4),
      ]);
    };

    const run = async () => {
      const ok =
        source === 'camera'
          ? await requestCameraAccess()
          : await requestLibraryAccess();
      if (!ok) {
        return;
      }
      const response =
        source === 'camera'
          ? await launchCamera({ mediaType: 'photo', quality: 0.8 })
          : await launchImageLibrary({
              mediaType: 'photo',
              selectionLimit: 1,
              quality: 0.8,
            });
      applyResponse(response);
    };
    run().catch(() => undefined);
  };

  const renderPhotoBlock = (q: TemplateQuestion, reuseLabel: string) => {
    const attachments = getAttachments(answers, q.id);
    const reusedPhoto = attachments[0] ?? null;
    const effectiveUri =
      reusedPhoto?.file_url?.trim() || screeningPhotoFallback?.uri || '';
    const formattedDate = formatAttachmentDate(
      reusedPhoto?.created_at ?? screeningPhotoFallback?.createdAt,
    );

    return (
      <View key={q.id} style={styles.block}>
        <Text style={styles.questionTitle}>
          Chụp ảnh vùng da đang bị sẩn phù?
        </Text>
        <View
          testID={`chronic-photo-reuse-${q.id}`}
          style={styles.photoReuseCard}
        >
          {effectiveUri ? (
            <Image
              testID={`chronic-photo-reuse-image-${q.id}`}
              source={{ uri: effectiveUri }}
              style={styles.photoReuseThumb}
            />
          ) : (
            <View style={styles.photoReusePlaceholder} />
          )}
          <View style={styles.photoReuseTextCol}>
            <Text style={styles.photoReuseTitle}>{reuseLabel}</Text>
            <Text style={styles.photoReuseMeta}>
              {formattedDate
                ? `Chụp ${formattedDate} · vẫn còn hiệu lực`
                : 'Ảnh đã tải sẵn · vẫn còn hiệu lực'}
            </Text>
          </View>
        </View>

        <Pressable
          testID={`media-picker-${q.id}`}
          accessibilityRole="button"
          accessibilityLabel="Chụp ảnh mới"
          disabled={readOnly || isOffline}
          onPress={() => handlePickPhoto(q.id, attachments, 'camera')}
          style={({ pressed }) => [
            styles.newPhotoOutlineBtn,
            readOnly || isOffline ? styles.inputDisabled : null,
            pressed && !readOnly && !isOffline ? styles.pressed : null,
          ]}
        >
          <Text style={styles.newPhotoOutlineText}>Chụp ảnh mới</Text>
        </Pressable>
        <QuestionError questionId={q.id} message={errors[q.id]} />
      </View>
    );
  };

  const renderB1 = () => {
    const q1 = questionsById.get(CHRONIC_B_QUESTION_IDS.b1PreviousDiagnosis);
    const q2 = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b1InitialDiagnosisToday,
    );

    return (
      <View testID="chronic-section-b1" style={styles.sectionStack}>
        {[q1, q2].map(q =>
          q ? (
            <View key={q.id} style={styles.block}>
              <Text style={styles.questionTitle}>{q.question_text}</Text>
              <TextInput
                testID={`chronic-input-${q.id}`}
                accessibilityLabel={q.question_text}
                editable={!readOnly}
                multiline
                textAlignVertical="top"
                value={getTextValue(answers, q.id)}
                placeholder={q.placeholder || 'Có thể để trống...'}
                placeholderTextColor={SLIDE_COLORS.textDisabled}
                onChangeText={val => onTextChange(q.id, val)}
                style={[
                  styles.sandMultilineInput,
                  readOnly ? styles.inputDisabled : null,
                ]}
              />
              <QuestionError questionId={q.id} message={errors[q.id]} />
            </View>
          ) : null,
        )}

        <SlideNoteCallout
          variant="sand"
          body="Không nhớ rõ thì để trống — bác sĩ sẽ đối chiếu lại từ hệ thống."
        />
      </View>
    );
  };

  const renderB2 = () => {
    const weeksQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b2TotalWeeks);
    const manifQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b2Manifestation);
    const orderQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b2ManifestationOrder,
    );

    const rawWeeks = weeksQ ? getTextValue(answers, weeksQ.id) : '';
    const parsedWeeks = parseOptionalInt(rawWeeks);
    const displayWeeks = parsedWeeks !== null ? parsedWeeks : 14;
    const selectedManif = manifQ ? getRadioValue(answers, manifQ.id) : '';
    const selectedOrder = orderQ ? getRadioValue(answers, orderQ.id) : '';

    return (
      <View testID="chronic-section-b2" style={styles.sectionStack}>
        {weeksQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{weeksQ.question_text}</Text>
            <SlideStepper
              testID="chronic-b2-weeks-stepper"
              value={displayWeeks}
              min={0}
              max={520}
              step={1}
              unit="tuần"
              disabled={readOnly}
              onChange={next => onTextChange(weeksQ.id, String(next))}
            />
            <QuestionError questionId={weeksQ.id} message={errors[weeksQ.id]} />
          </View>
        ) : null}

        {manifQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{manifQ.question_text}</Text>
            <View style={styles.optionStack}>
              {(manifQ.options ?? []).map(opt => (
                <SlideOptionCard
                  key={opt.id}
                  testID={`question-${manifQ.id}-option-${opt.option_value}`}
                  label={opt.option_label}
                  selected={selectedManif === opt.option_value}
                  mode="single"
                  tone="ink"
                  hideIndicator
                  disabled={readOnly}
                  onPress={() =>
                    onRadioSelect(manifQ.id, opt.id, opt.option_value)
                  }
                />
              ))}
            </View>
            <QuestionError questionId={manifQ.id} message={errors[manifQ.id]} />
          </View>
        ) : null}

        {orderQ ? (
          <View testID={`question-card-${orderQ.id}`} style={styles.block}>
            <Text style={styles.questionTitle}>{orderQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={orderQ.id}
              options={(orderQ.options ?? []).map(opt => ({
                ...opt,
                option_label: getConciseB2OrderLabel(opt),
              }))}
              selectedValue={selectedOrder}
              readOnly={readOnly}
              onSelect={(optId, optVal) =>
                onRadioSelect(orderQ.id, optId, optVal)
              }
            />
            <QuestionError questionId={orderQ.id} message={errors[orderQ.id]} />
          </View>
        ) : null}

        <SlideNoteCallout
          variant="sand"
          body="Chọn “cả hai” → app hiện tiếp cả mục B.3 và B.4."
        />
      </View>
    );
  };

  const renderB3 = () => {
    const activeQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b3CurrentActive);
    const photoQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b3WhealPhoto);
    const locQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b3WhealLocations);
    const circQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b3WhealCircumstances,
    );
    const freqQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b3MostFrequentCircumstance,
    );
    const matrixQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b3LesionMatrix);
    const aggQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b3AggravatingFactors);

    const safeSub = Math.min(Math.max(0, subStepIndex), 3);

    // B.3a (1/4): Active binary + Photo reuse dashed card + 3 single-select location cards
    if (safeSub === 0) {
      const selectedLocs = locQ ? getCheckboxValues(answers, locQ.id) : [];
      const activeLocVal = selectedLocs[0] ?? '';
      const activeOptions = (activeQ?.options ?? []).map(opt => ({
        ...opt,
        option_label:
          opt.option_value === 'yes'
            ? 'Có'
            : opt.option_value === 'no'
            ? 'Không'
            : opt.option_label,
      }));

      return (
        <View testID="chronic-section-b3" style={styles.sectionStack}>
          {activeQ ? (
            <View style={styles.block}>
              <Text style={styles.slideHeading}>
                Hiện tại bạn có đang bị nổi sẩn phù không?
              </Text>
              <SegmentedRadioRow
                questionId={activeQ.id}
                options={activeOptions}
                selectedValue={getRadioValue(answers, activeQ.id)}
                readOnly={readOnly}
                onSelect={(optId, optVal) =>
                  onRadioSelect(activeQ.id, optId, optVal)
                }
              />
              <QuestionError
                questionId={activeQ.id}
                message={errors[activeQ.id]}
              />
            </View>
          ) : null}

          {photoQ
            ? renderPhotoBlock(photoQ, 'Dùng lại ảnh đã tải ở Bước 3')
            : null}

          {locQ ? (
            <View style={styles.block}>
              <Text style={styles.questionTitle}>
                Sẩn phù xuất hiện ở đâu trên cơ thể?
              </Text>
              <View style={styles.optionStack}>
                {B3_LOCATION_SINGLE_OPTIONS.map(opt => {
                  const selected =
                    activeLocVal === opt.value ||
                    (opt.value === 'generalized' &&
                      selectedLocs.length > 0 &&
                      !B3_LOCATION_SINGLE_OPTIONS.some(
                        item => item.value === activeLocVal,
                      ));
                  return (
                    <SlideOptionCard
                      key={opt.value}
                      testID={`chronic-option-${locQ.id}-${opt.value}`}
                      label={opt.label}
                      selected={selected}
                      mode="single"
                      tone="ink"
                      hideIndicator
                      disabled={readOnly}
                      onPress={() =>
                        onTextChange(locQ.id, JSON.stringify([opt.value]))
                      }
                    />
                  );
                })}
              </View>
              {activeLocVal === 'specific_sites' ? (
                <TextInput
                  testID={`chronic-b3-location-detail-${locQ.id}`}
                  editable={!readOnly}
                  value={b3CustomSiteText}
                  onChangeText={setB3CustomSiteText}
                  placeholder="Ghi rõ vị trí đặc biệt..."
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  style={styles.sandInput}
                />
              ) : null}
              <QuestionError questionId={locQ.id} message={errors[locQ.id]} />
            </View>
          ) : null}
        </View>
      );
    }

    // B.3b (2/4): Spontaneous card + trigger chips + 1-row 3-button sand box
    if (safeSub === 1) {
      const circOptions = circQ?.options ?? [];
      const spontaneousOpt = circOptions.find(
        opt => opt.option_value === 'spontaneous',
      );
      const triggerOpts = circOptions.filter(
        opt => opt.option_value !== 'spontaneous',
      );
      const selectedCirc = circQ ? getCheckboxValues(answers, circQ.id) : [];

      return (
        <View testID="chronic-section-b3" style={styles.sectionStack}>
          {circQ ? (
            <View style={styles.block}>
              <Text style={styles.slideHeading}>
                Sẩn phù thường xuất hiện trong hoàn cảnh nào?
              </Text>
              {spontaneousOpt ? (
                <SlideOptionCard
                  testID={`chronic-option-${circQ.id}-${spontaneousOpt.option_value}`}
                  label={spontaneousOpt.option_label}
                  selected={selectedCirc.includes(spontaneousOpt.option_value)}
                  mode="multiple"
                  tone="ink"
                  hideIndicator
                  disabled={readOnly}
                  onPress={() =>
                    onCheckboxToggle(circQ.id, spontaneousOpt.option_value)
                  }
                />
              ) : null}
              <Text style={styles.subEyebrow}>CÓ YẾU TỐ KÍCH THÍCH</Text>
              <View style={styles.chipWrap}>
                {triggerOpts.map(opt => {
                  const checked = selectedCirc.includes(opt.option_value);
                  const chipLabel =
                    B3_TRIGGER_SHORT_LABELS[opt.option_value] ??
                    opt.option_label;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`chronic-chip-${circQ.id}-${opt.option_value}`}
                      disabled={readOnly}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled: readOnly }}
                      onPress={() =>
                        onCheckboxToggle(circQ.id, opt.option_value)
                      }
                      style={({ pressed }) => [
                        styles.wrapChip,
                        checked
                          ? styles.wrapChipSelected
                          : styles.wrapChipDefault,
                        pressed && !readOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        numberOfLines={chipLabel.length <= 28 ? 1 : undefined}
                        textBreakStrategy="simple"
                        android_hyphenationFrequency="none"
                        style={[
                          styles.wrapChipText,
                          checked
                            ? styles.wrapChipTextSelected
                            : styles.wrapChipTextDefault,
                        ]}
                      >
                        {chipLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <QuestionError questionId={circQ.id} message={errors[circQ.id]} />
            </View>
          ) : null}

          {freqQ ? (
            <View style={styles.sandBox}>
              <Text style={styles.sandBoxTitle}>
                Cái nào xảy ra thường xuyên hơn?
              </Text>
              <View style={styles.freqSingleRow}>
                {B3_FREQ_SHORT_OPTIONS.map(item => {
                  const matchedOpt = (freqQ.options ?? []).find(
                    opt => opt.option_value === item.value,
                  );
                  const selected =
                    getRadioValue(answers, freqQ.id) === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      testID={`chronic-radio-${freqQ.id}-${item.value}`}
                      disabled={readOnly}
                      accessibilityRole="radio"
                      accessibilityState={{
                        selected,
                        checked: selected,
                        disabled: readOnly,
                      }}
                      onPress={() =>
                        onRadioSelect(
                          freqQ.id,
                          matchedOpt?.id ?? null,
                          item.value,
                        )
                      }
                      style={({ pressed }) => [
                        styles.freqSingleBtn,
                        selected
                          ? styles.wrapChipSelectedWhite
                          : styles.wrapChipWhite,
                        pressed && !readOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.wrapChipText,
                          styles.segmentChipTextCenter,
                          selected
                            ? styles.wrapChipTextSelected
                            : styles.wrapChipTextDefault,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <QuestionError questionId={freqQ.id} message={errors[freqQ.id]} />
            </View>
          ) : null}
        </View>
      );
    }

    // B.3c (3/4): Matrix cards (with HAY XUẤT HIỆN Sáng | Chiều | Đêm + add + note)
    if (safeSub === 2) {
      return (
        <View testID="chronic-section-b3" style={styles.sectionStackCompact}>
          {matrixQ ? (
            <View style={styles.blockCompact}>
              <Text style={styles.slideHeading}>
                Nốt sẩn của bạn trông thế nào?
              </Text>
              <MatrixCardField
                questionId={matrixQ.id}
                value={getTextValue(answers, matrixQ.id)}
                readOnly={readOnly}
                errorMessage={errors[matrixQ.id]}
                onChange={val => onTextChange(matrixQ.id, val)}
              />
            </View>
          ) : null}
        </View>
      );
    }

    // B.3d (4/4): Aggravating factors
    return (
      <View testID="chronic-section-b3" style={styles.sectionStack}>
        {aggQ ? (
          <View style={styles.block}>
            <Text style={styles.slideHeading}>
              Điều gì khiến sẩn phù nặng hơn?
            </Text>
            <View style={styles.chipWrap}>
              {(aggQ.options ?? []).map(opt => {
                const checked = getCheckboxValues(answers, aggQ.id).includes(
                  opt.option_value,
                );
                const chipLabel =
                  B3_TRIGGER_SHORT_LABELS[opt.option_value] ?? opt.option_label;
                return (
                  <Pressable
                    key={opt.id}
                    testID={`chronic-chip-${aggQ.id}-${opt.option_value}`}
                    disabled={readOnly}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: readOnly }}
                    onPress={() => onCheckboxToggle(aggQ.id, opt.option_value)}
                    style={({ pressed }) => [
                      styles.wrapChip,
                      checked
                        ? styles.wrapChipSelected
                        : styles.wrapChipDefault,
                      pressed && !readOnly ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      numberOfLines={chipLabel.length <= 28 ? 1 : undefined}
                      textBreakStrategy="simple"
                      android_hyphenationFrequency="none"
                      style={[
                        styles.wrapChipText,
                        checked
                          ? styles.wrapChipTextSelected
                          : styles.wrapChipTextDefault,
                      ]}
                    >
                      {chipLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <SlideNoteCallout
              variant="sand"
              body="Bạn có thể chọn nhiều yếu tố làm nốt sẩn bùng phát hoặc ngứa hơn."
            />
            <QuestionError questionId={aggQ.id} message={errors[aggQ.id]} />
          </View>
        ) : null}
      </View>
    );
  };

  const renderB4 = () => {
    const circQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b4Circumstances);
    const locQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
    );
    const airwayQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b4AirwaySymptoms);
    const latQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b4Laterality);
    const totalCountQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4TotalEpisodesCount,
    );
    const hospCountQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4HospitalVisitCount,
    );
    const durNoMedQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4DurationWithoutMed,
    );
    const durWithMedQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4DurationWithMed,
    );
    const bridgeQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4Recent7DaysAas7Bridge,
    );
    const photoQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b4AngioedemaPhoto);

    const safeSub = Math.min(Math.max(0, subStepIndex), 2);
    const selectedLocs = locQ ? getCheckboxValues(answers, locQ.id) : [];
    const hasThroatSelected = selectedLocs.includes('throat_larynx');
    const selectedAirway = airwayQ
      ? getCheckboxValues(answers, airwayQ.id)
      : [];

    const handleToggleLocation = (optValue: string) => {
      if (!locQ) {
        return;
      }
      const wasSelected = selectedLocs.includes(optValue);
      onCheckboxToggle(locQ.id, optValue);

      if (optValue === 'throat_larynx' && !wasSelected) {
        const hasAirwayNow = selectedAirway.some(item => item !== 'none');
        onRedAlertTrigger?.(
          hasAirwayNow
            ? 'Phù vùng họng – thanh quản kèm khó thở/khó nuốt — nguy cơ phản vệ.'
            : 'Đã chọn vị trí nguy hiểm: Họng – thanh quản.',
        );
      }
    };

    const handleToggleAirway = (optValue: string) => {
      if (!airwayQ) {
        return;
      }
      const wasSelected = selectedAirway.includes(optValue);
      onCheckboxToggle(airwayQ.id, optValue);

      if (optValue !== 'none' && !wasSelected && hasThroatSelected) {
        onRedAlertTrigger?.(
          'Phù vùng họng – thanh quản kèm khó thở/khó nuốt — nguy cơ phản vệ.',
        );
      }
    };

    // B.4a (1/3): Circumstances + Drug group separated
    if (safeSub === 0) {
      const circOptions = circQ?.options ?? [];
      const generalCircOpts = circOptions.filter(
        opt => !DRUG_CIRCUMSTANCE_VALUES.has(opt.option_value),
      );
      const drugCircOpts = circOptions.filter(opt =>
        DRUG_CIRCUMSTANCE_VALUES.has(opt.option_value),
      );
      const selectedCirc = circQ ? getCheckboxValues(answers, circQ.id) : [];

      return (
        <View testID="chronic-section-b4" style={styles.sectionStackCompact}>
          {circQ ? (
            <View style={styles.blockCompact}>
              <Text style={styles.slideHeading}>
                Phù mạch xuất hiện trong hoàn cảnh nào?
              </Text>
              <View style={styles.optionStack}>
                {generalCircOpts.map(opt => (
                  <SlideOptionCard
                    key={opt.id}
                    testID={`chronic-option-${circQ.id}-${opt.option_value}`}
                    label={
                      B4_GENERAL_SLIDE_LABELS[opt.option_value] ??
                      opt.option_label
                    }
                    selected={selectedCirc.includes(opt.option_value)}
                    mode="multiple"
                    tone="ink"
                    hideIndicator
                    disabled={readOnly}
                    onPress={() => onCheckboxToggle(circQ.id, opt.option_value)}
                  />
                ))}
              </View>
              {drugCircOpts.length > 0 ? (
                <>
                  <Text style={styles.subEyebrow}>SAU KHI DÙNG THUỐC</Text>
                  <View style={styles.optionStack}>
                    {drugCircOpts.map(opt => (
                      <SlideOptionCard
                        key={opt.id}
                        testID={`chronic-option-${circQ.id}-${opt.option_value}`}
                        label={
                          B4_DRUG_SLIDE_LABELS[opt.option_value] ??
                          opt.option_label
                        }
                        selected={selectedCirc.includes(opt.option_value)}
                        mode="multiple"
                        tone="ink"
                        hideIndicator
                        disabled={readOnly}
                        onPress={() =>
                          onCheckboxToggle(circQ.id, opt.option_value)
                        }
                      />
                    ))}
                  </View>
                </>
              ) : null}
              <QuestionError questionId={circQ.id} message={errors[circQ.id]} />
            </View>
          ) : null}
        </View>
      );
    }

    // B.4b (2/3): Location chips (red throat) + pink alert + Một bên | Hai bên + 2 numeric boxes
    if (safeSub === 1) {
      const orderedLocOptions = B4_LOC_SLIDE_ORDER.map(val =>
        (locQ?.options ?? []).find(opt => opt.option_value === val),
      ).filter((opt): opt is TemplateOption => Boolean(opt));
      const latOptions = (latQ?.options ?? [])
        .filter(
          opt =>
            opt.option_value === 'unilateral' ||
            opt.option_value === 'bilateral',
        )
        .map(opt => ({
          ...opt,
          option_label:
            opt.option_value === 'unilateral' ? 'Một bên' : 'Hai bên',
        }));

      return (
        <View testID="chronic-section-b4" style={styles.sectionStackCompact}>
          {locQ ? (
            <View style={styles.blockCompact}>
              <Text style={styles.slideHeading}>Bạn bị sưng ở vị trí nào?</Text>
              <View style={styles.chipWrap}>
                {orderedLocOptions.map(opt => {
                  const isDanger = opt.option_value === 'throat_larynx';
                  const checked = selectedLocs.includes(opt.option_value);
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`chronic-chip-${locQ.id}-${opt.option_value}`}
                      disabled={readOnly}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled: readOnly }}
                      onPress={() => handleToggleLocation(opt.option_value)}
                      style={({ pressed }) => [
                        styles.wrapChip,
                        isDanger
                          ? checked
                            ? styles.dangerChipSelected
                            : styles.dangerChipDefault
                          : checked
                          ? styles.wrapChipSelected
                          : styles.wrapChipDefault,
                        pressed && !readOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.wrapChipText,
                          isDanger
                            ? styles.dangerChipText
                            : checked
                            ? styles.wrapChipTextSelected
                            : styles.wrapChipTextDefault,
                        ]}
                      >
                        {B4_LOC_SLIDE_LABELS[opt.option_value] ??
                          opt.option_label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <SlideNoteCallout
                testID="chronic-b4-red-alert-note"
                variant="danger"
                body="Chọn họng – thanh quản kèm khó thở/khó nuốt sẽ kích hoạt lại cảnh báo phản vệ."
              />
              <QuestionError questionId={locQ.id} message={errors[locQ.id]} />
            </View>
          ) : null}

          {airwayQ && hasThroatSelected ? (
            <View style={styles.blockCompact}>
              <Text style={styles.subEyebrow}>
                TRIỆU CHỨNG ĐƯỜNG THỞ ĐI KÈM
              </Text>
              <View style={styles.chipWrap}>
                {(airwayQ.options ?? []).map(opt => {
                  const checked = selectedAirway.includes(opt.option_value);
                  const isRisky = opt.option_value !== 'none';
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`chronic-chip-${airwayQ.id}-${opt.option_value}`}
                      disabled={readOnly}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled: readOnly }}
                      onPress={() => handleToggleAirway(opt.option_value)}
                      style={({ pressed }) => [
                        styles.wrapChip,
                        checked && isRisky
                          ? styles.dangerChipSelected
                          : checked
                          ? styles.wrapChipSelected
                          : styles.wrapChipDefault,
                        pressed && !readOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.wrapChipText,
                          checked && isRisky
                            ? styles.dangerChipText
                            : checked
                            ? styles.wrapChipTextSelected
                            : styles.wrapChipTextDefault,
                        ]}
                      >
                        {opt.option_label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <QuestionError
                questionId={airwayQ.id}
                message={errors[airwayQ.id]}
              />
            </View>
          ) : null}

          {latQ ? (
            <View style={styles.blockCompact}>
              <SegmentedRadioRow
                questionId={latQ.id}
                options={latOptions}
                selectedValue={getRadioValue(answers, latQ.id)}
                readOnly={readOnly}
                compact
                onSelect={(optId, optVal) =>
                  onRadioSelect(latQ.id, optId, optVal)
                }
              />
              <QuestionError questionId={latQ.id} message={errors[latQ.id]} />
            </View>
          ) : null}

          {totalCountQ || hospCountQ ? (
            <View style={styles.blockCompact}>
              <Text style={styles.questionTitle}>
                Từ đầu đợt bệnh này, bạn bị sưng bao nhiêu lần?
              </Text>
              <View style={styles.twoColRow}>
                {totalCountQ ? (
                  <View style={styles.halfCol}>
                    <Text style={styles.fieldEyebrow}>TỔNG SỐ LẦN</Text>
                    <TextInput
                      testID={`chronic-input-${totalCountQ.id}`}
                      accessibilityLabel="Tổng số lần bị sưng"
                      editable={!readOnly}
                      keyboardType="number-pad"
                      value={getTextValue(answers, totalCountQ.id)}
                      placeholder="0"
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      onChangeText={val => onTextChange(totalCountQ.id, val)}
                      style={[
                        styles.numericBoxCompact,
                        styles.numericBoxTall,
                        readOnly ? styles.inputDisabled : null,
                      ]}
                    />
                    <QuestionError
                      questionId={totalCountQ.id}
                      message={errors[totalCountQ.id]}
                    />
                  </View>
                ) : null}
                {hospCountQ ? (
                  <View style={styles.halfCol}>
                    <Text style={styles.fieldEyebrow}>PHẢI ĐẾN VIỆN</Text>
                    <TextInput
                      testID={`chronic-input-${hospCountQ.id}`}
                      accessibilityLabel="Số lần phải đến viện"
                      editable={!readOnly}
                      keyboardType="number-pad"
                      value={getTextValue(answers, hospCountQ.id)}
                      placeholder="0"
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      onChangeText={val => onTextChange(hospCountQ.id, val)}
                      style={[
                        styles.numericBoxCompact,
                        styles.numericBoxTall,
                        readOnly ? styles.inputDisabled : null,
                      ]}
                    />
                    <QuestionError
                      questionId={hospCountQ.id}
                      message={errors[hospCountQ.id]}
                    />
                  </View>
                ) : null}
              </View>
              <SlideNoteCallout
                variant="sand"
                body="Tách 2 ô riêng thay vì một câu gộp như bản giấy."
              />
            </View>
          ) : null}
        </View>
      );
    }

    // B.4c (3/3): Duration chips (7 levels without med / 6 levels with med) + order & timeframe rows
    const currentOrder = getRadioValue(
      answers,
      CHRONIC_B_QUESTION_IDS.b2ManifestationOrder,
    );

    return (
      <View testID="chronic-section-b4" style={styles.sectionStackCompact}>
        <Text style={styles.slideHeading}>Mỗi lần sưng kéo dài bao lâu?</Text>

        {durNoMedQ ? (
          <View style={styles.borderedCardCompact}>
            <Text style={styles.borderedCardTitle}>Khi KHÔNG dùng thuốc</Text>
            <View style={styles.chipWrap}>
              {(durNoMedQ.options ?? []).map(opt => {
                const selected =
                  getRadioValue(answers, durNoMedQ.id) === opt.option_value;
                return (
                  <Pressable
                    key={opt.id}
                    testID={`chronic-radio-${durNoMedQ.id}-${opt.option_value}`}
                    disabled={readOnly}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected,
                      checked: selected,
                      disabled: readOnly,
                    }}
                    onPress={() =>
                      onRadioSelect(durNoMedQ.id, opt.id, opt.option_value)
                    }
                    style={({ pressed }) => [
                      styles.durationChip,
                      selected
                        ? styles.wrapChipSelected
                        : styles.wrapChipDefault,
                      pressed && !readOnly ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.durationChipText,
                        selected
                          ? styles.wrapChipTextSelected
                          : styles.wrapChipTextDefault,
                      ]}
                    >
                      {opt.option_label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <QuestionError
              questionId={durNoMedQ.id}
              message={errors[durNoMedQ.id]}
            />
          </View>
        ) : null}

        {durWithMedQ ? (
          <View style={styles.borderedCardCompact}>
            <Text style={styles.borderedCardTitle}>Khi CÓ dùng thuốc</Text>
            <View style={styles.chipWrap}>
              {(durWithMedQ.options ?? []).map(opt => {
                const selected =
                  getRadioValue(answers, durWithMedQ.id) === opt.option_value;
                return (
                  <Pressable
                    key={opt.id}
                    testID={`chronic-radio-${durWithMedQ.id}-${opt.option_value}`}
                    disabled={readOnly}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected,
                      checked: selected,
                      disabled: readOnly,
                    }}
                    onPress={() =>
                      onRadioSelect(durWithMedQ.id, opt.id, opt.option_value)
                    }
                    style={({ pressed }) => [
                      styles.durationChip,
                      selected
                        ? styles.wrapChipSelected
                        : styles.wrapChipDefault,
                      pressed && !readOnly ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.durationChipText,
                        selected
                          ? styles.wrapChipTextSelected
                          : styles.wrapChipTextDefault,
                      ]}
                    >
                      {opt.option_label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <QuestionError
              questionId={durWithMedQ.id}
              message={errors[durWithMedQ.id]}
            />
          </View>
        ) : null}

        <View style={styles.blockCompact}>
          <Text style={styles.questionTitle}>
            Nếu có cả hai: cái nào xuất hiện trước?
          </Text>
          <View style={styles.freqSingleRow}>
            {B4_ORDER_ROW_OPTIONS.map(opt => {
              const selected = currentOrder === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  testID={`chronic-b4-order-${opt.value}`}
                  disabled={readOnly}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  onPress={() =>
                    onRadioSelect(
                      CHRONIC_B_QUESTION_IDS.b2ManifestationOrder,
                      null,
                      opt.value,
                    )
                  }
                  style={({ pressed }) => [
                    styles.freqSingleBtn,
                    selected ? styles.wrapChipSelected : styles.wrapChipDefault,
                    pressed && !readOnly ? styles.pressed : null,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.durationChipText,
                      selected
                        ? styles.wrapChipTextSelected
                        : styles.wrapChipTextDefault,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.freqSingleRow}>
            {B4_TIMESPAN_OPTIONS.map(opt => {
              const selected = b4TimeSpan === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  testID={`chronic-b4-timespan-${opt.value}`}
                  disabled={readOnly}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  onPress={() => setB4TimeSpan(opt.value)}
                  style={({ pressed }) => [
                    styles.freqSingleBtn,
                    selected ? styles.wrapChipSelected : styles.wrapChipDefault,
                    pressed && !readOnly ? styles.pressed : null,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.durationChipText,
                      selected
                        ? styles.wrapChipTextSelected
                        : styles.wrapChipTextDefault,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {photoQ ? (
          <View style={styles.blockCompact}>
            <QuestionItem
              question={photoQ}
              answer={answers[photoQ.id]}
              readOnly={readOnly}
              isOffline={isOffline}
              medicalRecordId={medicalRecordId}
              errorMessage={errors[photoQ.id]}
              isSlideMode
              onTextChange={onTextChange}
              onRadioSelect={onRadioSelect}
              onCheckboxToggle={onCheckboxToggle}
              onAttachmentsChange={onAttachmentsChange}
            />
          </View>
        ) : null}

        {bridgeQ ? (
          <View style={styles.blockCompact}>
            <Text style={styles.questionTitle}>{bridgeQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={bridgeQ.id}
              options={bridgeQ.options ?? []}
              selectedValue={getRadioValue(answers, bridgeQ.id)}
              readOnly={readOnly}
              compact
              onSelect={(optId, optVal) =>
                onRadioSelect(bridgeQ.id, optId, optVal)
              }
            />
            <QuestionError
              questionId={bridgeQ.id}
              message={errors[bridgeQ.id]}
            />
          </View>
        ) : null}
      </View>
    );
  };

  const renderB5 = () => {
    const hadPriorQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b5HadSimilarEpisode,
    );
    const ageQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b5AgeAtFirstOnset);
    const countQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b5PreviousEpisodesCount,
    );
    const patternQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b5CoursePattern);
    const erQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b5EverEmergencyOrHospital,
    );
    const erCountQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b5EmergencyHospitalCount,
    );
    const notesQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b5PreviousEpisodesNotes,
    );

    return (
      <View testID="chronic-section-b5" style={styles.sectionStack}>
        {hadPriorQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{hadPriorQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={hadPriorQ.id}
              options={hadPriorQ.options ?? []}
              selectedValue={getRadioValue(answers, hadPriorQ.id)}
              readOnly={readOnly}
              onSelect={(optId, optVal) =>
                onRadioSelect(hadPriorQ.id, optId, optVal)
              }
            />
            <QuestionError
              questionId={hadPriorQ.id}
              message={errors[hadPriorQ.id]}
            />
          </View>
        ) : null}

        {ageQ || countQ ? (
          <View style={styles.twoColRow}>
            {ageQ ? (
              <View style={styles.halfCol}>
                <Text style={styles.fieldEyebrow}>TUỔI KHỞI PHÁT</Text>
                <TextInput
                  testID={`chronic-input-${ageQ.id}`}
                  accessibilityLabel="Tuổi khởi phát"
                  editable={!readOnly}
                  keyboardType="number-pad"
                  value={getTextValue(answers, ageQ.id)}
                  placeholder="28"
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  onChangeText={val => onTextChange(ageQ.id, val)}
                  style={[
                    styles.numericBox,
                    readOnly ? styles.inputDisabled : null,
                  ]}
                />
                <QuestionError questionId={ageQ.id} message={errors[ageQ.id]} />
              </View>
            ) : null}
            {countQ ? (
              <View style={styles.halfCol}>
                <Text style={styles.fieldEyebrow}>SỐ ĐỢT TRƯỚC</Text>
                <TextInput
                  testID={`chronic-input-${countQ.id}`}
                  accessibilityLabel="Số đợt trước"
                  editable={!readOnly}
                  keyboardType="number-pad"
                  value={getTextValue(answers, countQ.id)}
                  placeholder="3"
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  onChangeText={val => onTextChange(countQ.id, val)}
                  style={[
                    styles.numericBox,
                    readOnly ? styles.inputDisabled : null,
                  ]}
                />
                <QuestionError
                  questionId={countQ.id}
                  message={errors[countQ.id]}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {patternQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{patternQ.question_text}</Text>
            <View style={styles.optionStack}>
              {(patternQ.options ?? []).map(opt => (
                <SlideOptionCard
                  key={opt.id}
                  testID={`chronic-option-${patternQ.id}-${opt.option_value}`}
                  label={opt.option_label}
                  selected={
                    getRadioValue(answers, patternQ.id) === opt.option_value
                  }
                  mode="single"
                  tone="ink"
                  hideIndicator
                  disabled={readOnly}
                  onPress={() =>
                    onRadioSelect(patternQ.id, opt.id, opt.option_value)
                  }
                />
              ))}
            </View>
            <QuestionError
              questionId={patternQ.id}
              message={errors[patternQ.id]}
            />
          </View>
        ) : null}

        {erQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{erQ.question_text}</Text>
            <View style={styles.twoColRow}>
              <View style={erCountQ ? styles.erRadioCol : styles.fullCol}>
                <SegmentedRadioRow
                  questionId={erQ.id}
                  options={erQ.options ?? []}
                  selectedValue={getRadioValue(answers, erQ.id)}
                  readOnly={readOnly}
                  onSelect={(optId, optVal) =>
                    onRadioSelect(erQ.id, optId, optVal)
                  }
                />
              </View>
              {erCountQ ? (
                <View style={styles.erCountCol}>
                  <TextInput
                    testID={`chronic-input-${erCountQ.id}`}
                    accessibilityLabel="Số lần cấp cứu hoặc nhập viện"
                    editable={!readOnly}
                    keyboardType="number-pad"
                    value={getTextValue(answers, erCountQ.id)}
                    placeholder="Số lần"
                    placeholderTextColor={SLIDE_COLORS.textDisabled}
                    onChangeText={val => onTextChange(erCountQ.id, val)}
                    style={[
                      styles.numericBoxCompact,
                      readOnly ? styles.inputDisabled : null,
                    ]}
                  />
                </View>
              ) : null}
            </View>
            <QuestionError questionId={erQ.id} message={errors[erQ.id]} />
            {erCountQ ? (
              <QuestionError
                questionId={erCountQ.id}
                message={errors[erCountQ.id]}
              />
            ) : null}
          </View>
        ) : null}

        {notesQ ? (
          <View style={styles.block}>
            <TextInput
              testID={`chronic-input-${notesQ.id}`}
              accessibilityLabel={notesQ.question_text}
              editable={!readOnly}
              multiline
              textAlignVertical="top"
              value={getTextValue(answers, notesQ.id)}
              placeholder="Mô tả thêm diễn biến các đợt trước (không bắt buộc)..."
              placeholderTextColor={SLIDE_COLORS.textDisabled}
              onChangeText={val => onTextChange(notesQ.id, val)}
              style={[
                styles.sandMultilineInput,
                readOnly ? styles.inputDisabled : null,
              ]}
            />
            <QuestionError questionId={notesQ.id} message={errors[notesQ.id]} />
          </View>
        ) : null}
      </View>
    );
  };

  const renderB6 = () => {
    const hasPriorQ =
      questionsById.get(CHRONIC_B_QUESTION_IDS.b6HasPriorTreatment) ??
      questionsById.get('MAN_B6_DA_DIEU_TRI') ??
      questions.find(q => q.question_type === 'radio');
    const medListQ =
      questionsById.get(CHRONIC_B_QUESTION_IDS.b6MedicationList) ??
      questionsById.get('MAN_B6_CHI_TIET') ??
      questions.find(
        q =>
          q.question_type === 'medication_list' || q.question_type === 'text',
      );
    const photoQ =
      questionsById.get('MAN_B6_ANH_THUOC') ??
      questions.find(q => q.question_type === 'image_upload');

    if (!hasPriorQ && !medListQ) {
      return <>{fallbackRender()}</>;
    }

    return (
      <View testID="chronic-section-b6" style={styles.sectionStack}>
        {hasPriorQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>
              Bạn đã tự điều trị hoặc được điều trị chưa?
            </Text>
            <SegmentedRadioRow
              questionId={hasPriorQ.id}
              options={normalizeTriStateOptions(hasPriorQ.options)}
              selectedValue={getRadioValue(answers, hasPriorQ.id)}
              readOnly={readOnly}
              onSelect={(optId, optVal) =>
                onRadioSelect(hasPriorQ.id, optId, optVal)
              }
            />
            <QuestionError
              questionId={hasPriorQ.id}
              message={errors[hasPriorQ.id]}
            />
          </View>
        ) : null}

        {medListQ ? (
          <MedicationListField
            questionId={medListQ.id}
            photoQuestionId={photoQ?.id}
            value={getTextValue(answers, medListQ.id)}
            readOnly={readOnly}
            isOffline={isOffline}
            medicalRecordId={medicalRecordId}
            maxImages={photoQ?.max_images ?? medListQ.max_images}
            errorMessage={errors[medListQ.id]}
            onChange={val => onTextChange(medListQ.id, val)}
            onAttachmentsChange={next =>
              onAttachmentsChange(photoQ?.id ?? medListQ.id, next)
            }
          />
        ) : null}
      </View>
    );
  };

  const renderB7 = () => {
    const matchedPairs = B7_PAIRS.filter(
      pair => questionsById.has(pair.mainId) || questionsById.has(pair.liveId),
    );
    if (matchedPairs.length === 0) {
      return <>{fallbackRender()}</>;
    }

    return (
      <View testID="chronic-section-b7" style={styles.sectionStackCompact}>
        <Text style={styles.b7Subtitle}>
          Chọn Có / Không / Không rõ cho từng mục.
        </Text>

        <View style={styles.b7List}>
          {matchedPairs.map(pair => {
            const mainQ =
              questionsById.get(pair.mainId) ?? questionsById.get(pair.liveId);
            if (!mainQ) {
              return null;
            }
            const detailQ = questionsById.get(pair.detailId);
            const selectedVal = getRadioValue(answers, mainQ.id);
            const normalizedVal = normalizeB7TriState(selectedVal);
            const detailText = detailQ ? getTextValue(answers, detailQ.id) : '';
            const isPrefilledHighlight = Boolean(
              pair.prefillable &&
                (prefilledSet.has(pair.mainId) || prefilledSet.has(mainQ.id)) &&
                normalizedVal !== 'unknown' &&
                (normalizedVal === 'yes' || detailText.trim().length > 0),
            );
            const isYes = normalizedVal === 'yes';
            const hasRowError = Boolean(
              errors[mainQ.id] || (detailQ && errors[detailQ.id]),
            );
            const isRowExpanded = expandedB7RowId === mainQ.id || hasRowError;
            const b7Options: TemplateOption[] =
              mainQ.options && mainQ.options.length > 0
                ? mainQ.options.map(opt => {
                    const normOpt = normalizeB7TriState(opt.option_value);
                    return normOpt
                      ? { ...opt, option_label: getB7PillLabel(normOpt) }
                      : opt;
                  })
                : B7_CYCLE_ORDER.map((val, idx) => ({
                    id: `${mainQ.id}-opt-${val}`,
                    option_value: val,
                    option_label: getB7PillLabel(val),
                    trigger_image_upload: false,
                    order: idx + 1,
                  }));

            const prefillNote =
              pair.mainId === CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy ||
              (pair.mainId === CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory &&
                detailText.trim().length > 0)
                ? formatB7PrefillDetail(detailText)
                : 'Đã lấy từ Bước 3 — chỉ cần xác nhận';

            const handleCycle = () => {
              if (readOnly) {
                return;
              }
              const nextCanonical = getNextB7Value(selectedVal);
              const matchedOpt = resolveB7OptionForCanonical(
                mainQ.options,
                nextCanonical,
              );
              const nextVal = matchedOpt?.option_value ?? nextCanonical;
              onRadioSelect(mainQ.id, matchedOpt?.id ?? null, nextVal);
              if (nextCanonical !== 'yes' && expandedB7RowId === mainQ.id) {
                setExpandedB7RowId(null);
              }
            };

            const handleToggleRow = () => {
              if (readOnly && (!detailQ || !isYes)) {
                return;
              }
              setExpandedB7RowId(prev => (prev === mainQ.id ? null : mainQ.id));
            };

            const handleSelectOption = (
              optId: string | null,
              optVal: string,
            ) => {
              onRadioSelect(mainQ.id, optId, optVal);
              if (normalizeB7TriState(optVal) === 'yes' && detailQ) {
                setExpandedB7RowId(mainQ.id);
              } else {
                setExpandedB7RowId(null);
              }
            };

            return (
              <View
                key={mainQ.id}
                testID={`chronic-b7-row-${mainQ.id}`}
                style={[
                  styles.b7RowCard,
                  isPrefilledHighlight ? styles.b7RowPrefilled : null,
                ]}
              >
                <View style={styles.b7RowInline}>
                  <Pressable
                    testID={`chronic-b7-toggle-${mainQ.id}`}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isRowExpanded }}
                    disabled={readOnly && (!detailQ || !isYes)}
                    onPress={handleToggleRow}
                    style={styles.b7RowLeft}
                  >
                    <Text style={styles.b7RowLabel}>{pair.shortLabel}</Text>
                    {isPrefilledHighlight ? (
                      <Text
                        testID={`chronic-b7-prefill-note-${mainQ.id}`}
                        style={styles.b7PrefillNote}
                      >
                        {prefillNote}
                      </Text>
                    ) : null}
                  </Pressable>

                  <Pressable
                    testID={`chronic-b7-cycle-${mainQ.id}`}
                    disabled={readOnly}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${pair.shortLabel}: ${getB7PillLabel(
                      selectedVal,
                    )}. Chạm để đổi`}
                    onPress={handleCycle}
                    style={({ pressed }) => [
                      styles.b7CyclePill,
                      isPrefilledHighlight && isYes
                        ? styles.b7CyclePillTeal
                        : isYes
                        ? styles.b7CyclePillInk
                        : styles.b7CyclePillNeutral,
                      pressed && !readOnly ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.b7CyclePillText,
                        isPrefilledHighlight && isYes
                          ? styles.b7CyclePillTextTeal
                          : isYes
                          ? styles.b7CyclePillTextInk
                          : styles.b7CyclePillTextNeutral,
                      ]}
                    >
                      {getB7PillLabel(selectedVal)}
                    </Text>
                  </Pressable>
                </View>

                {isRowExpanded && !readOnly ? (
                  <View
                    testID={`chronic-b7-options-${mainQ.id}`}
                    style={styles.b7OptionsWrap}
                  >
                    <SegmentedRadioRow
                      questionId={mainQ.id}
                      options={b7Options}
                      selectedValue={selectedVal}
                      readOnly={readOnly}
                      compact
                      onSelect={handleSelectOption}
                    />
                  </View>
                ) : null}

                <QuestionError
                  questionId={mainQ.id}
                  message={errors[mainQ.id]}
                />

                {detailQ && isYes && isRowExpanded ? (
                  <View style={styles.b7DetailWrap}>
                    <TextInput
                      testID={`question-input-${detailQ.id}`}
                      accessibilityLabel={detailQ.question_text}
                      editable={!readOnly}
                      value={detailText}
                      placeholder={detailQ.placeholder || 'Ghi rõ chi tiết...'}
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      onChangeText={val => onTextChange(detailQ.id, val)}
                      style={[
                        styles.b7DetailInput,
                        readOnly ? styles.inputDisabled : null,
                      ]}
                    />
                    <QuestionError
                      questionId={detailQ.id}
                      message={errors[detailQ.id]}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderB8 = () => {
    const famQ =
      questionsById.get(CHRONIC_B_QUESTION_IDS.b8FamilyHistory) ??
      questionsById.get('MAN_B8_CO') ??
      questions.find(q => q.question_type === 'radio');
    const detailQ =
      questionsById.get(CHRONIC_B_QUESTION_IDS.b8FamilyHistoryDetail) ??
      questionsById.get('MAN_B8_GHI_RO') ??
      questions.find(q => q.question_type === 'text');

    if (!famQ && !detailQ) {
      return <>{fallbackRender()}</>;
    }

    const rawDetail = detailQ ? getTextValue(answers, detailQ.id) : '';
    const parsedEntries = parseFamilyMemberEntries(rawDetail);
    const entries: FamilyMemberEntry[] =
      parsedEntries.length > 0
        ? parsedEntries
        : !readOnly
        ? [{ id: 'fam-1', relation: '', condition: '', note: '' }]
        : [];

    const commitEntries = (next: readonly FamilyMemberEntry[]) => {
      if (!detailQ) {
        return;
      }
      onTextChange(detailQ.id, serializeFamilyMemberEntries(next));
    };

    const handleUpdateFamily = (
      entryId: string,
      field: keyof FamilyMemberEntry,
      fieldValue: string,
    ) => {
      commitEntries(
        entries.map(item =>
          item.id === entryId ? { ...item, [field]: fieldValue } : item,
        ),
      );
    };

    const handleAddFamily = () => {
      const nextId = getNextFamilyId(entries, familyCounterRef);
      commitEntries([
        ...entries,
        { id: nextId, relation: '', condition: '', note: '' },
      ]);
    };

    const handleRemoveFamily = (entryId: string) => {
      commitEntries(entries.filter(item => item.id !== entryId));
    };

    return (
      <View testID="chronic-section-b8" style={styles.sectionStack}>
        {famQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>
              Trong gia đình có ai từng mắc mày đay mạn, bệnh tự miễn, hoặc bệnh
              cơ địa?
            </Text>
            <SegmentedRadioRow
              questionId={famQ.id}
              options={normalizeTriStateOptions(famQ.options)}
              selectedValue={getRadioValue(answers, famQ.id)}
              readOnly={readOnly}
              onSelect={(optId, optVal) =>
                onRadioSelect(famQ.id, optId, optVal)
              }
            />
            <QuestionError questionId={famQ.id} message={errors[famQ.id]} />
          </View>
        ) : null}

        {detailQ ? (
          <View style={styles.block}>
            <Text style={styles.subEyebrow}>GHI RÕ TỪNG NGƯỜI</Text>
            {entries.map((entry, index) => (
              <View
                key={entry.id}
                testID={`chronic-b8-member-${index}`}
                style={styles.borderedCard}
              >
                <View style={styles.memberHeader}>
                  <Text style={styles.memberTitle}>{`Người ${index + 1}`}</Text>
                  {!readOnly && entries.length > 1 ? (
                    <Pressable
                      testID={`chronic-b8-remove-${index}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Xoá Người ${index + 1}`}
                      onPress={() => handleRemoveFamily(entry.id)}
                      style={({ pressed }) => [
                        styles.removeButton,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <Text style={styles.removeButtonText}>Xoá</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.twoColRow}>
                  <TextInput
                    testID={`chronic-b8-relation-${index}`}
                    accessibilityLabel={`Quan hệ Người ${index + 1}`}
                    editable={!readOnly}
                    value={entry.relation}
                    placeholder="Quan hệ (Mẹ...)"
                    placeholderTextColor={SLIDE_COLORS.textDisabled}
                    onChangeText={val =>
                      handleUpdateFamily(entry.id, 'relation', val)
                    }
                    style={[
                      styles.sandInput,
                      styles.halfCol,
                      readOnly ? styles.inputDisabled : null,
                    ]}
                  />
                  <TextInput
                    testID={`chronic-b8-condition-${index}`}
                    accessibilityLabel={`Bệnh Người ${index + 1}`}
                    editable={!readOnly}
                    value={entry.condition}
                    placeholder="Bệnh (Hen phế quản...)"
                    placeholderTextColor={SLIDE_COLORS.textDisabled}
                    onChangeText={val =>
                      handleUpdateFamily(entry.id, 'condition', val)
                    }
                    style={[
                      styles.sandInput,
                      styles.halfCol,
                      readOnly ? styles.inputDisabled : null,
                    ]}
                  />
                </View>

                <TextInput
                  testID={`chronic-b8-note-${index}`}
                  accessibilityLabel={`Ghi chú Người ${index + 1}`}
                  editable={!readOnly}
                  value={entry.note}
                  placeholder="Ghi chú diễn biến, điều trị hiện tại..."
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  onChangeText={val =>
                    handleUpdateFamily(entry.id, 'note', val)
                  }
                  style={[
                    styles.sandInput,
                    readOnly ? styles.inputDisabled : null,
                  ]}
                />
              </View>
            ))}

            {!readOnly ? (
              <SlideDashedButton
                testID="chronic-b8-add-member"
                label="+ Thêm người trong gia đình"
                tone="ink"
                onPress={handleAddFamily}
              />
            ) : null}

            <QuestionError
              questionId={detailQ.id}
              message={errors[detailQ.id]}
            />
          </View>
        ) : null}

        <SlideNoteCallout
          variant="sand"
          body="Bản mới gộp 3 câu cũ (mày đay mạn / tự miễn / cơ địa) thành một câu chung, phần chi tiết ghi ở trường phụ."
        />
      </View>
    );
  };

  switch (section.id) {
    case 'cb-sec-b1':
      return renderB1();
    case 'cb-sec-b2':
      return renderB2();
    case 'cb-sec-b3':
      return renderB3();
    case 'cb-sec-b4':
      return renderB4();
    case 'cb-sec-b5':
      return renderB5();
    case 'cb-sec-b6':
      return renderB6();
    case 'cb-sec-b7':
      return renderB7();
    case 'cb-sec-b8':
      return renderB8();
    default: {
      const trimmedTitle = section.title.trim();
      if (/^B\.6(?:\.|\s|$)/i.test(trimmedTitle)) {
        return renderB6();
      }
      if (/^B\.7(?:\.|\s|$)/i.test(trimmedTitle)) {
        return renderB7();
      }
      if (/^B\.8(?:\.|\s|$)/i.test(trimmedTitle)) {
        return renderB8();
      }
      if (
        /^S(?:\.|\s|$)/i.test(trimmedTitle) &&
        (/sàng lọc|từ app/i.test(trimmedTitle) ||
          (questions.length > 0 &&
            questions.every(q => /^(?:MAN|CAP)_S\d+/i.test(q.id))))
      ) {
        const answeredLines = questions
          .map(q => {
            const ans = answers[q.id];
            const rawVal = ans?.answer_value ?? ans?.answer_text ?? '';
            if (!rawVal || rawVal.trim().length === 0) {
              return null;
            }
            const opt = q.options?.find(o => o.option_value === rawVal);
            const display = opt?.option_label ?? rawVal;
            return { id: q.id, label: q.question_text, value: display };
          })
          .filter(
            (item): item is { id: string; label: string; value: string } =>
              item !== null,
          );
        return (
          <View testID="chronic-section-s-readonly" style={styles.sectionStack}>
            <SlideNoteCallout
              variant="sand"
              title="Tổng hợp sàng lọc ban đầu (Chỉ đọc)"
              body={
                answeredLines.length > 0
                  ? answeredLines
                      .map(line => `• ${line.label}: ${line.value}`)
                      .join('\n')
                  : 'Dữ liệu sàng lọc được tự động đồng bộ từ các bước trước.'
              }
            />
          </View>
        );
      }
      return <>{fallbackRender()}</>;
    }
  }
}

const styles = StyleSheet.create({
  sectionStack: {
    gap: 14,
    paddingBottom: 8,
  },
  sectionStackCompact: {
    gap: 10,
    paddingBottom: 6,
  },
  slideHeading: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 21,
    lineHeight: 28,
  },
  block: {
    gap: 10,
  },
  blockCompact: {
    gap: 8,
  },
  optionStack: {
    gap: 7,
  },
  questionTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 17,
    lineHeight: 24,
  },
  questionTitleFlex: {
    flex: 1,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 17,
    lineHeight: 24,
  },
  subEyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  fieldEyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  sandMultilineInput: {
    minHeight: 96,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.sand,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  sandInput: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.sand,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  numericBox: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 18,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  numericBoxCompact: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 15,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  inputDisabled: {
    opacity: 0.72,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  halfCol: {
    flex: 1,
  },
  fullCol: {
    flex: 1,
  },
  erRadioCol: {
    flex: 2,
  },
  erCountCol: {
    flex: 1,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentChip: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentChipCompact: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentChipDefault: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  segmentChipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  segmentChipDisabled: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
  },
  segmentChipText: {
    fontSize: 14,
    lineHeight: 19,
  },
  segmentChipTextCompact: {
    fontSize: 13,
    lineHeight: 18,
  },
  segmentChipTextCenter: {
    textAlign: 'center',
  },
  segmentChipTextDefault: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  segmentChipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  freqRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  freqButton: {
    width: '48%',
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  wrapChip: {
    minHeight: 38,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  wrapChipDefault: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  wrapChipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  wrapChipWhite: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  wrapChipSelectedWhite: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.surface,
  },
  wrapChipText: {
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.15,
  },
  wrapChipTextDefault: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
  },
  wrapChipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
  },
  dangerChipDefault: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.danger,
    backgroundColor: SLIDE_COLORS.dangerSoft,
  },
  dangerChipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.danger,
    backgroundColor: SLIDE_COLORS.dangerSoft,
  },
  dangerChipText: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  sandBox: {
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.sand,
    padding: 14,
    gap: 10,
  },
  sandBoxTitle: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  photoReuseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: SLIDE_COLORS.inkBorder,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    padding: 12,
  },
  photoReuseThumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  photoReuseTextCol: {
    flex: 1,
    gap: 2,
  },
  photoReuseTitle: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  photoReuseMeta: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  borderedCard: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 14,
    gap: 10,
  },
  borderedCardTitle: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  numericBoxTall: {
    minHeight: 52,
    fontSize: 20,
  },
  freqSingleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  freqSingleBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  durationChip: {
    minHeight: 36,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  durationChipText: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  borderedCardCompact: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 12,
    gap: 8,
  },
  photoReusePlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#DDDAD2',
  },
  newPhotoOutlineBtn: {
    minHeight: 48,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  newPhotoOutlineText: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  b7RowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  b7RowLeft: {
    flex: 1,
    gap: 2,
  },
  b7CyclePill: {
    minWidth: 66,
    minHeight: 34,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  b7CyclePillTeal: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.teal,
  },
  b7CyclePillInk: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
  },
  b7CyclePillNeutral: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
  },
  b7CyclePillText: {
    fontSize: 12,
    lineHeight: 16,
  },
  b7CyclePillTextTeal: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  b7CyclePillTextInk: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  b7CyclePillTextNeutral: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  b7Subtitle: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  b7List: {
    gap: 7,
  },
  b7RowCard: {
    minHeight: 50,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 6,
    justifyContent: 'center',
  },
  b7RowPrefilled: {
    backgroundColor: PREFILL_ROW_BG,
    borderColor: PREFILL_ROW_BORDER,
  },
  b7RowTop: {
    gap: 2,
  },
  b7RowLabel: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  b7PrefillNote: {
    color: PREFILL_SUBTEXT_COLOR,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  b7DetailWrap: {
    gap: 4,
  },
  b7OptionsWrap: {
    paddingTop: 2,
  },
  b7DetailInput: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  memberHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  memberTitle: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  removeButton: {
    minHeight: 40,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeButtonText: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  errorText: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.84,
  },
});
