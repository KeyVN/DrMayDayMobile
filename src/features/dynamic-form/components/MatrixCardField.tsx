import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type {
  MatrixCardEntry,
  MatrixConditionMode,
  MatrixSizeCategory,
} from '../../../contracts/template.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideDashedButton,
  SlideNoteCallout,
} from '../../patient-screening/ui';
import {
  parseMatrixCardEntries,
  serializeMatrixCardEntries,
} from '../engine/answerReducer';

export interface MatrixCardFieldProps {
  questionId: string;
  value?: string | null;
  readOnly: boolean;
  errorMessage?: string;
  isSlideMode?: boolean;
  onChange: (serialized: string) => void;
}

const CONDITION_MODES: readonly {
  value: MatrixConditionMode;
  label: string;
}[] = [
  { value: 'without_medication', label: 'Khi KHÔNG thuốc' },
  { value: 'with_medication', label: 'Khi CÓ thuốc' },
];

const SIZE_OPTIONS: readonly {
  value: MatrixSizeCategory;
  label: string;
}[] = [
  { value: '<=5mm', label: '≤5mm' },
  { value: '>5mm', label: '>5mm' },
];

const TIME_OF_DAY_OPTIONS: readonly string[] = ['Sáng', 'Chiều', 'Đêm'];

function createEmptyMatrixEntry(
  id: string,
  conditionMode: MatrixConditionMode,
): MatrixCardEntry {
  return {
    id,
    conditionMode,
    lesionShape: '',
    sizeCategory: '<=5mm',
    durationRange: '',
    timeOfDay: [],
  };
}

function getNextMatrixId(
  entries: readonly MatrixCardEntry[],
  counterRef: React.MutableRefObject<number>,
): string {
  const existing = new Set(entries.map(item => item.id));
  let candidate = `matrix-${counterRef.current}`;
  while (existing.has(candidate)) {
    counterRef.current += 1;
    candidate = `matrix-${counterRef.current}`;
  }
  counterRef.current += 1;
  return candidate;
}

export function MatrixCardField({
  questionId,
  value,
  readOnly,
  errorMessage,
  isSlideMode = true,
  onChange,
}: MatrixCardFieldProps): React.JSX.Element {
  const theme = useTheme();
  const doctorOverride = !isSlideMode;
  const doctorStyles = useMemo(
    () =>
      StyleSheet.create({
        segmentTabActive: {
          borderColor: theme.colors.primary,
          backgroundColor: theme.colors.primarySoft,
        },
        segmentTabTextActive: {
          color: theme.colors.primaryDark,
        },
        entryCard: {
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
        chipSelected: {
          borderColor: theme.colors.primary,
          backgroundColor: theme.colors.primarySoft,
        },
      }),
    [theme],
  );
  const [activeMode, setActiveMode] =
    useState<MatrixConditionMode>('without_medication');
  const idCounterRef = useRef(1);

  const isUntouched =
    value === undefined || value === null || value.trim() === '';

  const parsedEntries = useMemo(() => parseMatrixCardEntries(value), [value]);

  const allEntries = useMemo<MatrixCardEntry[]>(() => {
    if (parsedEntries.length > 0) {
      return parsedEntries;
    }
    if (isUntouched && !readOnly) {
      return [createEmptyMatrixEntry('matrix-1', 'without_medication')];
    }
    return [];
  }, [isUntouched, parsedEntries, readOnly]);

  const modeEntries = useMemo(
    () => allEntries.filter(entry => entry.conditionMode === activeMode),
    [activeMode, allEntries],
  );

  const commitEntries = useCallback(
    (next: readonly MatrixCardEntry[]) => {
      onChange(serializeMatrixCardEntries(next));
    },
    [onChange],
  );

  const handleUpdateEntry = useCallback(
    <K extends keyof MatrixCardEntry>(
      entryId: string,
      field: K,
      fieldValue: MatrixCardEntry[K],
    ) => {
      const next = allEntries.map(entry =>
        entry.id === entryId ? { ...entry, [field]: fieldValue } : entry,
      );
      commitEntries(next);
    },
    [allEntries, commitEntries],
  );

  const handleToggleTimeOfDay = useCallback(
    (entry: MatrixCardEntry, period: string) => {
      const exists = entry.timeOfDay.includes(period);
      const nextTimes = exists
        ? entry.timeOfDay.filter(item => item !== period)
        : [...entry.timeOfDay, period];
      handleUpdateEntry(entry.id, 'timeOfDay', nextTimes);
    },
    [handleUpdateEntry],
  );

  const handleAddEntry = useCallback(() => {
    const nextId = getNextMatrixId(allEntries, idCounterRef);
    commitEntries([...allEntries, createEmptyMatrixEntry(nextId, activeMode)]);
  }, [activeMode, allEntries, commitEntries]);

  const handleRemoveEntry = useCallback(
    (entryId: string) => {
      commitEntries(allEntries.filter(entry => entry.id !== entryId));
    },
    [allEntries, commitEntries],
  );

  const modeCounts = useMemo(
    () => ({
      without_medication: parsedEntries.filter(
        entry => entry.conditionMode === 'without_medication',
      ).length,
      with_medication: parsedEntries.filter(
        entry => entry.conditionMode === 'with_medication',
      ).length,
    }),
    [parsedEntries],
  );

  return (
    <View testID={`matrix-cards-${questionId}`} style={styles.container}>
      <View style={styles.segmentedRow} accessibilityRole="tablist">
        {CONDITION_MODES.map(mode => {
          const active = activeMode === mode.value;
          const count = modeCounts[mode.value];
          return (
            <Pressable
              key={mode.value}
              testID={`matrix-mode-${questionId}-${mode.value}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveMode(mode.value)}
              style={({ pressed }) => [
                styles.segmentTab,
                active
                  ? doctorOverride
                    ? doctorStyles.segmentTabActive
                    : styles.segmentTabActive
                  : styles.segmentTabInactive,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.segmentTabText,
                  active
                    ? doctorOverride
                      ? doctorStyles.segmentTabTextActive
                      : styles.segmentTabTextActive
                    : styles.segmentTabTextInactive,
                ]}
              >
                {mode.label}
              </Text>
              {count > 0 ? (
                <View
                  style={[
                    styles.countBadge,
                    active
                      ? styles.countBadgeActive
                      : styles.countBadgeInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.countBadgeText,
                      active
                        ? styles.countBadgeTextActive
                        : styles.countBadgeTextInactive,
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {modeEntries.length === 0 ? (
        <View
          testID={`matrix-empty-${questionId}-${activeMode}`}
          style={styles.emptyCard}
        >
          <Text style={styles.emptyText}>
            {activeMode === 'without_medication'
              ? 'Chưa khai báo dạng tổn thương khi không dùng thuốc.'
              : 'Chưa khai báo dạng tổn thương khi đang dùng thuốc.'}
          </Text>
        </View>
      ) : (
        modeEntries.map((entry, index) => (
          <View
            key={entry.id}
            testID={`matrix-card-${questionId}-${entry.id}`}
            style={[
              styles.entryCard,
              doctorOverride ? doctorStyles.entryCard : null,
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{`Dạng ${index + 1}`}</Text>
              {!readOnly ? (
                <Pressable
                  testID={`matrix-remove-${questionId}-${entry.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa Dạng ${index + 1}`}
                  onPress={() => handleRemoveEntry(entry.id)}
                  style={({ pressed }) => [
                    styles.removeButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.removeButtonText}>Xoá</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldEyebrow}>DẠNG TỔN THƯƠNG</Text>
              <TextInput
                testID={`matrix-shape-${questionId}-${entry.id}`}
                accessibilityLabel={`Dạng tổn thương ${index + 1}`}
                editable={!readOnly}
                value={entry.lesionShape}
                placeholder={
                  readOnly ? 'Chưa khai báo' : 'Hình vòng, sẩn nhỏ...'
                }
                placeholderTextColor={SLIDE_COLORS.textDisabled}
                onChangeText={text =>
                  handleUpdateEntry(entry.id, 'lesionShape', text)
                }
                style={[
                  styles.sandInput,
                  readOnly ? styles.inputDisabled : null,
                ]}
              />
            </View>

            <View style={styles.twoColRow}>
              <View style={styles.sizeCol}>
                <Text style={styles.fieldEyebrow}>KÍCH THƯỚC</Text>
                <View style={styles.chipRow}>
                  {SIZE_OPTIONS.map(opt => {
                    const selected = entry.sizeCategory === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        testID={`matrix-size-${questionId}-${entry.id}-${opt.value}`}
                        disabled={readOnly}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled: readOnly }}
                        onPress={() =>
                          handleUpdateEntry(entry.id, 'sizeCategory', opt.value)
                        }
                        style={({ pressed }) => [
                          styles.chipFlex,
                          selected
                            ? doctorOverride
                              ? doctorStyles.chipSelected
                              : styles.chipSelected
                            : readOnly
                            ? styles.chipReadOnly
                            : styles.chipDefault,
                          pressed && !readOnly ? styles.pressed : null,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected
                              ? styles.chipTextSelected
                              : styles.chipTextDefault,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.durationCol}>
                <Text style={styles.fieldEyebrow}>TỒN TẠI</Text>
                <TextInput
                  testID={`matrix-duration-${questionId}-${entry.id}`}
                  accessibilityLabel={`Thời gian tồn tại ${index + 1}`}
                  editable={!readOnly}
                  value={entry.durationRange}
                  placeholder={readOnly ? 'Chưa khai báo' : '2–6 giờ'}
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  onChangeText={text =>
                    handleUpdateEntry(entry.id, 'durationRange', text)
                  }
                  style={[
                    styles.sandInput,
                    readOnly ? styles.inputDisabled : null,
                  ]}
                />
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldEyebrow}>HAY XUẤT HIỆN</Text>
              <View style={styles.chipRow}>
                {TIME_OF_DAY_OPTIONS.map(period => {
                  const checked = entry.timeOfDay.includes(period);
                  return (
                    <Pressable
                      key={period}
                      testID={`matrix-time-${questionId}-${entry.id}-${period}`}
                      disabled={readOnly}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled: readOnly }}
                      onPress={() => handleToggleTimeOfDay(entry, period)}
                      style={({ pressed }) => [
                        styles.chipFlex,
                        checked
                          ? styles.chipSelected
                          : readOnly
                          ? styles.chipReadOnly
                          : styles.chipDefault,
                        pressed && !readOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          checked
                            ? styles.chipTextSelected
                            : styles.chipTextDefault,
                        ]}
                      >
                        {period}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ))
      )}

      {!readOnly ? (
        <SlideDashedButton
          testID={`matrix-add-${questionId}`}
          label="+ Thêm một dạng tổn thương"
          tone="ink"
          onPress={handleAddEntry}
        />
      ) : null}

      <SlideNoteCallout
        variant="sand"
        body="Bảng ma trận trên giấy được tách thành từng thẻ dạng tổn thương để điền được trên điện thoại."
      />

      {errorMessage ? (
        <Text
          testID={`question-error-${questionId}`}
          accessibilityRole="alert"
          style={styles.errorText}
        >
          {errorMessage}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    marginTop: 4,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentTab: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 6,
  },
  segmentTabActive: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
  },
  segmentTabInactive: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
  },
  segmentTabText: {
    fontSize: 13,
    lineHeight: 18,
  },
  segmentTabTextActive: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  segmentTabTextInactive: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  countBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: SLIDE_METRICS.radiusBadge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countBadgeActive: {
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  countBadgeInactive: {
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  countBadgeText: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  countBadgeTextActive: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  countBadgeTextInactive: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  emptyCard: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.sand,
    padding: 16,
  },
  emptyText: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  entryCard: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    color: SLIDE_COLORS.ink,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  removeButton: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  removeButtonText: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  fieldBlock: {
    gap: 6,
  },
  fieldEyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    textTransform: 'uppercase',
  },
  sandInput: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.sand,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.text,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  inputDisabled: {
    opacity: 0.72,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sizeCol: {
    flex: 1.15,
    gap: 6,
  },
  durationCol: {
    flex: 1,
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipFlex: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipDefault: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  chipReadOnly: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
  },
  chipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  chipText: {
    fontSize: 13,
    lineHeight: 18,
  },
  chipTextDefault: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  chipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  errorText: {
    color: SLIDE_COLORS.danger,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  pressed: {
    opacity: 0.84,
  },
});
