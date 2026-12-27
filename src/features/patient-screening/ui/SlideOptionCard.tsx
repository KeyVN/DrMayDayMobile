import React, { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { AppIcon } from '../../../core/ui/AppIcon';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  type SlideTone,
} from './slideTokens';

export interface SlideOptionCardProps {
  label: string;
  description?: string;
  selected: boolean;
  mode?: 'single' | 'multiple';
  tone?: SlideTone;
  dangerHighlight?: boolean;
  disabled?: boolean;
  hideIndicator?: boolean;
  trailing?: ReactNode;
  onPress: () => void;
  testID?: string;
}

const CARD_SELECTED_STYLES: Record<SlideTone, ViewStyle> = {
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

const CHECKBOX_SELECTED_STYLES: Record<SlideTone, ViewStyle> = {
  danger: {
    borderColor: SLIDE_COLORS.danger,
    backgroundColor: SLIDE_COLORS.danger,
  },
  teal: {
    borderColor: SLIDE_COLORS.teal,
    backgroundColor: SLIDE_COLORS.teal,
  },
  ink: {
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.ink,
  },
};

const RADIO_SELECTED_STYLES: Record<SlideTone, ViewStyle> = {
  danger: {
    borderColor: SLIDE_COLORS.danger,
    backgroundColor: SLIDE_COLORS.surface,
  },
  teal: {
    borderColor: SLIDE_COLORS.teal,
    backgroundColor: SLIDE_COLORS.surface,
  },
  ink: {
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.surface,
  },
};

const RADIO_DOT_STYLES: Record<SlideTone, ViewStyle> = {
  danger: { backgroundColor: SLIDE_COLORS.danger },
  teal: { backgroundColor: SLIDE_COLORS.teal },
  ink: { backgroundColor: SLIDE_COLORS.ink },
};

/**
 * Slide 17 flat option card:
 * - Touch target >= 52px
 * - 1.5px selected border with soft tint fill
 * - 0 shadows and 0 decorative icons
 */
export function SlideOptionCard({
  label,
  description,
  selected,
  mode = 'single',
  tone = 'teal',
  dangerHighlight = false,
  disabled = false,
  hideIndicator = false,
  trailing,
  onPress,
  testID,
}: SlideOptionCardProps): React.JSX.Element {
  const effectiveTone: SlideTone = dangerHighlight ? 'danger' : tone;
  const isMultiple = mode === 'multiple';

  return (
    <Pressable
      testID={testID}
      accessibilityRole={isMultiple ? 'checkbox' : 'radio'}
      accessibilityState={{
        checked: selected,
        selected,
        disabled,
      }}
      accessibilityLabel={description ? `${label}. ${description}` : label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected ? CARD_SELECTED_STYLES[effectiveTone] : styles.cardUnselected,
        disabled ? styles.cardDisabled : null,
        pressed && !disabled ? styles.cardPressed : null,
      ]}
    >
      {!hideIndicator ? (
        <View
          style={[
            isMultiple ? styles.checkbox : styles.radio,
            selected
              ? isMultiple
                ? CHECKBOX_SELECTED_STYLES[effectiveTone]
                : RADIO_SELECTED_STYLES[effectiveTone]
              : styles.indicatorUnselected,
          ]}
        >
          {selected && isMultiple ? (
            <AppIcon
              name="check"
              size={14}
              color={SLIDE_COLORS.onSolid}
              strokeWidth={2.5}
            />
          ) : null}
          {selected && !isMultiple ? (
            <View style={[styles.radioDot, RADIO_DOT_STYLES[effectiveTone]]} />
          ) : null}
        </View>
      ) : null}

      <View style={styles.textCol}>
        <Text
          style={[
            styles.label,
            selected ? styles.labelSelected : styles.labelUnselected,
            selected && dangerHighlight ? styles.labelDanger : null,
          ]}
        >
          {label}
        </Text>
        {description ? (
          <Text style={styles.description}>{description}</Text>
        ) : null}
      </View>

      {trailing ? <View style={styles.trailingWrap}>{trailing}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  cardUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  cardDisabled: {
    opacity: 0.55,
  },
  cardPressed: {
    opacity: 0.88,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: SLIDE_METRICS.radiusCheckbox,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: SLIDE_METRICS.radiusRadio,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorUnselected: {
    borderColor: SLIDE_COLORS.checkboxBorder,
    backgroundColor: SLIDE_COLORS.surface,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  textCol: {
    flex: 1,
  },
  label: {
    fontSize: SLIDE_TYPOGRAPHY.optionLabel.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionLabel.lineHeight,
  },
  labelSelected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  labelUnselected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  labelDanger: {
    color: SLIDE_COLORS.dangerText,
  },
  description: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.optionDescription.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionDescription.lineHeight,
    marginTop: 2,
  },
  trailingWrap: {
    marginLeft: 4,
  },
});
