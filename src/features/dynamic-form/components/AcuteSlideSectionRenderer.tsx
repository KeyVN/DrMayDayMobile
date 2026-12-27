import React, { useMemo, type ReactNode } from 'react';
import {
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
import { DatePickerField } from '../../../core/ui/DatePickerField';
import { formatLocalYmd } from '../../../core/ui/dateUtils';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideNoteCallout,
  SlideOptionCard,
} from '../../patient-screening/ui';
import { parseCheckboxValues } from '../engine/answerReducer';
import { ACUTE_A_QUESTION_IDS } from '../templates/acuteATemplateFallback';
import { QuestionItem } from './QuestionItem';

export interface AcuteSlideSectionRendererProps {
  section: TemplateSection;
  questions: TemplateQuestion[];
  answers: Record<string, DynamicFormAnswerValue>;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  errors: Record<string, string>;
  onTextChange: (qId: string, val: string) => void;
  onRadioSelect: (qId: string, optId: string | null, optVal: string) => void;
  onCheckboxToggle: (qId: string, optVal: string) => void;
  onAttachmentsChange: (qId: string, attachments: MediaAttachment[]) => void;
  onRedAlertTrigger?: (reason: string) => void;
  fallbackRender: () => ReactNode;
}

const ONSET_PRESET_DAYS: Record<string, number> = {
  today: 0,
  '2_days_ago': 2,
  '1_week_ago': 7,
  '2_to_3_weeks_ago': 17,
  '4_to_6_weeks_ago': 35,
};

const INFECTION_TIMING_VALUES = ['before', 'concurrent', 'after', 'none'];

function subtractDaysYmd(days: number): string {
  const target = new Date();
  target.setDate(target.getDate() - days);
  return formatLocalYmd(target);
}

function sortOptions(options?: TemplateOption[]): TemplateOption[] {
  return [...(options ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function isInfectionTimingQuestion(question: TemplateQuestion): boolean {
  if (question.question_type !== 'radio') {
    return false;
  }
  const values = sortOptions(question.options).map(opt => opt.option_value);
  return (
    values.length === 4 &&
    INFECTION_TIMING_VALUES.every((expected, idx) => values[idx] === expected)
  );
}

function parseRowNotes(
  rawNoteText: string,
  rowLabels: ReadonlyArray<{ id: string; label: string }>,
): { rowNotes: Record<string, string>; otherLines: string[] } {
  const rowNotes: Record<string, string> = {};
  const otherLines: string[] = [];

  if (!rawNoteText.trim()) {
    return { rowNotes, otherLines };
  }

  for (const line of rawNoteText.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const matchedRow = rowLabels.find(row =>
      trimmed.startsWith(`${row.label}:`),
    );
    if (matchedRow) {
      rowNotes[matchedRow.id] = trimmed
        .slice(matchedRow.label.length + 1)
        .trim();
    } else {
      otherLines.push(trimmed);
    }
  }

  return { rowNotes, otherLines };
}

function serializeRowNotes(
  rowNotes: Record<string, string>,
  rowLabels: ReadonlyArray<{ id: string; label: string }>,
  otherLines: readonly string[],
): string {
  const lines: string[] = [];
  for (const row of rowLabels) {
    const value = (rowNotes[row.id] ?? '').trim();
    if (value) {
      lines.push(`${row.label}: ${value}`);
    }
  }
  for (const line of otherLines) {
    const trimmed = line.trim();
    if (trimmed) {
      lines.push(trimmed);
    }
  }
  return lines.join('\n');
}

/**
 * Slide-exact custom renderer for Acute Branch A sections (Slides 7–8):
 * - A.1: 5 quick onset chips synced with DatePickerField + flat #F1EEE8 note
 * - A.2–A.5: delegates to OrganThreeTierSection via fallbackRender()
 * - A.6: 4-column horizontal timing grid (Trước | Đồng thời | Sau | Không) + conditional #F1EEE8 note
 * - A.7–A.9: clean flat short-form cards preserving conditional fields & medication list
 */
export function AcuteSlideSectionRenderer({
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
  fallbackRender,
}: AcuteSlideSectionRendererProps): React.JSX.Element {
  const renderDefaultQuestion = (question: TemplateQuestion) => (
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

  // Detect A.1 section (quick preset chips + date picker)
  const quickPresetQuestion = useMemo(
    () =>
      questions.find(
        q =>
          q.id === ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset ||
          (section.id === 'aa-sec-a1' && q.question_type === 'radio'),
      ),
    [questions, section.id],
  );
  const onsetDateQuestion = useMemo(
    () =>
      questions.find(
        q =>
          q.id === ACUTE_A_QUESTION_IDS.a1OnsetDate ||
          (section.id === 'aa-sec-a1' && q.question_type === 'date'),
      ),
    [questions, section.id],
  );
  const durationQuestion = useMemo(
    () =>
      questions.find(
        q =>
          q.id === ACUTE_A_QUESTION_IDS.a1DurationDays ||
          (section.id === 'aa-sec-a1' && q.question_type === 'number'),
      ),
    [questions, section.id],
  );

  if (
    section.id === 'aa-sec-a1' &&
    quickPresetQuestion &&
    onsetDateQuestion
  ) {
    const presetOptions = sortOptions(quickPresetQuestion.options);
    const selectedPreset = answers[quickPresetQuestion.id]?.answer_value ?? '';
    const dateValue =
      answers[onsetDateQuestion.id]?.answer_text ??
      answers[onsetDateQuestion.id]?.answer_value ??
      '';
    const remainingQuestions = questions.filter(
      q => q.id !== quickPresetQuestion.id && q.id !== onsetDateQuestion.id,
    );

    const handleSelectPreset = (opt: TemplateOption) => {
      onRadioSelect(quickPresetQuestion.id, opt.id, opt.option_value);
      const offsetDays = ONSET_PRESET_DAYS[opt.option_value];
      if (offsetDays !== undefined) {
        onTextChange(onsetDateQuestion.id, subtractDaysYmd(offsetDays));
        if (durationQuestion) {
          onTextChange(durationQuestion.id, String(offsetDays));
        }
      }
    };

    return (
      <View testID="acute-slide-a1-section" style={styles.sectionStack}>
        <Text style={styles.slideHeading}>Đợt này xuất hiện từ khi nào?</Text>

        <View
          testID={`question-card-${quickPresetQuestion.id}`}
          accessibilityRole="radiogroup"
          style={styles.quickChipGrid}
        >
          {presetOptions.map(opt => {
            const isSelected = selectedPreset === opt.option_value;
            return (
              <Pressable
                key={opt.id}
                testID={`question-${quickPresetQuestion.id}-option-${opt.option_value}`}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: isSelected,
                  checked: isSelected,
                  disabled: readOnly,
                }}
                accessibilityLabel={opt.option_label}
                disabled={readOnly}
                onPress={() => handleSelectPreset(opt)}
                style={({ pressed }) => [
                  styles.quickChip,
                  isSelected
                    ? styles.quickChipSelected
                    : styles.quickChipUnselected,
                  readOnly ? styles.disabled : null,
                  pressed && !readOnly ? styles.pressed : null,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.quickChipLabel,
                    isSelected
                      ? styles.quickChipLabelSelected
                      : styles.quickChipLabelUnselected,
                  ]}
                >
                  {opt.option_label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          testID={`question-card-${onsetDateQuestion.id}`}
          style={styles.datePickerBlock}
        >
          <Text style={styles.fieldEyebrow}>HOẶC CHỌN NGÀY CỤ THỂ</Text>
          <DatePickerField
            testID={`question-input-${onsetDateQuestion.id}`}
            label=""
            accessibilityLabel={onsetDateQuestion.question_text}
            editable={!readOnly}
            clearable={!onsetDateQuestion.is_required}
            value={dateValue}
            placeholder="Chọn ngày cụ thể"
            errorMessage={errors[onsetDateQuestion.id]}
            onChange={val => onTextChange(onsetDateQuestion.id, val)}
          />
        </View>

        <SlideNoteCallout
          testID="acute-slide-a1-note"
          variant="sand"
          body="Mốc thời gian này quyết định app xếp bạn vào nhánh cấp hay mạn — hãy nhớ lại càng chính xác càng tốt."
        />

        {remainingQuestions.length > 0 ? (
          <View style={styles.secondaryQuestions}>
            {remainingQuestions.map(renderDefaultQuestion)}
          </View>
        ) : null}
      </View>
    );
  }

  // Detect A.6 infection timing grid (Trước | Đồng thời | Sau | Không)
  const timingQuestions = questions.filter(isInfectionTimingQuestion);
  const isA6Section =
    section.id === 'aa-sec-a6' || timingQuestions.length >= 2;

  if (isA6Section && timingQuestions.length > 0) {
    const notesQuestion =
      questions.find(q => q.id === ACUTE_A_QUESTION_IDS.a6InfectionNotes) ??
      questions.find(
        q => q.question_type === 'text' && !timingQuestions.includes(q),
      );
    const otherQuestions = questions.filter(
      q => !timingQuestions.includes(q) && q.id !== notesQuestion?.id,
    );

    const rowLabels = timingQuestions.map(q => ({
      id: q.id,
      label: q.question_text,
    }));
    const rawNoteValue = notesQuestion
      ? answers[notesQuestion.id]?.answer_text ??
        answers[notesQuestion.id]?.answer_value ??
        ''
      : '';
    const { rowNotes, otherLines } = parseRowNotes(rawNoteValue, rowLabels);

    const handleRowNoteChange = (questionId: string, text: string) => {
      if (!notesQuestion) {
        return;
      }
      const nextNotes = { ...rowNotes, [questionId]: text };
      onTextChange(
        notesQuestion.id,
        serializeRowNotes(nextNotes, rowLabels, otherLines),
      );
    };

    return (
      <View testID="acute-slide-a6-section" style={styles.sectionStack}>
        <Text style={styles.slideHeading}>
          Các dấu hiệu này xảy ra khi nào so với lúc nổi mày đay?
        </Text>

        <View style={styles.timingCardList}>
          {timingQuestions.map(q => {
            const options = sortOptions(q.options);
            const selectedValue = answers[q.id]?.answer_value ?? '';
            const showNoteInput =
              Boolean(selectedValue) && selectedValue !== 'none';
            const errorMessage = errors[q.id];

            return (
              <View
                key={q.id}
                testID={`question-card-${q.id}`}
                style={styles.timingCard}
              >
                <Text style={styles.timingCardTitle}>{q.question_text}</Text>

                <View
                  accessibilityRole="radiogroup"
                  style={styles.timingGridRow}
                >
                  {options.map(opt => {
                    const isSelected = selectedValue === opt.option_value;
                    return (
                      <Pressable
                        key={opt.id}
                        testID={`question-${q.id}-option-${opt.option_value}`}
                        accessibilityRole="radio"
                        accessibilityState={{
                          selected: isSelected,
                          checked: isSelected,
                          disabled: readOnly,
                        }}
                        accessibilityLabel={`${q.question_text}: ${opt.option_label}`}
                        disabled={readOnly}
                        onPress={() =>
                          onRadioSelect(q.id, opt.id, opt.option_value)
                        }
                        style={({ pressed }) => [
                          styles.timingOption,
                          isSelected
                            ? styles.timingOptionSelected
                            : styles.timingOptionUnselected,
                          readOnly ? styles.disabled : null,
                          pressed && !readOnly ? styles.pressed : null,
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.82}
                          style={[
                            styles.timingOptionLabel,
                            isSelected
                              ? styles.timingOptionLabelSelected
                              : styles.timingOptionLabelUnselected,
                          ]}
                        >
                          {opt.option_label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {showNoteInput ? (
                  <TextInput
                    testID={`a6-note-input-${q.id}`}
                    editable={!readOnly}
                    value={rowNotes[q.id] ?? ''}
                    placeholder="Cách 3 ngày"
                    placeholderTextColor={SLIDE_COLORS.textMuted}
                    accessibilityLabel={`Ghi chú thời gian cho ${q.question_text}`}
                    style={styles.timingNoteInput}
                    onChangeText={text => handleRowNoteChange(q.id, text)}
                  />
                ) : null}

                {errorMessage ? (
                  <Text style={styles.errorText}>{errorMessage}</Text>
                ) : null}
              </View>
            );
          })}
        </View>

        {otherQuestions.map(renderDefaultQuestion)}
      </View>
    );
  }

  // A.7–A.9 clean flat short-form layout
  if (
    section.id === 'aa-sec-a7' ||
    section.id === 'aa-sec-a8' ||
    section.id === 'aa-sec-a9'
  ) {
    return (
      <View
        testID={`acute-slide-short-form-${section.id}`}
        style={styles.sectionStack}
      >
        {questions.map(q => {
          const sortedOptions = sortOptions(q.options);
          const errorMessage = errors[q.id];

          if (q.question_type === 'radio' && sortedOptions.length > 0) {
            const selectedValue = answers[q.id]?.answer_value ?? '';
            return (
              <View
                key={q.id}
                testID={`question-card-${q.id}`}
                style={styles.shortQuestionBlock}
              >
                <Text style={styles.shortQuestionTitle}>
                  {q.question_text}
                </Text>
                <View style={styles.optionList}>
                  {sortedOptions.map(opt => (
                    <SlideOptionCard
                      key={opt.id}
                      testID={`question-${q.id}-option-${opt.option_value}`}
                      label={opt.option_label}
                      selected={selectedValue === opt.option_value}
                      mode="single"
                      tone="teal"
                      disabled={readOnly}
                      onPress={() =>
                        onRadioSelect(q.id, opt.id, opt.option_value)
                      }
                    />
                  ))}
                </View>
                {errorMessage ? (
                  <Text style={styles.errorText}>{errorMessage}</Text>
                ) : null}
              </View>
            );
          }

          if (q.question_type === 'checkbox' && sortedOptions.length > 0) {
            const selectedValues = parseCheckboxValues(
              answers[q.id]?.answer_value,
            );
            return (
              <View
                key={q.id}
                testID={`question-card-${q.id}`}
                style={styles.shortQuestionBlock}
              >
                <Text style={styles.shortQuestionTitle}>
                  {q.question_text}
                </Text>
                <View style={styles.optionList}>
                  {sortedOptions.map(opt => (
                    <SlideOptionCard
                      key={opt.id}
                      testID={`question-${q.id}-option-${opt.option_value}`}
                      label={opt.option_label}
                      selected={selectedValues.includes(opt.option_value)}
                      mode="multiple"
                      tone="teal"
                      disabled={readOnly}
                      onPress={() => onCheckboxToggle(q.id, opt.option_value)}
                    />
                  ))}
                </View>
                {errorMessage ? (
                  <Text style={styles.errorText}>{errorMessage}</Text>
                ) : null}
              </View>
            );
          }

          return renderDefaultQuestion(q);
        })}
      </View>
    );
  }

  // A.2–A.5 organ_3tier and all other sections delegate cleanly
  return <>{fallbackRender()}</>;
}

const styles = StyleSheet.create({
  sectionStack: {
    gap: 16,
  },
  slideHeading: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: SLIDE_TYPOGRAPHY.questionTitle.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.questionTitle.lineHeight,
  },
  quickChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickChip: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipSelected: {
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  quickChipUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  quickChipLabel: {
    fontSize: 15,
    lineHeight: 20,
  },
  quickChipLabelSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  quickChipLabelUnselected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  datePickerBlock: {
    gap: 8,
  },
  fieldEyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  secondaryQuestions: {
    gap: 12,
    marginTop: 4,
  },
  timingCardList: {
    gap: 12,
  },
  timingCard: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderRadius: SLIDE_METRICS.radiusCard,
    padding: 14,
    gap: 12,
  },
  timingCardTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  timingGridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  timingOption: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timingOptionSelected: {
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  timingOptionUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  timingOptionLabel: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  timingOptionLabelSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  timingOptionLabelUnselected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  timingNoteInput: {
    minHeight: 48,
    backgroundColor: SLIDE_COLORS.sand,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  shortQuestionBlock: {
    gap: 10,
  },
  shortQuestionTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 17,
    lineHeight: 24,
  },
  optionList: {
    gap: 10,
  },
  errorText: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: SLIDE_TYPOGRAPHY.optionDescription.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionDescription.lineHeight,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.86,
  },
});
