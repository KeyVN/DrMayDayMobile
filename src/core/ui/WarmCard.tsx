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
  onPress,
  disabled = false,
  accessibilityLabel,
  testID,
  style,
}: WarmCardProps): React.JSX.Element {
  const theme = useTheme();
  const baseStyle = getCardStyle(variant, theme);

  const heroOrb =
    variant === 'hero' ? (
      <View pointerEvents="none" style={styles.heroOrb} />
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
          { minHeight: theme.touchTarget.min },
          pressed && !disabled ? styles.pressed : null,
          style,
        ]}
      >
        {heroOrb}
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[baseStyle, style]}>
      {heroOrb}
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
  pressed: {
    opacity: 0.92,
  },
});
