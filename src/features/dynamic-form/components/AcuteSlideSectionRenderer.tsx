import React, { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  TemplateOption,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';
import { DatePickerField } from '../../../core/ui/DatePickerField';
import { formatDisplayDate, formatLocalYmd } from '../../../core/ui/dateUtils';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideNoteCallout,
  SlideOptionCard,
} from '../../patient-screening/ui';
import { parseCheckboxValues } from '../engine/answerReducer';
import { ACUTE_A_QUESTION_IDS } from '../templates/acuteATemplateFallback';
import { OrganThreeTierSection } from './OrganThreeTierSection';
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

export interface LiveA1Preset {
  value: string;
  label: string;
  offsetDays: number;
  isRange?: boolean;
}

export const LIVE_A1_PRESETS: ReadonlyArray<LiveA1Preset> = [
  { value: 'today', label: 'Hôm nay', offsetDays: 0 },
  { value: '2_days_ago', label: '2 ngày trước', offsetDays: 2 },
  { value: '1_week_ago', label: '1 tuần', offsetDays: 7 },
  {
    value: '2_to_3_weeks_ago',
    label: '2–3 tuần',
    offsetDays: 17,
    isRange: true,
  },
  {
    value: '4_to_6_weeks_ago',
    label: '4–6 tuần',
    offsetDays: 35,
    isRange: true,
  },
];

export function formatLiveA1PresetAnswer(
  preset: LiveA1Preset,
  now: Date = new Date(),
): string {
  const ddMMyyyy = formatDisplayDate(subtractDaysYmd(preset.offsetDays, now));
  if (preset.isRange) {
    return `${preset.label} (ước tính từ ${ddMMyyyy})`;
  }
  return `${preset.label} (${ddMMyyyy})`;
}

const LIVE_A6_TIMING_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: 'before', label: 'Trước' },
  { value: 'concurrent', label: 'Đồng thời' },
  { value: 'after', label: 'Sau' },
  { value: 'none', label: 'Không' },
];

const LIVE_A6_CONCISE_LABELS: Record<string, string> = {
  CAP_A6_HO_HAP: 'Ho, hắt hơi, đau họng hoặc sổ mũi',
  CAP_A6_TIET_NIEU: 'Tiểu buốt hoặc tiểu rắt',
  CAP_A6_DA: 'Mụn hoặc nhọt trên da',
  CAP_A6_KHAC: 'Dấu hiệu nhiễm trùng khác',
};

function matchesSectionCode(
  section: TemplateSection,
  code: string,
  fallbackId?: string,
): boolean {
  if (fallbackId && section.id === fallbackId) {
    return true;
  }
  const normalizedTitle = section.title.trim();
  const escaped = code.replace('.', '\\.');
  return new RegExp(`^${escaped}(?:\\.|\\s|$)`, 'i').test(normalizedTitle);
}

function inferOrganSystemForAcute(
  section: TemplateSection,
): TemplateSection['organ_system'] {
  if (section.organ_system) {
    return section.organ_system;
  }
  if (matchesSectionCode(section, 'A.2')) return 'skin';
  if (matchesSectionCode(section, 'A.3')) return 'respiratory';
  if (matchesSectionCode(section, 'A.4')) return 'cardiovascular';
  if (matchesSectionCode(section, 'A.5')) return 'gastrointestinal';
  return undefined;
}

function inferOrganTier(
  question: TemplateQuestion,
): TemplateQuestion['organ_tier'] {
  if (question.organ_tier) {
    return question.organ_tier;
  }
  const upperId = question.id.toUpperCase();
  if (upperId.includes('TRIEU_CHUNG')) return 'current_symptoms';
  if (upperId.includes('TIEN_SU')) return 'related_history';
  if (upperId.includes('SO_VOI') || upperId.includes('MUC_DO')) {
    return 'compared_to_baseline';
  }
  return undefined;
}

function parseLiveTimingAnswer(raw: string): {
  timing: string;
  note: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { timing: '', note: '' };
  }
  for (const opt of LIVE_A6_TIMING_OPTIONS) {
    if (trimmed === opt.label) {
      return { timing: opt.value, note: '' };
    }
    const prefix = `${opt.label} — `;
    if (trimmed.startsWith(prefix)) {
      return { timing: opt.value, note: trimmed.slice(prefix.length).trim() };
    }
    const dashPrefix = `${opt.label} - `;
    if (trimmed.startsWith(dashPrefix)) {
      return {
        timing: opt.value,
        note: trimmed.slice(dashPrefix.length).trim(),
      };
    }
  }
  return { timing: '', note: trimmed };
}

function serializeLiveTimingAnswer(timing: string, note: string): string {
  const opt = LIVE_A6_TIMING_OPTIONS.find(item => item.value === timing);
  if (!opt) {
    return note.trim();
  }
  const trimmedNote = note.trim();
  if (timing === 'none' || !trimmedNote) {
    return opt.label;
  }
  return `${opt.label} — ${trimmedNote}`;
}

const INFECTION_TIMING_VALUES = ['before', 'concurrent', 'after', 'none'];

function subtractDaysYmd(days: number, now: Date = new Date()): string {
  const target = new Date(now.getTime());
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
  onRedAlertTrigger,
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
      isSlideMode
      errorMessage={errors[question.id]}
      onTextChange={onTextChange}
      onRadioSelect={onRadioSelect}
      onCheckboxToggle={onCheckboxToggle}
      onAttachmentsChange={onAttachmentsChange}
    />
  );

  // Detect A.1 section (fallback aa-sec-a1 OR live API title "A.1 ..." / CAP_A1_*)
  const isA1Section = matchesSectionCode(section, 'A.1', 'aa-sec-a1');
  const quickPresetQuestion = useMemo(
    () =>
      questions.find(
        q =>
          q.id === ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset ||
          (isA1Section && q.question_type === 'radio'),
      ),
    [isA1Section, questions],
  );
  const onsetDateQuestion = useMemo(
    () =>
      questions.find(
        q =>
          q.id === ACUTE_A_QUESTION_IDS.a1OnsetDate ||
          (isA1Section && q.question_type === 'date'),
      ),
    [isA1Section, questions],
  );
  const durationQuestion = useMemo(
    () =>
      questions.find(
        q =>
          q.id === ACUTE_A_QUESTION_IDS.a1DurationDays ||
          (isA1Section && q.question_type === 'number'),
      ),
    [isA1Section, questions],
  );

  if (isA1Section && quickPresetQuestion && onsetDateQuestion) {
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

  // Live API A.1 mode (e.g., single text/date question CAP_A1_THOI_GIAN)
  if (isA1Section && questions.length > 0) {
    const primaryQ =
      questions.find(q => q.id.toUpperCase().includes('THOI_GIAN')) ??
      questions[0];
    const remainingQuestions = questions.filter(q => q.id !== primaryQ.id);
    const rawValue =
      answers[primaryQ.id]?.answer_text ??
      answers[primaryQ.id]?.answer_value ??
      '';
    const trimmedValue = rawValue.trim();
    const lowerValue = trimmedValue.toLowerCase();
    const matchedPreset = LIVE_A1_PRESETS.find(
      p =>
        lowerValue.startsWith(p.label.toLowerCase()) ||
        trimmedValue === subtractDaysYmd(p.offsetDays),
    );
    const datePickerValue = /^\d{4}-\d{2}-\d{2}$/.test(trimmedValue)
      ? trimmedValue
      : '';

    return (
      <View testID="acute-slide-a1-section" style={styles.sectionStack}>
        <Text style={styles.slideHeading}>Đợt này xuất hiện từ khi nào?</Text>

        <View
          testID={`question-card-${primaryQ.id}`}
          accessibilityRole="radiogroup"
          style={styles.quickChipGrid}
        >
          {LIVE_A1_PRESETS.map(preset => {
            const isSelected = matchedPreset?.value === preset.value;
            return (
              <Pressable
                key={preset.value}
                testID={`question-${primaryQ.id}-option-${preset.value}`}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: isSelected,
                  checked: isSelected,
                  disabled: readOnly,
                }}
                accessibilityLabel={preset.label}
                disabled={readOnly}
                onPress={() =>
                  onTextChange(primaryQ.id, formatLiveA1PresetAnswer(preset))
                }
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
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.datePickerBlock}>
          <Text style={styles.fieldEyebrow}>HOẶC CHỌN NGÀY CỤ THỂ</Text>
          <DatePickerField
            testID={`question-input-${primaryQ.id}`}
            label=""
            accessibilityLabel={primaryQ.question_text}
            editable={!readOnly}
            clearable={!primaryQ.is_required}
            value={datePickerValue}
            placeholder="Chọn ngày cụ thể"
            errorMessage={errors[primaryQ.id]}
            onChange={val => onTextChange(primaryQ.id, val)}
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

  // Detect A.6 infection timing grid (fallback aa-sec-a6 OR live API "A.6 ..." / CAP_A6_*)
  const timingQuestions = questions.filter(isInfectionTimingQuestion);
  const isA6Section =
    matchesSectionCode(section, 'A.6', 'aa-sec-a6') ||
    timingQuestions.length >= 2;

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

  // Live API A.6 mode (4 text questions CAP_A6_HO_HAP / TIET_NIEU / DA / KHAC)
  if (isA6Section && questions.length > 0) {
    return (
      <View testID="acute-slide-a6-section" style={styles.sectionStack}>
        <Text style={styles.slideHeading}>
          Các dấu hiệu này xảy ra khi nào so với lúc nổi mày đay?
        </Text>

        <View style={styles.timingCardList}>
          {questions.map(q => {
            const rawVal =
              answers[q.id]?.answer_text ?? answers[q.id]?.answer_value ?? '';
            const { timing, note } = parseLiveTimingAnswer(rawVal);
            const showNoteInput = Boolean(timing) && timing !== 'none';
            const errorMessage = errors[q.id];
            const rowTitle = LIVE_A6_CONCISE_LABELS[q.id] ?? q.question_text;

            return (
              <View
                key={q.id}
                testID={`question-card-${q.id}`}
                style={styles.timingCard}
              >
                <Text style={styles.timingCardTitle}>{rowTitle}</Text>

                <View
                  accessibilityRole="radiogroup"
                  style={styles.timingGridRow}
                >
                  {LIVE_A6_TIMING_OPTIONS.map(opt => {
                    const isSelected = timing === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        testID={`question-${q.id}-option-${opt.value}`}
                        accessibilityRole="radio"
                        accessibilityState={{
                          selected: isSelected,
                          checked: isSelected,
                          disabled: readOnly,
                        }}
                        accessibilityLabel={`${rowTitle}: ${opt.label}`}
                        disabled={readOnly}
                        onPress={() =>
                          onTextChange(
                            q.id,
                            serializeLiveTimingAnswer(opt.value, note),
                          )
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
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {showNoteInput ? (
                  <TextInput
                    testID={`a6-note-input-${q.id}`}
                    editable={!readOnly}
                    value={note}
                    placeholder="Cách 3 ngày"
                    placeholderTextColor={SLIDE_COLORS.textMuted}
                    accessibilityLabel={`Ghi chú thời gian cho ${rowTitle}`}
                    style={styles.timingNoteInput}
                    onChangeText={text =>
                      onTextChange(
                        q.id,
                        serializeLiveTimingAnswer(timing, text),
                      )
                    }
                  />
                ) : null}

                {errorMessage ? (
                  <Text style={styles.errorText}>{errorMessage}</Text>
                ) : null}
              </View>
            );
          })}
        </View>
      </View>
    );
  }

  // Live API A.2–A.5 organ_3tier inference ONLY when server omits layout_variant/organ_tier
  const inferredOrganSystem = inferOrganSystemForAcute(section);
  const needsLiveTierInference =
    section.layout_variant !== 'organ_3tier' ||
    !section.organ_system ||
    questions.some(q => !q.organ_tier && Boolean(inferOrganTier(q)));
  if (
    inferredOrganSystem &&
    needsLiveTierInference &&
    questions.some(q => Boolean(inferOrganTier(q)))
  ) {
    const inferredSection: TemplateSection = {
      ...section,
      layout_variant: 'organ_3tier',
      organ_system: inferredOrganSystem,
    };
    const inferredQuestions = questions.map(q => {
      const organTier = inferOrganTier(q);
      return organTier ? { ...q, organ_tier: organTier } : q;
    });

    return (
      <OrganThreeTierSection
        section={inferredSection}
        questions={inferredQuestions}
        answers={answers}
        readOnly={readOnly}
        isOffline={isOffline}
        medicalRecordId={medicalRecordId}
        isSlideMode
        errors={errors}
        onTextChange={onTextChange}
        onRadioSelect={onRadioSelect}
        onCheckboxToggle={onCheckboxToggle}
        onAttachmentsChange={onAttachmentsChange}
        onRedAlertTrigger={onRedAlertTrigger}
      />
    );
  }

  // A.7–A.9 clean flat short-form layout (fallback ID or live title match)
  if (
    matchesSectionCode(section, 'A.7', 'aa-sec-a7') ||
    matchesSectionCode(section, 'A.8', 'aa-sec-a8') ||
    matchesSectionCode(section, 'A.9', 'aa-sec-a9')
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
                <Text style={styles.shortQuestionTitle}>{q.question_text}</Text>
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
                <Text style={styles.shortQuestionTitle}>{q.question_text}</Text>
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
    gap: 14,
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
