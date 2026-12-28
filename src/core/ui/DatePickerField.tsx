import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppIcon } from './AppIcon';
import { BottomSheetModal } from './BottomSheetModal';
import {
  applyYmdToValue,
  buildMonthCalendarCells,
  buildYmd,
  extractYmd,
  formatDisplayDate,
  getTodayYmd,
  isYmdWithinBounds,
  parseYmd,
  type DateValueMode,
} from './dateUtils';
import { LargeButton } from './LargeButton';
import { BottomSheetContext } from './useKeyboardAvoidance';

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const MONTH_LABELS = [
  'Thg 1',
  'Thg 2',
  'Thg 3',
  'Thg 4',
  'Thg 5',
  'Thg 6',
  'Thg 7',
  'Thg 8',
  'Thg 9',
  'Thg 10',
  'Thg 11',
  'Thg 12',
] as const;

type PickerViewMode = 'calendar' | 'monthYear';

interface DateTriggerProps extends PressableProps {
  value?: string;
  onChangeText?: (text: string) => void;
}

function DateTrigger({
  value: _value,
  onChangeText: _onChangeText,
  ...pressableProps
}: DateTriggerProps): React.JSX.Element {
  return <Pressable {...pressableProps} />;
}

export interface DatePickerFieldProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  onBlur?: () => void;
  required?: boolean;
  placeholder?: string;
  helperText?: string;
  errorMessage?: string | null;
  editable?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  minDate?: string;
  maxDate?: string;
  valueMode?: DateValueMode;
  rightAccessory?: React.ReactNode;
  iconColor?: string;
  /** Renders a compact inline pill trigger without a label block. */
  compact?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

/**
 * Pure-JS Warm Paper & Ink V3 date selector displaying `DD/MM/YYYY` while
 * reading and emitting canonical `YYYY-MM-DD` (or ISO datetime when `valueMode="iso"`).
 */
export function DatePickerField({
  label,
  value,
  onChange,
  onBlur,
  required = false,
  placeholder = 'Chọn ngày',
  helperText,
  errorMessage,
  editable = true,
  disabled = false,
  clearable = false,
  minDate,
  maxDate,
  valueMode = 'date',
  rightAccessory,
  iconColor,
  compact = false,
  containerStyle,
  testID = 'date-picker-field',
  accessibilityLabel,
  accessibilityHint,
}: DatePickerFieldProps): React.JSX.Element {
  const theme = useTheme();
  const isInline = useContext(BottomSheetContext);
  const isInteractive = editable && !disabled;

  const todayYmd = getTodayYmd();
  const selectedYmd = extractYmd(value);
  const displayValue = formatDisplayDate(value);
  const hasError = Boolean(errorMessage);
  const displayLabel = required ? `${label} *` : label;
  const isFormatHint = (text?: string) => /YYYY-MM-DD/i.test(text ?? '');
  const shownPlaceholder = isFormatHint(placeholder) ? '' : placeholder;
  const shownHelperText = isFormatHint(helperText) ? undefined : helperText;

  const initialAnchor = useMemo(() => {
    const parsedSelected = parseYmd(selectedYmd);
    if (parsedSelected) {
      return parsedSelected;
    }
    const parsedMax = parseYmd(extractYmd(maxDate));
    if (
      parsedMax &&
      todayYmd > buildYmd(parsedMax.year, parsedMax.month, parsedMax.day)
    ) {
      return parsedMax;
    }
    return parseYmd(todayYmd) ?? { year: 2026, month: 1, day: 1 };
  }, [maxDate, selectedYmd, todayYmd]);

  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<PickerViewMode>('calendar');
  const [viewYear, setViewYear] = useState(initialAnchor.year);
  const [viewMonth, setViewMonth] = useState(initialAnchor.month);

  useEffect(() => {
    if (!isInteractive && isOpen) {
      setIsOpen(false);
    }
  }, [isInteractive, isOpen]);

  const handleOpen = () => {
    if (!isInteractive) {
      return;
    }
    if (typeof Keyboard?.dismiss === 'function') {
      Keyboard.dismiss();
    }
    setViewYear(initialAnchor.year);
    setViewMonth(initialAnchor.month);
    setViewMode('calendar');
    setIsOpen(prev => (isInline ? !prev : true));
  };

  const handleClose = () => {
    setIsOpen(false);
    onBlur?.();
  };

  const handleCommitYmd = (ymd: string) => {
    if (!isYmdWithinBounds(ymd, minDate, maxDate)) {
      return;
    }
    onChange(applyYmdToValue(ymd, value, valueMode));
    onBlur?.();
    setIsOpen(false);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear(prev => prev - 1);
      setViewMonth(12);
    } else {
      setViewMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear(prev => prev + 1);
      setViewMonth(1);
    } else {
      setViewMonth(prev => prev + 1);
    }
  };

  const calendarCells = useMemo(
    () => buildMonthCalendarCells(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const yearOptions = useMemo(() => {
    const startYear = viewYear - 5;
    return Array.from({ length: 12 }, (_, idx) => startYear + idx);
  }, [viewYear]);

  const isTodaySelectable = isYmdWithinBounds(todayYmd, minDate, maxDate);
  const borderColor = hasError
    ? theme.colors.danger
    : isOpen
    ? theme.colors.primary
    : theme.colors.border;
  const borderWidth = hasError || isOpen ? 1.5 : 1;
  const backgroundColor = isInteractive
    ? theme.colors.inputBackground
    : theme.colors.disabledBackground;

  const pickerBody = (
    <View testID={`${testID}-picker-body`}>
      <View
        style={[
          styles.navHeader,
          {
            marginBottom: theme.spacing.sm,
            gap: theme.spacing.xs,
          },
        ]}
      >
        <Pressable
          testID={`${testID}-prev-month`}
          accessibilityRole="button"
          accessibilityLabel="Tháng trước"
          onPress={handlePrevMonth}
          style={({ pressed }) => [
            styles.navIconBtn,
            {
              borderRadius: theme.radii.sm,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <AppIcon
            name="chevron-left"
            size={theme.icon.md}
            color={theme.colors.text}
          />
        </Pressable>

        <Pressable
          testID={`${testID}-toggle-month-year`}
          accessibilityRole="button"
          accessibilityLabel={`Chọn nhanh tháng và năm, hiện tại Tháng ${viewMonth} năm ${viewYear}`}
          onPress={() =>
            setViewMode(prev =>
              prev === 'calendar' ? 'monthYear' : 'calendar',
            )
          }
          style={({ pressed }) => [
            styles.monthYearButton,
            {
              borderRadius: theme.radii.pill,
              borderColor:
                viewMode === 'monthYear'
                  ? theme.colors.primaryBorder
                  : theme.colors.border,
              backgroundColor:
                viewMode === 'monthYear'
                  ? theme.colors.primarySoft
                  : theme.colors.surfaceSubtle,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.tabularNums,
              {
                color:
                  viewMode === 'monthYear'
                    ? theme.colors.primaryDark
                    : theme.colors.text,
                fontSize: theme.typography.label,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              },
            ]}
          >
            {`Tháng ${viewMonth} / ${viewYear}`}
          </Text>
        </Pressable>

        <Pressable
          testID={`${testID}-next-month`}
          accessibilityRole="button"
          accessibilityLabel="Tháng sau"
          onPress={handleNextMonth}
          style={({ pressed }) => [
            styles.navIconBtn,
            {
              borderRadius: theme.radii.sm,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <AppIcon
            name="chevron-right"
            size={theme.icon.md}
            color={theme.colors.text}
          />
        </Pressable>
      </View>

      {viewMode === 'calendar' ? (
        <View testID={`${testID}-calendar-grid`}>
          <View style={styles.weekRow}>
            {WEEKDAY_LABELS.map(dayLabel => (
              <View key={dayLabel} style={styles.weekCell}>
                <Text
                  style={{
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.small,
                    fontFamily: theme.typography.fontFamily.semibold,
                    fontWeight: theme.typography.fontWeight.semibold,
                  }}
                >
                  {dayLabel}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {calendarCells.map((dayNumber, idx) => {
              if (dayNumber === null) {
                return <View key={`empty-${idx}`} style={styles.dayCellSlot} />;
              }
              const ymd = buildYmd(viewYear, viewMonth, dayNumber);
              const isSelected = selectedYmd === ymd;
              const isToday = todayYmd === ymd;
              const isDayAllowed = isYmdWithinBounds(ymd, minDate, maxDate);

              return (
                <View key={ymd} style={styles.dayCellSlot}>
                  <Pressable
                    testID={`${testID}-day-${ymd}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Ngày ${dayNumber} tháng ${viewMonth} năm ${viewYear}`}
                    accessibilityState={{
                      selected: isSelected,
                      disabled: !isDayAllowed,
                    }}
                    disabled={!isDayAllowed}
                    onPress={() => handleCommitYmd(ymd)}
                    style={({ pressed }) => [
                      styles.dayCellBtn,
                      {
                        borderRadius: theme.radii.sm,
                        backgroundColor: isSelected
                          ? theme.colors.primary
                          : isToday
                          ? theme.colors.primarySoft
                          : 'transparent',
                        borderWidth: isToday && !isSelected ? 1 : 0,
                        borderColor: theme.colors.primaryBorder,
                        opacity: !isDayAllowed ? 0.35 : pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabularNums,
                        {
                          color: isSelected
                            ? theme.colors.onPrimary
                            : isToday
                            ? theme.colors.primaryDark
                            : theme.colors.text,
                          fontSize: theme.typography.label,
                          fontFamily: isSelected
                            ? theme.typography.fontFamily.bold
                            : theme.typography.fontFamily.medium,
                          fontWeight: isSelected
                            ? theme.typography.fontWeight.bold
                            : theme.typography.fontWeight.medium,
                        },
                      ]}
                    >
                      {dayNumber}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ) : (
        <View testID={`${testID}-month-year-panel`}>
          <View
            style={[
              styles.yearNavRow,
              { marginBottom: theme.spacing.sm, gap: theme.spacing.xs },
            ]}
          >
            <Pressable
              testID={`${testID}-prev-years`}
              accessibilityRole="button"
              accessibilityLabel="12 năm trước"
              onPress={() => setViewYear(prev => prev - 12)}
              style={[
                styles.yearNavBtn,
                {
                  borderRadius: theme.radii.sm,
                  borderColor: theme.colors.border,
                  backgroundColor: theme.colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.caption,
                    fontFamily: theme.typography.fontFamily.semibold,
                  },
                ]}
              >
                -12 năm
              </Text>
            </Pressable>
            <Text
              style={[
                styles.tabularNums,
                {
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.caption,
                  fontFamily: theme.typography.fontFamily.bold,
                },
              ]}
            >
              {`${yearOptions[0]} – ${yearOptions[yearOptions.length - 1]}`}
            </Text>
            <Pressable
              testID={`${testID}-next-years`}
              accessibilityRole="button"
              accessibilityLabel="12 năm sau"
              onPress={() => setViewYear(prev => prev + 12)}
              style={[
                styles.yearNavBtn,
                {
                  borderRadius: theme.radii.sm,
                  borderColor: theme.colors.border,
                  backgroundColor: theme.colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.caption,
                    fontFamily: theme.typography.fontFamily.semibold,
                  },
                ]}
              >
                +12 năm
              </Text>
            </Pressable>
          </View>

          <View style={[styles.quickGrid, { marginBottom: theme.spacing.sm }]}>
            {yearOptions.map(yearOption => {
              const selected = yearOption === viewYear;
              return (
                <View key={yearOption} style={styles.quickGridCol4}>
                  <Pressable
                    testID={`${testID}-year-${yearOption}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setViewYear(yearOption)}
                    style={[
                      styles.quickChip,
                      {
                        borderRadius: theme.radii.sm,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.primarySoft
                          : theme.colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabularNums,
                        {
                          color: selected
                            ? theme.colors.primaryDark
                            : theme.colors.text,
                          fontSize: theme.typography.caption,
                          fontFamily: selected
                            ? theme.typography.fontFamily.bold
                            : theme.typography.fontFamily.medium,
                        },
                      ]}
                    >
                      {yearOption}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <View style={styles.quickGrid}>
            {MONTH_LABELS.map((monthLabel, index) => {
              const monthNum = index + 1;
              const selected = monthNum === viewMonth;
              return (
                <View key={monthLabel} style={styles.quickGridCol4}>
                  <Pressable
                    testID={`${testID}-month-${monthNum}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setViewMonth(monthNum);
                      setViewMode('calendar');
                    }}
                    style={[
                      styles.quickChip,
                      {
                        borderRadius: theme.radii.sm,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.primary
                          : theme.colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected
                          ? theme.colors.onPrimary
                          : theme.colors.text,
                        fontSize: theme.typography.caption,
                        fontFamily: selected
                          ? theme.typography.fontFamily.bold
                          : theme.typography.fontFamily.medium,
                      }}
                    >
                      {monthLabel}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View
        style={[
          styles.footerRow,
          { marginTop: theme.spacing.md, gap: theme.spacing.sm },
        ]}
      >
        <LargeButton
          testID={`${testID}-today-btn`}
          label="Hôm nay"
          size="compact"
          variant="secondary"
          disabled={!isTodaySelectable}
          onPress={() => handleCommitYmd(todayYmd)}
          style={styles.footerButton}
        />
        {clearable && !required && value ? (
          <LargeButton
            testID={`${testID}-clear-btn`}
            label="Xóa"
            size="compact"
            variant="surface"
            onPress={() => {
              onChange('');
              onBlur?.();
              setIsOpen(false);
            }}
            style={styles.footerButton}
          />
        ) : null}
        <LargeButton
          testID={`${testID}-close-btn`}
          label="Đóng"
          size="compact"
          variant="surface"
          onPress={handleClose}
          style={styles.footerButton}
        />
      </View>
    </View>
  );

  return (
    <View style={[compact ? null : styles.container, containerStyle]}>
      {!compact ? (
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.label,
            lineHeight: theme.typography.lineHeight.label,
            fontFamily: theme.typography.fontFamily.semibold,
            fontWeight: theme.typography.fontWeight.semibold,
            marginBottom: theme.spacing.sm,
          }}
        >
          {displayLabel}
        </Text>
      ) : null}

      <View
        style={[
          styles.triggerWrapper,
          compact
            ? [styles.compactTriggerWrapper, { borderColor, backgroundColor }]
            : {
                minHeight: theme.touchTarget.button,
                borderWidth,
                borderColor,
                backgroundColor,
                borderRadius: theme.radii.input,
              },
        ]}
      >
        <DateTrigger
          testID={testID}
          value={value}
          onChangeText={onChange}
          disabled={!isInteractive}
          accessibilityRole="button"
          accessibilityLabel={
            accessibilityLabel ??
            `${label}${displayValue ? `: ${displayValue}` : ''}`
          }
          accessibilityHint={accessibilityHint ?? shownHelperText}
          accessibilityState={{ disabled: !isInteractive, expanded: isOpen }}
          onPress={handleOpen}
          style={({ pressed }) =>
            compact
              ? [
                  styles.compactTriggerPressable,
                  pressed && isInteractive ? styles.pressedCompact : null,
                ]
              : [
                  styles.triggerPressable,
                  {
                    minHeight: theme.touchTarget.button,
                    paddingHorizontal: theme.spacing.md,
                    paddingVertical: theme.spacing.smd,
                    opacity: pressed && isInteractive ? 0.8 : 1,
                  },
                ]
          }
        >
          <Text
            testID={`${testID}-display`}
            numberOfLines={1}
            style={[
              compact ? styles.compactTriggerText : styles.triggerText,
              styles.tabularNums,
              {
                color: !isInteractive
                  ? theme.colors.disabledText
                  : displayValue
                  ? theme.colors.text
                  : theme.colors.textPlaceholder,
                fontFamily: compact
                  ? theme.typography.fontFamily.medium
                  : theme.typography.fontFamily.regular,
              },
              !compact ? { fontSize: theme.typography.body } : null,
            ]}
          >
            {displayValue || shownPlaceholder}
          </Text>
          <AppIcon
            name="calendar"
            size={compact ? 14 : theme.icon.md}
            color={
              isInteractive
                ? iconColor ?? theme.colors.primary
                : theme.colors.disabledText
            }
          />
        </DateTrigger>
        {rightAccessory ? (
          <View
            style={[
              styles.rightAccessoryWrap,
              { paddingRight: theme.spacing.smd },
            ]}
          >
            {rightAccessory}
          </View>
        ) : null}
      </View>

      {hasError ? (
        <Text
          testID={`${testID}-error`}
          accessibilityRole="alert"
          style={{
            color: theme.colors.danger,
            fontSize: theme.typography.caption,
            lineHeight: theme.typography.lineHeight.caption,
            fontFamily: theme.typography.fontFamily.regular,
            marginTop: theme.spacing.xs,
          }}
        >
          {errorMessage}
        </Text>
      ) : shownHelperText ? (
        <Text
          testID={`${testID}-helper`}
          style={{
            color: theme.colors.textMuted,
            fontSize: theme.typography.caption,
            lineHeight: theme.typography.lineHeight.caption,
            fontFamily: theme.typography.fontFamily.regular,
            marginTop: theme.spacing.xs,
          }}
        >
          {shownHelperText}
        </Text>
      ) : null}

      {isOpen && isInline ? (
        <View
          testID={`${testID}-inline-panel`}
          style={[
            styles.inlinePanel,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.card,
              padding: theme.spacing.smd,
              marginTop: theme.spacing.sm,
            },
          ]}
        >
          {pickerBody}
        </View>
      ) : null}

      {isOpen && !isInline ? (
        <BottomSheetModal
          testID={`${testID}-sheet`}
          visible={isOpen}
          onClose={handleClose}
          title={label}
          subtitle="Chọn ngày trên lịch hoặc bấm vào tháng/năm để đổi nhanh"
        >
          {pickerBody}
        </BottomSheetModal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  compactTriggerWrapper: {
    minHeight: 32,
    borderWidth: 1,
    borderRadius: 8,
    flexShrink: 0,
    alignSelf: 'flex-start',
  },
  compactTriggerPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
  },
  compactTriggerText: {
    flexShrink: 0,
    fontSize: 12,
    lineHeight: 16,
  },
  pressedCompact: {
    opacity: 0.8,
  },
  triggerWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  triggerPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  triggerText: {
    flex: 1,
  },
  rightAccessoryWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  inlinePanel: {
    borderWidth: 1,
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navIconBtn: {
    minWidth: 44,
    minHeight: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthYearButton: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekCell: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 4,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellSlot: {
    width: '14.2857%',
    padding: 2,
  },
  dayCellBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  yearNavBtn: {
    minHeight: 40,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  quickGridCol4: {
    width: '25%',
    padding: 3,
  },
  quickChip: {
    minHeight: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  footerButton: {
    flex: 1,
  },
});
