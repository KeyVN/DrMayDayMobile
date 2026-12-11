import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme, type ThemeTokens } from '../theme/ThemeProvider';

export type WarmCardVariant = 'default' | 'hero' | 'subtle' | 'summary';

export interface WarmCardProps {
  children: React.ReactNode;
  variant?: WarmCardVariant;
  accentColor?: string;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

function getCardStyle(variant: WarmCardVariant, theme: ThemeTokens): ViewStyle {
  switch (variant) {
    case 'hero':
      return {
        backgroundColor: theme.colors.secondary,
        borderColor: theme.colors.secondary,
        borderWidth: 0,
        borderRadius: theme.radii.hero,
        padding: theme.spacing.mlg,
        overflow: 'hidden',
      };
    case 'subtle':
      return {
        backgroundColor: theme.colors.surfaceSubtle,
        borderColor: theme.colors.border,
        borderWidth: 1,
        borderRadius: theme.radii.card,
        padding: 15,
      };
    case 'summary':
      return {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.infoTealBorder,
        borderWidth: 1,
        borderRadius: theme.radii.lg,
        padding: 13,
      };
    case 'default':
    default:
      return {
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.border,
        borderWidth: 1,
        borderRadius: theme.radii.card,
        padding: 15,
      };
  }
}

/**
 * Warm Paper & Ink V3 card surface (`default`, `hero`, `subtle`, `summary`).
 */
export function WarmCard({
  children,
  variant = 'default',
  accentColor,
  onPress,
  disabled = false,
  accessibilityLabel,
  testID,
  style,
}: WarmCardProps): React.JSX.Element {
  const theme = useTheme();
  const baseStyle = getCardStyle(variant, theme);
  const accentContainerStyle: ViewStyle | null = accentColor
    ? {
        overflow: 'hidden',
        paddingLeft:
          variant === 'hero'
            ? theme.spacing.mlg
            : variant === 'summary'
            ? 16
            : 18,
      }
    : null;

  const heroOrb =
    variant === 'hero' ? (
      <View pointerEvents="none" style={styles.heroOrb} />
    ) : null;

  const accentBar = accentColor ? (
    <View
      pointerEvents="none"
      testID={testID ? `${testID}-accent` : undefined}
      style={[styles.accentBar, { backgroundColor: accentColor }]}
    />
  ) : null;

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          baseStyle,
          accentContainerStyle,
          { minHeight: theme.touchTarget.min },
          pressed && !disabled ? styles.pressed : null,
          style,
        ]}
      >
        {heroOrb}
        {accentBar}
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[baseStyle, accentContainerStyle, style]}>
      {heroOrb}
      {accentBar}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  heroOrb: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    right: -55,
    top: -60,
    backgroundColor: 'rgba(31, 125, 134, 0.35)',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  pressed: {
    opacity: 0.92,
  },
});
