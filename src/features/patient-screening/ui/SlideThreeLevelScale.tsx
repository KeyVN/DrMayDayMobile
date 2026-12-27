import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  type SlideTone,
} from './slideTokens';

export interface SlideThreeLevelOption {
  value: string;
  label: string;
}

export interface SlideThreeLevelScaleProps {
  options: ReadonlyArray<SlideThreeLevelOption>;
  value: string | null | undefined;
  tone?: SlideTone;
  onChange: (value: string) => void;
  disabled?: boolean;
  testID?: string;
}

const OPTION_SELECTED_STYLES: Record<SlideTone, ViewStyle> = {
  danger: {
    backgroundColor: SLIDE_COLORS.dangerSoft,
    borderColor: SLIDE_COLORS.danger,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  teal: {
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  ink: {
    backgroundColor: SLIDE_COLORS.inkSoft,
    borderColor: SLIDE_COLORS.ink,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
};

const LABEL_SELECTED_STYLES: Record<SlideTone, TextStyle> = {
  danger: { color: SLIDE_COLORS.dangerText },
  teal: { color: SLIDE_COLORS.tealDark },
  ink: { color: SLIDE_COLORS.ink },
};

/**
 * Slide 17 flat horizontal 3-level segmented selector (e.g. Mới | Tăng nặng | Không đổi).
 */
export function SlideThreeLevelScale({
  options,
  value,
  tone = 'teal',
  onChange,
  disabled = false,
  testID,
}: SlideThreeLevelScaleProps): React.JSX.Element {
  return (
    <View testID={testID} accessibilityRole="radiogroup" style={styles.row}>
      {options.map(option => {
        const isSelected = value === option.value;

        return (
          <Pressable
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            accessibilityRole="radio"
            accessibilityState={{
              checked: isSelected,
              selected: isSelected,
              disabled,
            }}
            accessibilityLabel={option.label}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.option,
              isSelected
                ? OPTION_SELECTED_STYLES[tone]
                : styles.optionUnselected,
              disabled ? styles.optionDisabled : null,
              pressed && !disabled ? styles.optionPressed : null,
            ]}
          >
            <Text
              numberOfLines={2}
              style={[
                styles.label,
                isSelected
                  ? [styles.labelSelected, LABEL_SELECTED_STYLES[tone]]
                  : styles.labelUnselected,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  option: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  optionDisabled: {
    opacity: 0.55,
  },
  optionPressed: {
    opacity: 0.88,
  },
  label: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 19,
  },
  labelSelected: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  labelUnselected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
});
