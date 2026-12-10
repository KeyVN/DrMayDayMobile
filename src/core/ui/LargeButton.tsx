import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme, type ThemeTokens } from '../theme/ThemeProvider';

export type LargeButtonVariant =
  | 'primary'
  | 'secondary'
  | 'surface'
  | 'dark'
  | 'danger'
  | 'outline';
export type LargeButtonSize = 'default' | 'compact';

export interface LargeButtonProps {
  label: string;
  onPress: () => void;
  variant?: LargeButtonVariant;
  size?: LargeButtonSize;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

interface VariantPalette {
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  borderWidth: number;
}

function getVariantPalette(
  variant: LargeButtonVariant,
  theme: ThemeTokens,
  isDisabled: boolean,
): VariantPalette {
  if (isDisabled) {
    return {
      backgroundColor: theme.colors.disabledBackground,
      borderColor: theme.colors.border,
      textColor: theme.colors.disabledText,
      borderWidth: 1,
    };
  }

  const palettes: Record<LargeButtonVariant, VariantPalette> = {
    primary: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
      textColor: theme.colors.onPrimary,
      borderWidth: 0,
    },
    secondary: {
      backgroundColor: theme.colors.secondary,
      borderColor: theme.colors.secondary,
      textColor: theme.colors.onSecondary,
      borderWidth: 0,
    },
    dark: {
      backgroundColor: theme.colors.secondary,
      borderColor: theme.colors.secondary,
      textColor: theme.colors.onSecondary,
      borderWidth: 0,
    },
    surface: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      textColor: theme.colors.text,
      borderWidth: 1,
    },
    danger: {
      backgroundColor: theme.colors.danger,
      borderColor: theme.colors.danger,
      textColor: theme.colors.onDanger,
      borderWidth: 0,
    },
    outline: {
      backgroundColor: theme.colors.background,
      borderColor: theme.colors.primary,
      textColor: theme.colors.primary,
      borderWidth: 1,
    },
  };

  return palettes[variant];
}

/**
 * Warm Paper & Ink V3 touch-target button (>= 52dp default / >= 48dp compact)
 * with clinical contrast and subtle press feedback.
 */
export function LargeButton({
  label,
  onPress,
  variant = 'primary',
  size = 'default',
  loading = false,
  disabled = false,
  testID,
  accessibilityLabel,
  style,
}: LargeButtonProps): React.JSX.Element {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const palette = getVariantPalette(variant, theme, isDisabled);
  const minHeight =
    size === 'compact' ? theme.touchTarget.min : theme.touchTarget.button;
  const shadowStyle =
    variant === 'primary' && !isDisabled
      ? theme.shadows.cta
      : theme.shadows.none;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        shadowStyle,
        {
          minHeight,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderWidth: palette.borderWidth,
          borderRadius: theme.radii.button,
          paddingHorizontal:
            size === 'compact' ? theme.spacing.md : theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
          opacity: pressed && !isDisabled ? 0.9 : 1,
          transform: pressed && !isDisabled ? [{ scale: 0.985 }] : [],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          testID={testID ? `${testID}-spinner` : 'large-button-spinner'}
          size="small"
          color={palette.textColor}
          style={{ marginRight: theme.spacing.sm }}
        />
      ) : null}
      <Text
        style={[
          styles.label,
          {
            color: palette.textColor,
            fontSize: theme.typography.button,
            lineHeight: theme.typography.lineHeight.button,
            fontFamily: theme.typography.fontFamily.bold,
            fontWeight: theme.typography.fontWeight.bold,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
