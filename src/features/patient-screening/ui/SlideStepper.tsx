import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SLIDE_COLORS, SLIDE_METRICS, SLIDE_TYPOGRAPHY } from './slideTokens';

export interface SlideStepperProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  label?: string;
  onChange: (next: number) => void;
  disabled?: boolean;
  testID?: string;
}

/**
 * Slide 10 B.2 flat stepper control: [−] [value unit] [+]
 * All interactive buttons meet >= 52px touch target height and width.
 */
export function SlideStepper({
  value,
  min = 0,
  max = 999,
  step = 1,
  unit,
  label,
  onChange,
  disabled = false,
  testID,
}: SlideStepperProps): React.JSX.Element {
  const canDecrement = !disabled && value > min;
  const canIncrement = !disabled && value < max;

  const handleDecrement = () => {
    if (!canDecrement) {
      return;
    }
    onChange(Math.max(min, value - step));
  };

  const handleIncrement = () => {
    if (!canIncrement) {
      return;
    }
    onChange(Math.min(max, value + step));
  };

  return (
    <View testID={testID} style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable
          testID={testID ? `${testID}-decrement` : undefined}
          accessibilityRole="button"
          accessibilityLabel={label ? `Giảm ${label}` : 'Giảm'}
          accessibilityState={{ disabled: !canDecrement }}
          disabled={!canDecrement}
          onPress={handleDecrement}
          style={({ pressed }) => [
            styles.stepButton,
            !canDecrement ? styles.stepButtonDisabled : null,
            pressed && canDecrement ? styles.pressed : null,
          ]}
        >
          <Text
            style={[
              styles.stepSymbol,
              !canDecrement ? styles.stepSymbolDisabled : null,
            ]}
          >
            −
          </Text>
        </Pressable>

        <View
          testID={testID ? `${testID}-value` : undefined}
          style={[styles.valueBox, disabled ? styles.valueBoxDisabled : null]}
        >
          <Text style={styles.valueText}>{value}</Text>
          {unit ? <Text style={styles.unitText}>{unit}</Text> : null}
        </View>

        <Pressable
          testID={testID ? `${testID}-increment` : undefined}
          accessibilityRole="button"
          accessibilityLabel={label ? `Tăng ${label}` : 'Tăng'}
          accessibilityState={{ disabled: !canIncrement }}
          disabled={!canIncrement}
          onPress={handleIncrement}
          style={({ pressed }) => [
            styles.stepButton,
            !canIncrement ? styles.stepButtonDisabled : null,
            pressed && canIncrement ? styles.pressed : null,
          ]}
        >
          <Text
            style={[
              styles.stepSymbol,
              !canIncrement ? styles.stepSymbolDisabled : null,
            ]}
          >
            +
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  label: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.optionLabel.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionLabel.lineHeight,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepButton: {
    width: SLIDE_METRICS.touchMin,
    height: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonDisabled: {
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    borderColor: SLIDE_COLORS.border,
  },
  pressed: {
    opacity: 0.8,
  },
  stepSymbol: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 22,
    lineHeight: 24,
  },
  stepSymbolDisabled: {
    color: SLIDE_COLORS.textDisabled,
  },
  valueBox: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.surface,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  valueBoxDisabled: {
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
  },
  valueText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.stepperValue.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.stepperValue.lineHeight,
    fontVariant: ['tabular-nums'],
  },
  unitText: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
});
