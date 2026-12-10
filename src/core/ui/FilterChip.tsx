import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export type FilterChipTone = 'ink' | 'teal';

export interface FilterChipProps {
  label: string;
  selected?: boolean;
  tone?: FilterChipTone;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Interactive filter / multi-select chip with >= 48dp touch target.
 */
export function FilterChip({
  label,
  selected = false,
  tone = 'ink',
  onPress,
  disabled = false,
  testID,
  accessibilityLabel,
  style,
}: FilterChipProps): React.JSX.Element {
  const theme = useTheme();

  let backgroundColor = theme.colors.surface;
  let borderColor = theme.colors.border;
  let textColor = theme.colors.text;

  if (disabled) {
    backgroundColor = theme.colors.disabledBackground;
    borderColor = theme.colors.border;
    textColor = theme.colors.disabledText;
  } else if (selected) {
    if (tone === 'teal') {
      backgroundColor = theme.colors.primarySoft;
      borderColor = theme.colors.primaryBorder;
      textColor = theme.colors.primary;
    } else {
      backgroundColor = theme.colors.secondary;
      borderColor = theme.colors.secondary;
      textColor = theme.colors.onSecondary;
    }
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: theme.touchTarget.min,
          backgroundColor,
          borderColor,
          borderRadius: theme.radii.pill,
          paddingHorizontal: 14,
          paddingVertical: 10,
          opacity: pressed && !disabled ? 0.88 : 1,
        },
        style,
      ]}
    >
      <Text
        numberOfLines={1}
        style={{
          color: textColor,
          fontSize: theme.typography.caption,
          fontFamily: selected
            ? theme.typography.fontFamily.bold
            : theme.typography.fontFamily.medium,
          fontWeight: selected
            ? theme.typography.fontWeight.bold
            : theme.typography.fontWeight.medium,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
