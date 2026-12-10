import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
  testID?: string;
}

export type SegmentedControlVariant = 'grid' | 'tabs';

export interface SegmentedControlProps<T extends string = string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: SegmentedControlVariant;
  columns?: 2 | 3;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * V3 segmented option selector (`grid` >= 52dp clinical options, `tabs` >= 48dp tab bar).
 */
export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  variant = 'grid',
  disabled = false,
  testID,
  style,
}: SegmentedControlProps<T>): React.JSX.Element {
  const theme = useTheme();
  const isTabs = variant === 'tabs';

  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      style={[
        isTabs
          ? [
              styles.tabsContainer,
              {
                backgroundColor: theme.colors.surfaceSubtle,
                borderRadius: 14,
                padding: theme.spacing.xs,
                gap: theme.spacing.xs,
              },
            ]
          : [styles.gridContainer, { gap: 7 }],
        style,
      ]}
    >
      {options.map(option => {
        const isSelected = option.value === value;
        const isOptionDisabled = disabled || Boolean(option.disabled);

        if (isTabs) {
          return (
            <Pressable
              key={option.value}
              testID={option.testID}
              disabled={isOptionDisabled}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{
                checked: isSelected,
                disabled: isOptionDisabled,
              }}
              style={({ pressed }) => [
                styles.optionBase,
                isSelected ? theme.shadows.sm : null,
                {
                  minHeight: theme.touchTarget.min,
                  backgroundColor: isSelected
                    ? theme.colors.surface
                    : 'transparent',
                  borderRadius: 11,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: 10,
                  opacity: pressed && !isOptionDisabled ? 0.85 : 1,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.optionText,
                  {
                    color: isOptionDisabled
                      ? theme.colors.disabledText
                      : isSelected
                      ? theme.colors.text
                      : theme.colors.textMuted,
                    fontSize: theme.typography.small,
                    fontFamily: isSelected
                      ? theme.typography.fontFamily.bold
                      : theme.typography.fontFamily.medium,
                    fontWeight: isSelected
                      ? theme.typography.fontWeight.bold
                      : theme.typography.fontWeight.medium,
                  },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        }

        return (
          <Pressable
            key={option.value}
            testID={option.testID}
            disabled={isOptionDisabled}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{
              checked: isSelected,
              disabled: isOptionDisabled,
            }}
            style={({ pressed }) => [
              styles.optionBase,
              styles.gridOption,
              {
                minHeight: theme.touchTarget.button,
                borderColor: isSelected
                  ? theme.colors.primary
                  : theme.colors.border,
                backgroundColor: isOptionDisabled
                  ? theme.colors.disabledBackground
                  : isSelected
                  ? theme.colors.primarySoft
                  : theme.colors.surface,
                borderRadius: theme.radii.md,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: 10,
                opacity: pressed && !isOptionDisabled ? 0.88 : 1,
              },
            ]}
          >
            <Text
              numberOfLines={2}
              style={[
                styles.optionText,
                {
                  color: isOptionDisabled
                    ? theme.colors.disabledText
                    : isSelected
                    ? theme.colors.primary
                    : theme.colors.text,
                  fontSize: theme.typography.caption,
                  fontFamily: isSelected
                    ? theme.typography.fontFamily.bold
                    : theme.typography.fontFamily.medium,
                  fontWeight: isSelected
                    ? theme.typography.fontWeight.bold
                    : theme.typography.fontWeight.medium,
                },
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
  gridContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  optionBase: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridOption: {
    borderWidth: 1,
  },
  optionText: {
    textAlign: 'center',
  },
});
