import React from 'react';
import { Pressable, StyleSheet, Text, type TextStyle, type ViewStyle } from 'react-native';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  type SlideTone,
} from './slideTokens';

export interface SlideDashedButtonProps {
  label: string;
  subtitle?: string;
  tone?: SlideTone;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

const TONE_BORDER_STYLES: Record<SlideTone, ViewStyle> = {
  danger: { borderColor: SLIDE_COLORS.dangerBorder },
  teal: { borderColor: SLIDE_COLORS.tealBorder },
  ink: { borderColor: SLIDE_COLORS.inkBorder },
};

const TONE_LABEL_STYLES: Record<SlideTone, TextStyle> = {
  danger: { color: SLIDE_COLORS.danger },
  teal: { color: SLIDE_COLORS.tealDark },
  ink: { color: SLIDE_COLORS.ink },
};

export function SlideDashedButton({
  label,
  subtitle,
  tone = 'teal',
  onPress,
  disabled = false,
  testID,
}: SlideDashedButtonProps): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={subtitle ? `${label}. ${subtitle}` : label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        TONE_BORDER_STYLES[tone],
        disabled ? styles.disabled : null,
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
      <Text style={[styles.label, TONE_LABEL_STYLES[tone]]}>{label}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.84,
  },
  label: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.optionLabel.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionLabel.lineHeight,
    textAlign: 'center',
  },
  subtitle: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 2,
  },
});
