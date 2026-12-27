import React, { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  TemplateOption,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideDashedButton,
  SlideNoteCallout,
  SlideOptionCard,
  SlidePillBadge,
  SlideStepper,
} from '../../patient-screening/ui';
import { parseCheckboxValues } from '../engine/answerReducer';
import { CHRONIC_B_QUESTION_IDS } from '../templates/chronicBTemplateFallback';
import { MatrixCardField } from './MatrixCardField';
import { MedicationListField } from './MedicationListField';

export interface ChronicSlideSectionRendererProps {
  section: TemplateSection;
  questions: TemplateQuestion[];
  answers: Record<string, DynamicFormAnswerValue>;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  /** Question IDs actually prefilled from Step 3 (CR-6 guard for B.7 highlight). */
  prefilledQuestionIds?: readonly string[];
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
  contact_substance: 'Vật cụ thể',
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
const PREFILL_ROW_BORDER = '#B7D9DC';
const PREFILL_SUBTEXT_COLOR = '#17666E';

const DRUG_CIRCUMSTANCE_VALUES = new Set<string>([
  'nsaids',
  'ace_inhibitors',
  'opioids',
  'other_drugs',
]);

const HIT_SLOP_PILL = { top: 4, bottom: 4, left: 2, right: 2 } as const;

const B7_PAIRS: ReadonlyArray<{
  mainId: string;
  detailId: string;
  shortLabel: string;
  prefillable?: boolean;
}> = [
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7AtopicDiseases,
    detailId: CHRONIC_B_QUESTION_IDS.b7AtopicDiseasesDetail,
    shortLabel: 'Bệnh lý cơ địa — viêm da cơ địa, hen, viêm mũi dị ứng',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7ThyroidDisease,
    detailId: CHRONIC_B_QUESTION_IDS.b7ThyroidDiseaseDetail,
    shortLabel: 'Bệnh lý tuyến giáp',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7AutoimmuneDisease,
    detailId: CHRONIC_B_QUESTION_IDS.b7AutoimmuneDiseaseDetail,
    shortLabel: 'Bệnh tự miễn',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
    detailId: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail,
    shortLabel: 'Tiền sử dị ứng thuốc / thức ăn',
    prefillable: true,
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
    detailId: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistoryDetail,
    shortLabel: 'Đã từng bị phản vệ',
    prefillable: true,
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7ChronicInfection,
    detailId: CHRONIC_B_QUESTION_IDS.b7ChronicInfectionDetail,
    shortLabel: 'Viêm nhiễm mạn tính — viêm xoang, H.pylori...',
  },
  {
    mainId: CHRONIC_B_QUESTION_IDS.b7OtherDiseases,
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
  const allMatch = options.every(opt => opt.option_value in rank);
  if (!allMatch) {
    return options;
  }
  return [...options].sort(
    (a, b) => (rank[a.option_value] ?? 9) - (rank[b.option_value] ?? 9),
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
  errors,
  onTextChange,
  onRadioSelect,
  onCheckboxToggle,
  onAttachmentsChange,
  onRedAlertTrigger,
  fallbackRender,
}: ChronicSlideSectionRendererProps): React.JSX.Element {
  const familyCounterRef = useRef(2);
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

  const renderPhotoBlock = (q: TemplateQuestion, reuseLabel: string) => {
    const attachments = getAttachments(answers, q.id);
    const reusedPhoto = attachments[0] ?? null;
    const formattedDate = formatAttachmentDate(reusedPhoto?.created_at);

    return (
      <View key={q.id} style={styles.block}>
        <Text style={styles.questionTitle}>{q.question_text}</Text>
        {reusedPhoto ? (
          <View
            testID={`chronic-photo-reuse-${q.id}`}
            style={styles.photoReuseCard}
          >
            <Image
              source={{ uri: reusedPhoto.file_url }}
              style={styles.photoReuseThumb}
            />
            <View style={styles.photoReuseTextCol}>
              <Text style={styles.photoReuseTitle}>{reuseLabel}</Text>
              <Text style={styles.photoReuseMeta}>
                {formattedDate
                  ? `Chụp ${formattedDate} · vẫn còn hiệu lực`
                  : reusedPhoto.file_description ||
                    'Ảnh đã tải sẵn · vẫn còn hiệu lực'}
              </Text>
            </View>
          </View>
        ) : null}

        <MediaPickerStrip
          testID={`media-picker-${q.id}`}
          label="Chụp ảnh mới"
          maxFiles={q.max_images ?? undefined}
          disabled={readOnly}
          isOffline={isOffline}
          tone="ink"
          deferUploadWhenNoRecordId={
            !medicalRecordId?.trim() && !isMockEnabled('media')
          }
          uploadParams={{
            medical_record_id: medicalRecordId?.trim() || undefined,
            question_id: q.id,
            category: 'lesion',
          }}
          onAttachmentsChange={next => onAttachmentsChange(q.id, next)}
        />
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
        <View style={styles.badgeHeaderRow}>
          <SlidePillBadge label="BA MẠN A2" variant="chronic" />
        </View>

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
        {activeQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{activeQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={activeQ.id}
              options={activeQ.options ?? []}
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
            <Text style={styles.questionTitle}>{locQ.question_text}</Text>
            <View style={styles.optionStack}>
              {(locQ.options ?? []).map(opt => {
                const checked = getCheckboxValues(answers, locQ.id).includes(
                  opt.option_value,
                );
                return (
                  <SlideOptionCard
                    key={opt.id}
                    testID={`chronic-option-${locQ.id}-${opt.option_value}`}
                    label={opt.option_label}
                    selected={checked}
                    mode="multiple"
                    tone="ink"
                    disabled={readOnly}
                    onPress={() => onCheckboxToggle(locQ.id, opt.option_value)}
                  />
                );
              })}
            </View>
            <QuestionError questionId={locQ.id} message={errors[locQ.id]} />
          </View>
        ) : null}

        {circQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{circQ.question_text}</Text>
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
                return (
                  <Pressable
                    key={opt.id}
                    testID={`chronic-chip-${circQ.id}-${opt.option_value}`}
                    disabled={readOnly}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: readOnly }}
                    onPress={() => onCheckboxToggle(circQ.id, opt.option_value)}
                    style={({ pressed }) => [
                      styles.wrapChip,
                      checked
                        ? styles.wrapChipSelected
                        : styles.wrapChipDefault,
                      pressed && !readOnly ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.wrapChipText,
                        checked
                          ? styles.wrapChipTextSelected
                          : styles.wrapChipTextDefault,
                      ]}
                    >
                      {B3_TRIGGER_SHORT_LABELS[opt.option_value] ??
                        opt.option_label}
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
            <Text style={styles.sandBoxTitle}>{freqQ.question_text}</Text>
            <View style={styles.freqRow}>
              {(freqQ.options ?? []).map(opt => {
                const selected =
                  getRadioValue(answers, freqQ.id) === opt.option_value;
                return (
                  <Pressable
                    key={opt.id}
                    testID={`chronic-radio-${freqQ.id}-${opt.option_value}`}
                    disabled={readOnly}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected,
                      checked: selected,
                      disabled: readOnly,
                    }}
                    onPress={() =>
                      onRadioSelect(freqQ.id, opt.id, opt.option_value)
                    }
                    style={({ pressed }) => [
                      styles.freqButton,
                      selected
                        ? styles.wrapChipSelectedWhite
                        : styles.wrapChipWhite,
                      pressed && !readOnly ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.wrapChipText,
                        styles.segmentChipTextCenter,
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
            <QuestionError questionId={freqQ.id} message={errors[freqQ.id]} />
          </View>
        ) : null}

        {matrixQ ? (
          <View style={styles.block}>
            <View style={styles.titleBadgeRow}>
              <Text style={styles.questionTitleFlex}>
                {matrixQ.question_text}
              </Text>
              <SlidePillBadge label="MA TRẬN" variant="chronic" />
            </View>
            <MatrixCardField
              questionId={matrixQ.id}
              value={getTextValue(answers, matrixQ.id)}
              readOnly={readOnly}
              errorMessage={errors[matrixQ.id]}
              onChange={val => onTextChange(matrixQ.id, val)}
            />
          </View>
        ) : null}

        {aggQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{aggQ.question_text}</Text>
            <View style={styles.chipWrap}>
              {(aggQ.options ?? []).map(opt => {
                const checked = getCheckboxValues(answers, aggQ.id).includes(
                  opt.option_value,
                );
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
                      style={[
                        styles.wrapChipText,
                        checked
                          ? styles.wrapChipTextSelected
                          : styles.wrapChipTextDefault,
                      ]}
                    >
                      {B3_TRIGGER_SHORT_LABELS[opt.option_value] ??
                        opt.option_label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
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
    const photoQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b4AngioedemaPhoto);
    const durNoMedQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4DurationWithoutMed,
    );
    const durWithMedQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4DurationWithMed,
    );
    const bridgeQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b4Recent7DaysAas7Bridge,
    );

    const circOptions = circQ?.options ?? [];
    const generalCircOpts = circOptions.filter(
      opt => !DRUG_CIRCUMSTANCE_VALUES.has(opt.option_value),
    );
    const drugCircOpts = circOptions.filter(opt =>
      DRUG_CIRCUMSTANCE_VALUES.has(opt.option_value),
    );
    const selectedCirc = circQ ? getCheckboxValues(answers, circQ.id) : [];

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

    return (
      <View testID="chronic-section-b4" style={styles.sectionStack}>
        {circQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{circQ.question_text}</Text>
            <View style={styles.optionStack}>
              {generalCircOpts.map(opt => (
                <SlideOptionCard
                  key={opt.id}
                  testID={`chronic-option-${circQ.id}-${opt.option_value}`}
                  label={opt.option_label}
                  selected={selectedCirc.includes(opt.option_value)}
                  mode="multiple"
                  tone="ink"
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
                      label={opt.option_label}
                      selected={selectedCirc.includes(opt.option_value)}
                      mode="multiple"
                      tone="ink"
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

        {locQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{locQ.question_text}</Text>
            <View style={styles.chipWrap}>
              {(locQ.options ?? []).map(opt => {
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
                      {opt.option_label}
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

        {airwayQ ? (
          <View style={styles.block}>
            <Text style={styles.subEyebrow}>TRIỆU CHỨNG ĐƯỜNG THỞ ĐI KÈM</Text>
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
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{latQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={latQ.id}
              options={latQ.options ?? []}
              selectedValue={getRadioValue(answers, latQ.id)}
              readOnly={readOnly}
              onSelect={(optId, optVal) =>
                onRadioSelect(latQ.id, optId, optVal)
              }
            />
            <QuestionError questionId={latQ.id} message={errors[latQ.id]} />
          </View>
        ) : null}

        {totalCountQ || hospCountQ ? (
          <View style={styles.block}>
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
                      styles.numericBox,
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
                      styles.numericBox,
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

        {photoQ
          ? renderPhotoBlock(photoQ, 'Dùng lại ảnh đã tải ở Bước 3')
          : null}

        {durNoMedQ || durWithMedQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>
              Mỗi lần sưng kéo dài bao lâu?
            </Text>
            {durNoMedQ ? (
              <View style={styles.borderedCard}>
                <Text style={styles.borderedCardTitle}>
                  Khi KHÔNG dùng thuốc
                </Text>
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
                          styles.wrapChip,
                          selected
                            ? styles.wrapChipSelected
                            : styles.wrapChipDefault,
                          pressed && !readOnly ? styles.pressed : null,
                        ]}
                      >
                        <Text
                          style={[
                            styles.wrapChipText,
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
              <View style={styles.borderedCard}>
                <Text style={styles.borderedCardTitle}>Khi CÓ dùng thuốc</Text>
                <View style={styles.chipWrap}>
                  {(durWithMedQ.options ?? []).map(opt => {
                    const selected =
                      getRadioValue(answers, durWithMedQ.id) ===
                      opt.option_value;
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
                          onRadioSelect(
                            durWithMedQ.id,
                            opt.id,
                            opt.option_value,
                          )
                        }
                        style={({ pressed }) => [
                          styles.wrapChip,
                          selected
                            ? styles.wrapChipSelected
                            : styles.wrapChipDefault,
                          pressed && !readOnly ? styles.pressed : null,
                        ]}
                      >
                        <Text
                          style={[
                            styles.wrapChipText,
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
          </View>
        ) : null}

        {bridgeQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{bridgeQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={bridgeQ.id}
              options={bridgeQ.options ?? []}
              selectedValue={getRadioValue(answers, bridgeQ.id)}
              readOnly={readOnly}
              onSelect={(optId, optVal) =>
                onRadioSelect(bridgeQ.id, optId, optVal)
              }
            />
            {bridgeQ.help_text ? (
              <SlideNoteCallout variant="sand" body={bridgeQ.help_text} />
            ) : null}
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
    const hasPriorQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b6HasPriorTreatment,
    );
    const medListQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b6MedicationList);

    return (
      <View testID="chronic-section-b6" style={styles.sectionStack}>
        {hasPriorQ ? (
          <View style={styles.block}>
            <Text style={styles.questionTitle}>{hasPriorQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={hasPriorQ.id}
              options={hasPriorQ.options ?? []}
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
            value={getTextValue(answers, medListQ.id)}
            readOnly={readOnly}
            isOffline={isOffline}
            medicalRecordId={medicalRecordId}
            maxImages={medListQ.max_images}
            errorMessage={errors[medListQ.id]}
            onChange={val => onTextChange(medListQ.id, val)}
            onAttachmentsChange={next => onAttachmentsChange(medListQ.id, next)}
          />
        ) : null}
      </View>
    );
  };

  const renderB7 = () => (
    <View testID="chronic-section-b7" style={styles.sectionStack}>
      <Text style={styles.b7Subtitle}>
        Chọn Có / Không / Không rõ cho từng mục.
      </Text>

      <View style={styles.b7List}>
        {B7_PAIRS.map(pair => {
          const mainQ = questionsById.get(pair.mainId);
          if (!mainQ) {
            return null;
          }
          const detailQ = questionsById.get(pair.detailId);
          const selectedVal = getRadioValue(answers, mainQ.id);
          const detailText = detailQ ? getTextValue(answers, detailQ.id) : '';
          const isPrefilledHighlight = Boolean(
            pair.prefillable && prefilledSet.has(pair.mainId) && selectedVal,
          );
          const showDetailInput =
            Boolean(detailQ) &&
            (selectedVal === 'yes' || detailText.trim().length > 0);

          const prefillNote =
            pair.mainId === CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy
              ? detailText.trim()
                ? `Đã lấy từ Bước 3: ${detailText.trim()}`
                : 'Đã lấy từ Bước 3 — chỉ cần xác nhận'
              : 'Đã lấy từ Bước 3 — chỉ cần xác nhận';

          return (
            <View
              key={pair.mainId}
              testID={`chronic-b7-row-${pair.mainId}`}
              style={[
                styles.b7RowCard,
                isPrefilledHighlight ? styles.b7RowPrefilled : null,
              ]}
            >
              <View style={styles.b7RowTop}>
                <Text style={styles.b7RowLabel}>{pair.shortLabel}</Text>
                {isPrefilledHighlight ? (
                  <Text
                    testID={`chronic-b7-prefill-note-${pair.mainId}`}
                    style={styles.b7PrefillNote}
                  >
                    {prefillNote}
                  </Text>
                ) : null}
              </View>

              <SegmentedRadioRow
                questionId={mainQ.id}
                options={mainQ.options ?? []}
                selectedValue={selectedVal}
                readOnly={readOnly}
                compact
                onSelect={(optId, optVal) =>
                  onRadioSelect(mainQ.id, optId, optVal)
                }
              />

              <QuestionError questionId={mainQ.id} message={errors[mainQ.id]} />

              {detailQ && showDetailInput ? (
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

  const renderB8 = () => {
    const famQ = questionsById.get(CHRONIC_B_QUESTION_IDS.b8FamilyHistory);
    const detailQ = questionsById.get(
      CHRONIC_B_QUESTION_IDS.b8FamilyHistoryDetail,
    );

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
            <Text style={styles.questionTitle}>{famQ.question_text}</Text>
            <SegmentedRadioRow
              questionId={famQ.id}
              options={famQ.options ?? []}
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
    default:
      return <>{fallbackRender()}</>;
  }
}

const styles = StyleSheet.create({
  sectionStack: {
    gap: 16,
    paddingBottom: 8,
  },
  badgeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  block: {
    gap: 10,
  },
  optionStack: {
    gap: 8,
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
    paddingHorizontal: 11,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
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
  },
  wrapChipTextDefault: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  wrapChipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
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
  b7Subtitle: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  b7List: {
    gap: 8,
  },
  b7RowCard: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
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
