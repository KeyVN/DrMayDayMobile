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

export type LargeButtonVariant = 'primary' | 'secondary' | 'danger' | 'outline';

export interface LargeButtonProps {
  label: string;
  onPress: () => void;
  variant?: LargeButtonVariant;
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
    };
  }

  const palettes: Record<LargeButtonVariant, VariantPalette> = {
    primary: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
      textColor: theme.colors.onPrimary,
    },
    secondary: {
      backgroundColor: theme.colors.secondary,
      borderColor: theme.colors.secondary,
      textColor: theme.colors.onSecondary,
    },
    danger: {
      backgroundColor: theme.colors.danger,
      borderColor: theme.colors.danger,
      textColor: theme.colors.onDanger,
    },
    outline: {
      backgroundColor: theme.colors.background,
      borderColor: theme.colors.primary,
      textColor: theme.colors.primary,
    },
  };

  return palettes[variant];
}

/**
 * Patient-friendly large touch-target button (>= 52dp height) with high contrast.
 */
export function LargeButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  testID,
  accessibilityLabel,
  style,
}: LargeButtonProps): React.JSX.Element {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const palette = getVariantPalette(variant, theme, isDisabled);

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
        {
          minHeight: theme.touchTarget.button,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
          opacity: pressed && !isDisabled ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          testID={testID ? `${testID}-spinner` : 'large-button-spinner'}
          size="small"
          color={palette.textColor}
          style={styles.spinner}
        />
      ) : null}
      <Text
        style={[
          styles.label,
          {
            color: palette.textColor,
            fontSize: theme.typography.button,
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
    borderWidth: 1.5,
  },
  spinner: {
    marginRight: 8,
  },
  label: {
    fontWeight: '700',
    textAlign: 'center',
  },
});
