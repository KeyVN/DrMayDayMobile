import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  OrganSystemKey,
  OrganTierKey,
  TemplateOption,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideNoteCallout,
  SlideOptionCard,
  SlideThreeLevelScale,
} from '../../patient-screening/ui';
import { parseCheckboxValues } from '../engine/answerReducer';
import { extractAnswerValues } from '../engine/visibilityEngine';
import { QuestionItem } from './QuestionItem';

export interface OrganThreeTierSectionProps {
  section: TemplateSection;
  questions: TemplateQuestion[];
  answers: Record<string, DynamicFormAnswerValue>;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  isSlideMode?: boolean;
  errors: Record<string, string>;
  onTextChange: (questionId: string, value: string) => void;
  onRadioSelect: (
    questionId: string,
    optionId: string | null,
    optionValue: string,
  ) => void;
  onCheckboxToggle: (questionId: string, optionValue: string) => void;
  onAttachmentsChange: (
    questionId: string,
    attachments: MediaAttachment[],
  ) => void;
  onRedAlertTrigger?: (reason: string) => void;
}

interface TierConfig {
  key: OrganTierKey;
  indexLabel: string;
  title: string;
}

const TIER_ORDER: readonly TierConfig[] = [
  {
    key: 'current_symptoms',
    indexLabel: '1',
    title: 'Tầng 1 · Triệu chứng đợt này',
  },
  {
    key: 'related_history',
    indexLabel: '2',
    title: 'Tầng 2 · Tiền sử / bệnh nền liên quan',
  },
  {
    key: 'compared_to_baseline',
    indexLabel: '3',
    title: 'Tầng 3 · So với thường ngày',
  },
];

const ORGAN_SYSTEM_LABELS: Record<OrganSystemKey, string> = {
  skin: 'Da',
  respiratory: 'Hô hấp',
  cardiovascular: 'Tuần hoàn',
  gastrointestinal: 'Tiêu hóa',
};

export interface RedAlertMatch {
  labels: string[];
  reason: string;
}

const UNIVERSAL_AIRWAY_RED_ALERT_PATTERNS: readonly RegExp[] = [
  /\bkho tho\b/,
  /\btho kho khe\b/,
  /\bkho khe\b/,
  /\btieng rit\b/,
  /\bnghen hong\b/,
  /\bkho nuot\b/,
  /\bsung moi\b/,
  /\bsung luoi\b/,
  /\bdyspnea\b/,
  /\bwheez(?:e|ing)\b/,
  /\bstridor\b/,
];

const CONTEXT_ONLY_RESPIRATORY_PATTERNS: readonly RegExp[] = [
  /\bthroat\b/,
  /\blarynx\b/,
];

const NEGATION_PREFIX_PATTERN =
  /\b(?:khong|chua|no|none|without)(?:\s+(?:co|bi|thay))?$/;

function normalizeClinicalText(raw?: string | null): string {
  if (!raw) {
    return '';
  }
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hasKeywordMatch(
  raw: string | undefined,
  includeContextPatterns: boolean,
): { matched: boolean; negated: boolean } {
  const normalized = normalizeClinicalText(raw);
  if (!normalized) {
    return { matched: false, negated: false };
  }
  const patterns = includeContextPatterns
    ? [
        ...UNIVERSAL_AIRWAY_RED_ALERT_PATTERNS,
        ...CONTEXT_ONLY_RESPIRATORY_PATTERNS,
      ]
    : UNIVERSAL_AIRWAY_RED_ALERT_PATTERNS;
  let sawNegated = false;
  for (const pattern of patterns) {
    const match = pattern.exec(normalized);
    if (!match) {
      continue;
    }
    const prefix = normalized.slice(0, match.index).trimEnd();
    if (NEGATION_PREFIX_PATTERN.test(prefix)) {
      sawNegated = true;
      continue;
    }
    return { matched: true, negated: false };
  }
  return { matched: false, negated: sawNegated };
}

function isRespiratoryContext(
  section: TemplateSection,
  question: TemplateQuestion,
): boolean {
  if (section.organ_system === 'respiratory') {
    return true;
  }
  const sectionText = normalizeClinicalText(section.title);
  if (/\b(?:ho hap|duong tho|respiratory)\b/.test(sectionText)) {
    return true;
  }
  const questionText = normalizeClinicalText(question.question_text);
  return /\b(?:ho hap|duong tho|respiratory)\b/.test(questionText);
}

function isOptionRedAlert(
  section: TemplateSection,
  question: TemplateQuestion,
  option: TemplateOption,
): boolean {
  const redValues = question.red_alert_values;
  const redSet = new Set(redValues ?? []);
  if (redSet.size > 0) {
    return redSet.has(option.option_value);
  }
  const isRespContext = isRespiratoryContext(section, question);
  const labelCheck = hasKeywordMatch(option.option_label, isRespContext);
  if (labelCheck.matched) {
    return true;
  }
  if (!labelCheck.negated) {
    return hasKeywordMatch(option.option_value, isRespContext).matched;
  }
  return false;
}

export function detectRedAlertMatch(
  section: TemplateSection,
  questions: readonly TemplateQuestion[],
  answers: Record<string, DynamicFormAnswerValue>,
): RedAlertMatch | null {
  const matchedLabels: string[] = [];
  const seen = new Set<string>();

  for (const question of questions) {
    const redValues = question.red_alert_values;
    const redSet = new Set(redValues ?? []);
    const hasExplicitRedConfig = redSet.size > 0;
    const isRespContext = isRespiratoryContext(section, question);
    const shouldCheckAirwayFallback =
      !hasExplicitRedConfig &&
      (isRespContext ||
        question.question_type === 'checkbox' ||
        question.question_type === 'radio');

    if (!hasExplicitRedConfig && !shouldCheckAirwayFallback) {
      continue;
    }

    const selectedValues = extractAnswerValues(answers[question.id]);

    for (const value of selectedValues) {
      const optionLabel = question.options?.find(
        opt => opt.option_value === value,
      )?.option_label;

      let isMatch = redSet.has(value);
      if (!isMatch && shouldCheckAirwayFallback) {
        const labelCheck = hasKeywordMatch(optionLabel, isRespContext);
        if (labelCheck.matched) {
          isMatch = true;
        } else if (!labelCheck.negated) {
          isMatch = hasKeywordMatch(value, isRespContext).matched;
        }
      }

      if (!isMatch) {
        continue;
      }

      const displayLabel = optionLabel ?? value;
      if (!seen.has(displayLabel)) {
        seen.add(displayLabel);
        matchedLabels.push(displayLabel);
      }
    }
  }

  if (matchedLabels.length === 0) {
    return null;
  }

  const organLabel = section.organ_system
    ? ORGAN_SYSTEM_LABELS[section.organ_system]
    : section.title;

  return {
    labels: matchedLabels,
    reason: `Cảnh báo đỏ (${organLabel}): ${matchedLabels.join(', ')}`,
  };
}

export function RedAlertBanner({
  match,
  onRedAlertTrigger,
}: {
  match: RedAlertMatch;
  onRedAlertTrigger?: (reason: string) => void;
}): React.JSX.Element {
  return (
    <View
      testID="organ-three-tier-red-alert-banner"
      accessibilityRole="alert"
      style={styles.redAlertCard}
    >
      <Text style={styles.redAlertTitle}>Cảnh báo đỏ đường thở / phản vệ</Text>
      <Text
        testID="organ-three-tier-red-alert-message"
        style={styles.redAlertMessage}
      >
        {`Bạn đã chọn dấu hiệu nguy hiểm: ${match.labels.join(
          ', ',
        )}. Đây có thể là biểu hiện phản vệ cấp — hãy gọi 115 hoặc đến cơ sở y tế gần nhất ngay lập tức.`}
      </Text>
      {onRedAlertTrigger ? (
        <Pressable
          testID="organ-three-tier-red-alert-btn"
          accessibilityRole="button"
          accessibilityLabel="Mở sàng lọc báo động đỏ"
          onPress={() => onRedAlertTrigger(match.reason)}
          style={({ pressed }) => [
            styles.redAlertButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.redAlertButtonText}>Mở sàng lọc báo động đỏ</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Slide 8 flat 3-tier organ section layout for acute urticaria A.2–A.5:
 *   1. current_symptoms — flat SlideOptionCard checkboxes (red #FDF2F0/#C8402F for A.3 airway danger)
 *   2. related_history — clean wrapping Teal chip pills
 *   3. compared_to_baseline — flat SlideThreeLevelScale
 * Zero shadows, zero redundant icons, touch targets >= 52px.
 */
function stripDuplicateMultiSelectHint(text: string): string {
  return text
    .replace(/\s*\(\s*có thể chọn nhiều[^)]*\)/gi, '')
    .replace(/\s*[-–·]?\s*có thể chọn nhiều\.?\s*$/gi, '')
    .trim();
}

function renderA2BaselineCards(
  question: TemplateQuestion,
  sortedOptions: TemplateOption[],
  currentValue: string | null,
  readOnly: boolean,
  onRadioSelect: OrganThreeTierSectionProps['onRadioSelect'],
  errorMessage?: string,
) {
  return (
    <View
      key={question.id}
      testID={`question-card-${question.id}`}
      style={styles.questionBlockCompact}
    >
      <Text style={styles.subQuestionHeading}>{question.question_text}</Text>
      <View style={styles.optionListCompact}>
        {sortedOptions.map(opt => {
          const selected = currentValue === opt.option_value;
          return (
            <SlideOptionCard
              key={opt.id}
              testID={`question-${question.id}-option-${opt.option_value}`}
              label={opt.option_label}
              selected={selected}
              mode="single"
              tone="teal"
              hideIndicator
              disabled={readOnly}
              onPress={() =>
                onRadioSelect(question.id, opt.id, opt.option_value)
              }
            />
          );
        })}
      </View>
      {errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : null}
    </View>
  );
}

export function OrganThreeTierSection({
  section,
  questions,
  answers,
  readOnly,
  isOffline,
  medicalRecordId,
  isSlideMode = true,
  errors,
  onTextChange,
  onRadioSelect,
  onCheckboxToggle,
  onAttachmentsChange,
  onRedAlertTrigger,
}: OrganThreeTierSectionProps): React.JSX.Element {
  const theme = useTheme();
  const doctorOverride = !isSlideMode;
  const doctorStyles = useMemo(
    () =>
      StyleSheet.create({
        organLabel: {
          color: theme.colors.primaryDark,
        },
        tierEyebrow: {
          color: theme.colors.primary,
        },
        tierDivider: {
          borderTopColor: theme.colors.border,
        },
        historyChipSelected: {
          backgroundColor: theme.colors.primarySoft,
          borderColor: theme.colors.primary,
        },
        historyChipLabelSelected: {
          color: theme.colors.primaryDark,
        },
      }),
    [theme],
  );
  const { visibleTiers, ungroupedQuestions, deferredSkinPhotos } =
    useMemo(() => {
      const grouped: Record<OrganTierKey, TemplateQuestion[]> = {
        current_symptoms: [],
        related_history: [],
        compared_to_baseline: [],
      };
      const rest: TemplateQuestion[] = [];
      const deferred: TemplateQuestion[] = [];

      for (const question of questions) {
        if (
          isSlideMode &&
          section.organ_system === 'skin' &&
          question.organ_tier === 'current_symptoms' &&
          question.question_type === 'image_upload'
        ) {
          deferred.push(question);
          continue;
        }
        if (
          isSlideMode &&
          section.organ_system === 'skin' &&
          question.organ_tier === 'related_history' &&
          (question.question_type === 'label' ||
            ((question.question_type === 'checkbox' ||
              question.question_type === 'radio') &&
              (!question.options || question.options.length === 0)))
        ) {
          continue;
        }
        if (question.organ_tier && question.organ_tier in grouped) {
          grouped[question.organ_tier].push(question);
        } else {
          rest.push(question);
        }
      }

      const active = TIER_ORDER.filter(
        tier => grouped[tier.key].length > 0,
      ).map(tier => ({
        ...tier,
        items: grouped[tier.key],
      }));

      return {
        visibleTiers: active,
        ungroupedQuestions: rest,
        deferredSkinPhotos: deferred,
      };
    }, [isSlideMode, questions, section.organ_system]);

  const redAlertMatch = useMemo(
    () => detectRedAlertMatch(section, questions, answers),
    [answers, questions, section],
  );

  const organLabel = section.organ_system
    ? ORGAN_SYSTEM_LABELS[section.organ_system]
    : null;

  const renderFallbackQuestion = (question: TemplateQuestion) => (
    <QuestionItem
      key={question.id}
      question={question}
      answer={answers[question.id]}
      readOnly={readOnly}
      isOffline={isOffline}
      medicalRecordId={medicalRecordId}
      isSlideMode={isSlideMode}
      errorMessage={errors[question.id]}
      onTextChange={onTextChange}
      onRadioSelect={onRadioSelect}
      onCheckboxToggle={onCheckboxToggle}
      onAttachmentsChange={onAttachmentsChange}
    />
  );

  const renderTierQuestion = (
    tierKey: OrganTierKey,
    question: TemplateQuestion,
  ) => {
    const sortedOptions = [...(question.options ?? [])].sort((a, b) => {
      if (isSlideMode && section.organ_system === 'skin') {
        const aIsWheal = a.option_value === 'san_phu_lan_rong';
        const bIsWheal = b.option_value === 'san_phu_lan_rong';
        if (aIsWheal !== bIsWheal) {
          return aIsWheal ? -1 : 1;
        }
      }
      return (a.order ?? 0) - (b.order ?? 0);
    });
    const errorMessage = errors[question.id];

    if (
      tierKey === 'current_symptoms' &&
      question.question_type === 'checkbox' &&
      sortedOptions.length > 0
    ) {
      const selectedValues = parseCheckboxValues(
        answers[question.id]?.answer_value,
      );
      const hasDangerOptions =
        (question.red_alert_values?.length ?? 0) > 0 ||
        isRespiratoryContext(section, question);
      const displayQuestionText = isSlideMode
        ? stripDuplicateMultiSelectHint(question.question_text)
        : question.question_text;

      return (
        <View
          key={question.id}
          testID={`question-card-${question.id}`}
          style={
            isSlideMode ? styles.questionBlockCompact : styles.questionBlock
          }
        >
          <Text
            style={
              isSlideMode ? styles.questionHeadingSlide : styles.questionHeading
            }
          >
            {displayQuestionText}
          </Text>
          {!hasDangerOptions ? (
            <Text style={styles.helperText}>Có thể chọn nhiều</Text>
          ) : null}
          <View
            style={isSlideMode ? styles.optionListCompact : styles.optionList}
          >
            {sortedOptions.map(opt => {
              const selected = selectedValues.includes(opt.option_value);
              const dangerHighlight =
                hasDangerOptions && isOptionRedAlert(section, question, opt);

              return (
                <SlideOptionCard
                  key={opt.id}
                  testID={`question-${question.id}-option-${opt.option_value}`}
                  label={opt.option_label}
                  selected={selected}
                  mode="multiple"
                  tone="teal"
                  dangerHighlight={dangerHighlight}
                  disabled={readOnly}
                  onPress={() =>
                    onCheckboxToggle(question.id, opt.option_value)
                  }
                />
              );
            })}
          </View>
          {hasDangerOptions && !redAlertMatch ? (
            <SlideNoteCallout
              testID="organ-three-tier-respiratory-hint"
              variant="danger"
              body="Chọn triệu chứng hô hấp sẽ kích hoạt lại cảnh báo Bước 0."
            />
          ) : null}
          {hasDangerOptions && redAlertMatch && isSlideMode ? (
            <Pressable
              testID="organ-three-tier-red-alert-banner"
              accessibilityRole="button"
              accessibilityLabel={`Cảnh báo phản vệ: ${redAlertMatch.labels.join(
                ', ',
              )}. Chạm để mở sàng lọc báo động đỏ`}
              disabled={!onRedAlertTrigger}
              onPress={() => onRedAlertTrigger?.(redAlertMatch.reason)}
              style={({ pressed }) => [
                styles.compactRedAlertBox,
                pressed && onRedAlertTrigger ? styles.pressed : null,
              ]}
            >
              <Text
                testID="organ-three-tier-red-alert-message"
                style={styles.compactRedAlertText}
              >
                {`Chọn triệu chứng hô hấp (${redAlertMatch.labels.join(
                  ', ',
                )}) sẽ kích hoạt lại cảnh báo Bước 0 — chạm để mở sàng lọc phản vệ (115).`}
              </Text>
              {onRedAlertTrigger ? (
                <View testID="organ-three-tier-red-alert-btn">
                  <Text style={styles.compactRedAlertLink}>
                    Mở sàng lọc phản vệ →
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}
        </View>
      );
    }

    if (
      tierKey === 'related_history' &&
      question.question_type === 'checkbox' &&
      sortedOptions.length > 0
    ) {
      const selectedValues = parseCheckboxValues(
        answers[question.id]?.answer_value,
      );

      return (
        <View
          key={question.id}
          testID={`question-card-${question.id}`}
          style={styles.questionBlock}
        >
          <Text style={styles.subQuestionHeading}>
            {question.question_text}
          </Text>
          <View style={styles.chipWrap}>
            {sortedOptions.map(opt => {
              const selected = selectedValues.includes(opt.option_value);
              return (
                <Pressable
                  key={opt.id}
                  testID={`question-${question.id}-option-${opt.option_value}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: selected,
                    selected,
                    disabled: readOnly,
                  }}
                  accessibilityLabel={opt.option_label}
                  disabled={readOnly}
                  onPress={() =>
                    onCheckboxToggle(question.id, opt.option_value)
                  }
                  style={({ pressed }) => [
                    styles.historyChip,
                    selected
                      ? doctorOverride
                        ? doctorStyles.historyChipSelected
                        : styles.historyChipSelected
                      : styles.historyChipUnselected,
                    readOnly ? styles.disabled : null,
                    pressed && !readOnly ? styles.pressed : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.historyChipLabel,
                      selected
                        ? doctorOverride
                          ? doctorStyles.historyChipLabelSelected
                          : styles.historyChipLabelSelected
                        : styles.historyChipLabelUnselected,
                    ]}
                  >
                    {opt.option_label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}
        </View>
      );
    }

    if (
      tierKey === 'compared_to_baseline' &&
      question.question_type === 'radio' &&
      sortedOptions.length === 3
    ) {
      const currentValue = answers[question.id]?.answer_value ?? null;
      if (isSlideMode && section.organ_system === 'skin') {
        return renderA2BaselineCards(
          question,
          sortedOptions,
          currentValue,
          readOnly,
          onRadioSelect,
          errorMessage,
        );
      }
      const scaleOptions = sortedOptions.map(opt => ({
        value: opt.option_value,
        label: opt.option_label,
      }));

      return (
        <View
          key={question.id}
          testID={`question-card-${question.id}`}
          style={styles.questionBlock}
        >
          <Text style={styles.subQuestionHeading}>
            {question.question_text}
          </Text>
          <SlideThreeLevelScale
            testID={`question-${question.id}-option`}
            options={scaleOptions}
            value={currentValue}
            tone="teal"
            disabled={readOnly}
            onChange={val => {
              const matched = sortedOptions.find(o => o.option_value === val);
              onRadioSelect(question.id, matched?.id ?? null, val);
            }}
          />
          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}
        </View>
      );
    }

    return renderFallbackQuestion(question);
  };

  return (
    <View
      testID={`organ-three-tier-section-${section.id}`}
      style={isSlideMode ? styles.containerCompact : styles.container}
    >
      {organLabel && !isSlideMode ? (
        <View testID="organ-three-tier-system-badge" style={styles.organRow}>
          <Text
            style={[
              styles.organLabel,
              doctorOverride ? doctorStyles.organLabel : null,
            ]}
          >
            {`Nhóm cơ quan: ${organLabel}`}
          </Text>
        </View>
      ) : null}

      {redAlertMatch && !isSlideMode ? (
        <RedAlertBanner
          match={redAlertMatch}
          onRedAlertTrigger={onRedAlertTrigger}
        />
      ) : null}

      {visibleTiers.map((tier, index) => (
        <View
          key={tier.key}
          testID={`organ-tier-card-${tier.key}`}
          style={[
            isSlideMode ? styles.tierSectionCompact : styles.tierSection,
            index > 0
              ? isSlideMode
                ? styles.tierDividerCompact
                : styles.tierDivider
              : null,
            index > 0 && doctorOverride ? doctorStyles.tierDivider : null,
          ]}
        >
          {!isSlideMode ? (
            <Text
              testID={`organ-tier-title-${tier.key}`}
              style={[
                styles.tierEyebrow,
                doctorOverride ? doctorStyles.tierEyebrow : null,
              ]}
            >
              {tier.title}
            </Text>
          ) : null}
          <View style={isSlideMode ? styles.tierBodyCompact : styles.tierBody}>
            {tier.items.map(item => renderTierQuestion(tier.key, item))}
            {isSlideMode &&
            redAlertMatch &&
            tier.key === 'current_symptoms' &&
            !tier.items.some(
              item =>
                item.question_type === 'checkbox' &&
                ((item.red_alert_values?.length ?? 0) > 0 ||
                  isRespiratoryContext(section, item)),
            ) ? (
              <Pressable
                testID="organ-three-tier-red-alert-banner"
                accessibilityRole="button"
                accessibilityLabel={`Cảnh báo phản vệ: ${redAlertMatch.labels.join(
                  ', ',
                )}. Chạm để mở sàng lọc báo động đỏ`}
                disabled={!onRedAlertTrigger}
                onPress={() => onRedAlertTrigger?.(redAlertMatch.reason)}
                style={({ pressed }) => [
                  styles.compactRedAlertBox,
                  pressed && onRedAlertTrigger ? styles.pressed : null,
                ]}
              >
                <Text
                  testID="organ-three-tier-red-alert-message"
                  style={styles.compactRedAlertText}
                >
                  {`Cảnh báo đỏ đường thở / phản vệ: ${redAlertMatch.labels.join(
                    ', ',
                  )}. Hãy gọi 115 hoặc mở sàng lọc báo động đỏ ngay.`}
                </Text>
                {onRedAlertTrigger ? (
                  <View testID="organ-three-tier-red-alert-btn">
                    <Text style={styles.compactRedAlertLink}>
                      Mở sàng lọc phản vệ →
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ) : null}
          </View>
        </View>
      ))}

      {deferredSkinPhotos.length > 0 ? (
        <View style={styles.ungroupedContainer}>
          {deferredSkinPhotos.map(renderFallbackQuestion)}
        </View>
      ) : null}

      {ungroupedQuestions.length > 0 ? (
        <View testID="organ-tier-ungrouped" style={styles.ungroupedContainer}>
          {ungroupedQuestions.map(renderFallbackQuestion)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  containerCompact: {
    gap: 12,
  },
  compactRedAlertBox: {
    backgroundColor: SLIDE_COLORS.dangerSoft,
    borderColor: SLIDE_COLORS.dangerBorder,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 4,
  },
  compactRedAlertText: {
    color: SLIDE_COLORS.dangerText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  compactRedAlertLink: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 13,
    lineHeight: 18,
  },
  organRow: {
    alignSelf: 'flex-start',
  },
  organLabel: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  redAlertCard: {
    backgroundColor: SLIDE_COLORS.dangerSoft,
    borderColor: SLIDE_COLORS.dangerBorder,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  redAlertTitle: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  redAlertMessage: {
    color: SLIDE_COLORS.dangerText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  redAlertButton: {
    minHeight: SLIDE_METRICS.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SLIDE_COLORS.danger,
    borderRadius: SLIDE_METRICS.radiusButton,
    paddingHorizontal: 16,
    marginTop: 2,
  },
  redAlertButtonText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  tierSection: {
    gap: 10,
  },
  tierSectionCompact: {
    gap: 8,
  },
  tierDivider: {
    borderTopColor: SLIDE_COLORS.divider,
    borderTopWidth: 1,
    paddingTop: 18,
  },
  tierDividerCompact: {
    borderTopColor: SLIDE_COLORS.divider,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  tierEyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  tierBody: {
    gap: 14,
  },
  tierBodyCompact: {
    gap: 10,
  },
  questionBlock: {
    gap: 10,
  },
  questionBlockCompact: {
    gap: 8,
  },
  questionHeading: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 18,
    lineHeight: 25,
  },
  questionHeadingSlide: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: SLIDE_TYPOGRAPHY.questionTitle.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.questionTitle.lineHeight,
  },
  subQuestionHeading: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 16,
    lineHeight: 23,
  },
  helperText: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.optionDescription.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionDescription.lineHeight,
    marginTop: -4,
  },
  optionList: {
    gap: 10,
  },
  optionListCompact: {
    gap: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  historyChip: {
    minHeight: 40,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyChipSelected: {
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  historyChipUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  historyChipLabel: {
    fontSize: 14,
    lineHeight: 20,
  },
  historyChipLabelSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  historyChipLabelUnselected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  errorText: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: SLIDE_TYPOGRAPHY.optionDescription.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionDescription.lineHeight,
  },
  ungroupedContainer: {
    gap: 12,
    marginTop: 4,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.86,
  },
});
