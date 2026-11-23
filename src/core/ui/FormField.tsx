import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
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
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Accessible form input field with label, helper text, and clear error feedback.
 */
export function FormField({
  label,
  required = false,
  helperText,
  errorMessage,
  containerStyle,
  style,
  editable = true,
  testID,
  accessibilityLabel,
  accessibilityHint,
  ...inputProps
}: FormFieldProps): React.JSX.Element {
  const theme = useTheme();
  const hasError = Boolean(errorMessage);
  const displayLabel = required ? `${label} *` : label;

  return (
    <View style={[styles.container, containerStyle]}>
      <Text
        style={[
          styles.label,
          {
            color: theme.colors.text,
            fontSize: theme.typography.label,
            marginBottom: theme.spacing.xs,
          },
        ]}
      >
        {displayLabel}
      </Text>

      <TextInput
        {...inputProps}
        testID={testID}
        editable={editable}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint ?? helperText}
        placeholderTextColor={theme.colors.textMuted}
        style={[
          styles.input,
          {
            minHeight: theme.touchTarget.min,
            borderColor: hasError ? theme.colors.danger : theme.colors.border,
            backgroundColor: editable
              ? theme.colors.inputBackground
              : theme.colors.disabledBackground,
            color: editable ? theme.colors.text : theme.colors.disabledText,
            borderRadius: theme.radii.md,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
            fontSize: theme.typography.body,
          },
          style,
        ]}
      />

      {hasError ? (
        <Text
          testID={testID ? `${testID}-error` : 'form-field-error'}
          accessibilityRole="alert"
          style={[
            styles.feedback,
            {
              color: theme.colors.danger,
              fontSize: theme.typography.caption,
              marginTop: theme.spacing.xs,
            },
          ]}
        >
          {errorMessage}
        </Text>
      ) : helperText ? (
        <Text
          testID={testID ? `${testID}-helper` : 'form-field-helper'}
          style={[
            styles.feedback,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
              marginTop: theme.spacing.xs,
            },
          ]}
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
  label: {
    fontWeight: '600',
  },
  input: {
    borderWidth: 1.5,
  },
  feedback: {
    lineHeight: 18,
  },
});
