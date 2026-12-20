import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type {
  MatrixCardEntry,
  MatrixConditionMode,
  MatrixSizeCategory,
} from '../../../contracts/template.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import type { ThemeTokens } from '../../../core/theme/tokens';
import { AppIcon } from '../../../core/ui/AppIcon';
import { FormField } from '../../../core/ui/FormField';
import {
  parseMatrixCardEntries,
  serializeMatrixCardEntries,
} from '../engine/answerReducer';

export interface MatrixCardFieldProps {
  questionId: string;
  value?: string | null;
  readOnly: boolean;
  errorMessage?: string;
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
  onChange,
}: MatrixCardFieldProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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
              style={[
                styles.segmentTab,
                active ? styles.segmentTabActive : styles.segmentTabInactive,
              ]}
            >
              <Text
                style={[
                  styles.segmentTabText,
                  active
                    ? styles.segmentTabTextActive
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
            style={styles.entryCard}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{`Dạng ${index + 1}`}</Text>
              {!readOnly ? (
                <Pressable
                  testID={`matrix-remove-${questionId}-${entry.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa Dạng ${index + 1}`}
                  onPress={() => handleRemoveEntry(entry.id)}
                  style={styles.removeButton}
                >
                  <Text style={styles.removeButtonText}>Xóa</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.fieldsStack}>
              <FormField
                testID={`matrix-shape-${questionId}-${entry.id}`}
                label="Dạng tổn thương"
                accessibilityLabel={`Dạng tổn thương ${index + 1}`}
                editable={!readOnly}
                value={entry.lesionShape}
                placeholder={readOnly ? 'Chưa khai báo' : 'Nhập dạng tổn thương'}
                onChangeText={text =>
                  handleUpdateEntry(entry.id, 'lesionShape', text)
                }
              />

              <View style={styles.chipGroup}>
                <Text style={styles.chipGroupLabel}>Kích thước</Text>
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
                        style={[
                          styles.chip,
                          selected
                            ? styles.chipSelected
                            : readOnly
                            ? styles.chipReadOnly
                            : styles.chipDefault,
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

              <FormField
                testID={`matrix-duration-${questionId}-${entry.id}`}
                label="Thời gian tồn tại"
                accessibilityLabel={`Thời gian tồn tại ${index + 1}`}
                editable={!readOnly}
                value={entry.durationRange}
                placeholder={
                  readOnly ? 'Chưa khai báo' : 'Nhập thời gian tồn tại'
                }
                onChangeText={text =>
                  handleUpdateEntry(entry.id, 'durationRange', text)
                }
              />

              <View style={styles.chipGroup}>
                <Text style={styles.chipGroupLabel}>
                  Thời điểm hay xuất hiện
                </Text>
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
                        style={[
                          styles.chip,
                          checked
                            ? styles.chipSelected
                            : readOnly
                            ? styles.chipReadOnly
                            : styles.chipDefault,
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
          </View>
        ))
      )}

      {!readOnly ? (
        <Pressable
          testID={`matrix-add-${questionId}`}
          accessibilityRole="button"
          accessibilityLabel="Thêm một dạng tổn thương"
          onPress={handleAddEntry}
          style={styles.addButton}
        >
          <AppIcon name="plus" size={18} color={theme.colors.primary} />
          <Text style={styles.addButtonText}>Thêm một dạng tổn thương</Text>
        </Pressable>
      ) : null}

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

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    container: {
      gap: theme.spacing.smd,
      marginTop: theme.spacing.xs,
    },
    segmentedRow: {
      flexDirection: 'row',
      backgroundColor: theme.colors.surfaceSubtle,
      borderRadius: theme.radii.md,
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
      padding: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    segmentTab: {
      flex: 1,
      minHeight: theme.touchTarget.min,
      borderRadius: theme.radii.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    segmentTabActive: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.primaryBorder,
    },
    segmentTabInactive: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    segmentTabText: {
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    segmentTabTextActive: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    segmentTabTextInactive: {
      color: theme.colors.textMuted,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
    countBadge: {
      minWidth: 20,
      height: 20,
      borderRadius: theme.radii.pill,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.xs,
    },
    countBadgeActive: {
      backgroundColor: theme.colors.primarySoft,
    },
    countBadgeInactive: {
      backgroundColor: theme.colors.borderSubtle,
    },
    countBadgeText: {
      fontSize: theme.typography.small,
      fontVariant: ['tabular-nums'],
    },
    countBadgeTextActive: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    countBadgeTextInactive: {
      color: theme.colors.textMuted,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
    emptyCard: {
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceSubtle,
      padding: theme.spacing.md,
    },
    emptyText: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    entryCard: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.background,
      padding: theme.spacing.smd,
      gap: theme.spacing.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    removeButton: {
      minHeight: theme.touchTarget.min,
      paddingHorizontal: theme.spacing.smd,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: theme.radii.sm,
    },
    removeButtonText: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    fieldsStack: {
      gap: theme.spacing.sm,
    },
    chipGroup: {
      gap: theme.spacing.xs,
    },
    chipGroupLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    chip: {
      minHeight: theme.touchTarget.min,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    chipDefault: {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.inputBackground,
    },
    chipReadOnly: {
      borderColor: theme.colors.borderSubtle,
      backgroundColor: theme.colors.surfaceSubtle,
    },
    chipSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    chipText: {
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    chipTextDefault: {
      color: theme.colors.text,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    chipTextSelected: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    addButton: {
      minHeight: theme.touchTarget.button,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.colors.primaryBorder,
      borderRadius: theme.radii.button,
      backgroundColor: theme.colors.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
    },
    addButtonText: {
      color: theme.colors.primary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    errorText: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
  });
}
