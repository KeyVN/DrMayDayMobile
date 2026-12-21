import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  OrganSystemKey,
  OrganTierKey,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import type { ThemeTokens } from '../../../core/theme/tokens';
import { AppIcon } from '../../../core/ui/AppIcon';
import { extractAnswerValues } from '../engine/visibilityEngine';
import { QuestionItem } from './QuestionItem';

export interface OrganThreeTierSectionProps {
  section: TemplateSection;
  questions: TemplateQuestion[];
  answers: Record<string, DynamicFormAnswerValue>;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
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
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View
      testID="organ-three-tier-red-alert-banner"
      accessibilityRole="alert"
      style={styles.redAlertCard}
    >
      <View pointerEvents="none" style={styles.redAlertAccentBar} />
      <View style={styles.redAlertHeader}>
        <AppIcon
          name="shield-alert"
          size={theme.icon.md}
          color={theme.colors.danger}
        />
        <Text style={styles.redAlertTitle}>
          Cảnh báo đỏ đường thở / phản vệ
        </Text>
      </View>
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
            pressed ? styles.redAlertButtonPressed : null,
          ]}
        >
          <Text style={styles.redAlertButtonText}>Mở sàng lọc báo động đỏ</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * 3-tier organ card section layout (Warm Paper & Ink V3) for acute urticaria A.2–A.5.
 * Groups visible questions into:
 *   1. current_symptoms
 *   2. related_history
 *   3. compared_to_baseline
 * Empty tiers are omitted, ungrouped questions still render below, and matching
 * `red_alert_values` triggers a high-contrast danger banner with optional screening callback.
 */
export function OrganThreeTierSection({
  section,
  questions,
  answers,
  readOnly,
  isOffline,
  medicalRecordId,
  errors,
  onTextChange,
  onRadioSelect,
  onCheckboxToggle,
  onAttachmentsChange,
  onRedAlertTrigger,
}: OrganThreeTierSectionProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { visibleTiers, ungroupedQuestions } = useMemo(() => {
    const grouped: Record<OrganTierKey, TemplateQuestion[]> = {
      current_symptoms: [],
      related_history: [],
      compared_to_baseline: [],
    };
    const rest: TemplateQuestion[] = [];

    for (const question of questions) {
      if (question.organ_tier && question.organ_tier in grouped) {
        grouped[question.organ_tier].push(question);
      } else {
        rest.push(question);
      }
    }

    const active = TIER_ORDER.filter(tier => grouped[tier.key].length > 0).map(
      tier => ({
        ...tier,
        items: grouped[tier.key],
      }),
    );

    return { visibleTiers: active, ungroupedQuestions: rest };
  }, [questions]);

  const redAlertMatch = useMemo(
    () => detectRedAlertMatch(section, questions, answers),
    [answers, questions, section],
  );

  const organLabel = section.organ_system
    ? ORGAN_SYSTEM_LABELS[section.organ_system]
    : null;

  const renderQuestion = (question: TemplateQuestion) => (
    <QuestionItem
      key={question.id}
      question={question}
      answer={answers[question.id]}
      readOnly={readOnly}
      isOffline={isOffline}
      medicalRecordId={medicalRecordId}
      errorMessage={errors[question.id]}
      onTextChange={onTextChange}
      onRadioSelect={onRadioSelect}
      onCheckboxToggle={onCheckboxToggle}
      onAttachmentsChange={onAttachmentsChange}
    />
  );

  return (
    <View
      testID={`organ-three-tier-section-${section.id}`}
      style={styles.container}
    >
      {organLabel ? (
        <View testID="organ-three-tier-system-badge" style={styles.organBadge}>
          <AppIcon
            name="layers"
            size={theme.icon.sm}
            color={theme.colors.primaryDark}
          />
          <Text style={styles.organBadgeText}>
            {`Nhóm cơ quan: ${organLabel}`}
          </Text>
        </View>
      ) : null}

      {redAlertMatch ? (
        <RedAlertBanner
          match={redAlertMatch}
          onRedAlertTrigger={onRedAlertTrigger}
        />
      ) : null}

      {visibleTiers.map(tier => (
        <View
          key={tier.key}
          testID={`organ-tier-card-${tier.key}`}
          style={styles.tierCard}
        >
          <View style={styles.tierHeader}>
            <View style={styles.tierIndexBadge}>
              <Text style={styles.tierIndexText}>{tier.indexLabel}</Text>
            </View>
            <Text
              testID={`organ-tier-title-${tier.key}`}
              style={styles.tierTitle}
            >
              {tier.title}
            </Text>
          </View>
          <View style={styles.tierBody}>{tier.items.map(renderQuestion)}</View>
        </View>
      ))}

      {ungroupedQuestions.length > 0 ? (
        <View testID="organ-tier-ungrouped" style={styles.ungroupedContainer}>
          {ungroupedQuestions.map(renderQuestion)}
        </View>
      ) : null}
    </View>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    container: {
      gap: theme.spacing.smd,
    },
    organBadge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primaryBorder,
      borderWidth: 1,
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.xs,
    },
    organBadgeText: {
      color: theme.colors.primaryDark,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    redAlertCard: {
      position: 'relative',
      overflow: 'hidden',
      backgroundColor: theme.colors.dangerSurface,
      borderColor: theme.colors.dangerBorder,
      borderWidth: 1,
      borderRadius: theme.radii.card,
      padding: theme.spacing.md,
      paddingLeft: theme.spacing.md + 4,
      gap: theme.spacing.sm,
    },
    redAlertAccentBar: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: 4,
      backgroundColor: theme.colors.danger,
    },
    redAlertHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    redAlertTitle: {
      flex: 1,
      color: theme.colors.danger,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    redAlertMessage: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
    },
    redAlertButton: {
      minHeight: theme.touchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.danger,
      borderRadius: theme.radii.button,
      paddingHorizontal: theme.spacing.md,
      marginTop: theme.spacing.xs,
    },
    redAlertButtonPressed: {
      opacity: 0.88,
    },
    redAlertButtonText: {
      color: theme.colors.onDanger,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    tierCard: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      borderWidth: 1,
      borderRadius: theme.radii.card,
      paddingHorizontal: theme.spacing.smd,
      paddingTop: theme.spacing.smd,
      paddingBottom: theme.spacing.xs,
      ...theme.shadows.sm,
    },
    tierHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderBottomColor: theme.colors.borderSubtle,
      borderBottomWidth: 1,
      paddingBottom: theme.spacing.sm,
      marginBottom: theme.spacing.smd,
    },
    tierIndexBadge: {
      width: 26,
      height: 26,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primaryBorder,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tierIndexText: {
      color: theme.colors.primaryDark,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      fontVariant: ['tabular-nums'],
    },
    tierTitle: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    tierBody: {
      gap: theme.spacing.xxs,
    },
    ungroupedContainer: {
      marginTop: theme.spacing.xs,
    },
  });
}
