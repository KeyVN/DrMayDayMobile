import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type FocusEvent,
  type BlurEvent,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export interface FormFieldProps extends TextInputProps {
  label: string;
  required?: boolean;
  helperText?: string;
  errorMessage?: string | null;
  rightAccessory?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Accessible form input field with label, focus ring, placeholder distinction,
 * optional right accessory, and clear error feedback.
 */
export function FormField({
  label,
  required = false,
  helperText,
  errorMessage,
  rightAccessory,
  containerStyle,
  style,
  editable = true,
  testID,
  accessibilityLabel,
  accessibilityHint,
  onFocus,
  onBlur,
  ...inputProps
}: FormFieldProps): React.JSX.Element {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(errorMessage);
  const displayLabel = required ? `${label} *` : label;

  const borderColor = hasError
    ? theme.colors.danger
    : isFocused
    ? theme.colors.primary
    : theme.colors.border;
  const borderWidth = hasError || isFocused ? 1.5 : 1;
  const backgroundColor = editable
    ? theme.colors.inputBackground
    : theme.colors.disabledBackground;

  const handleFocus = (event: FocusEvent) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: BlurEvent) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const textInputElement = (
    <TextInput
      {...inputProps}
      testID={testID}
      editable={editable}
      onFocus={handleFocus}
      onBlur={handleBlur}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint ?? helperText}
      placeholderTextColor={theme.colors.textPlaceholder}
      style={[
        rightAccessory ? styles.inputWithAccessory : styles.input,
        {
          minHeight: theme.touchTarget.min,
          color: editable ? theme.colors.text : theme.colors.disabledText,
          fontSize: theme.typography.body,
          paddingVertical: theme.spacing.smd,
          ...(rightAccessory
            ? { paddingLeft: theme.spacing.md, paddingRight: theme.spacing.sm }
            : {
                borderWidth,
                borderColor,
                backgroundColor,
                borderRadius: theme.radii.md,
                paddingHorizontal: theme.spacing.md,
              }),
        },
        style,
      ]}
    />
  );

  return (
    <View style={[styles.container, containerStyle]}>
      <Text
        style={{
          color: theme.colors.text,
          fontSize: theme.typography.label,
          lineHeight: theme.typography.lineHeight.label,
          fontWeight: theme.typography.fontWeight.medium,
          marginBottom: theme.spacing.sm,
        }}
      >
        {displayLabel}
      </Text>

      {rightAccessory ? (
        <View
          style={[
            styles.inputWrapper,
            {
              minHeight: theme.touchTarget.min,
              borderWidth,
              borderColor,
              backgroundColor,
              borderRadius: theme.radii.md,
              paddingRight: theme.spacing.sm,
            },
          ]}
        >
          {textInputElement}
          <View style={styles.accessory}>{rightAccessory}</View>
        </View>
      ) : (
        textInputElement
      )}

      {hasError ? (
        <Text
          testID={testID ? `${testID}-error` : 'form-field-error'}
          accessibilityRole="alert"
          style={{
            color: theme.colors.danger,
            fontSize: theme.typography.caption,
            lineHeight: theme.typography.lineHeight.caption,
            marginTop: theme.spacing.xs,
          }}
        >
          {errorMessage}
        </Text>
      ) : helperText ? (
        <Text
          testID={testID ? `${testID}-helper` : 'form-field-helper'}
          style={{
            color: theme.colors.textMuted,
            fontSize: theme.typography.caption,
            lineHeight: theme.typography.lineHeight.caption,
            marginTop: theme.spacing.xs,
          }}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  input: {},
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputWithAccessory: {
    flex: 1,
  },
  accessory: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
