import React, { useContext, useRef, useState } from 'react';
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
import { KeyboardScrollContext } from './useKeyboardAvoidance';

export interface FormFieldProps extends TextInputProps {
  label: string;
  required?: boolean;
  helperText?: string;
  errorMessage?: string | null;
  rightAccessory?: React.ReactNode;
  unitLabel?: string;
  prefillBadge?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Accessible Warm Paper & Ink V3 form input field with label, optional prefill badge,
 * optional unit suffix, focus ring, placeholder distinction, and error feedback.
 */
export function FormField({
  label,
  required = false,
  helperText,
  errorMessage,
  rightAccessory,
  unitLabel,
  prefillBadge,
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
  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const keyboardScroll = useContext(KeyboardScrollContext);
  const hasError = Boolean(errorMessage);
  const displayLabel = required ? `${label} *` : label;
  const hasWrapperAccessory = Boolean(rightAccessory || unitLabel);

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
    keyboardScroll.registerFocusedNode(inputRef.current);
    onFocus?.(event);
  };

  const handleBlur = (event: BlurEvent) => {
    setIsFocused(false);
    keyboardScroll.unregisterFocusedNode(inputRef.current);
    onBlur?.(event);
  };

  const textInputElement = (
    <TextInput
      {...inputProps}
      ref={inputRef}
      testID={testID}
      editable={editable}
      onFocus={handleFocus}
      onBlur={handleBlur}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint ?? helperText}
      placeholderTextColor={theme.colors.textPlaceholder}
      style={[
        hasWrapperAccessory ? styles.inputWithAccessory : styles.input,
        {
          minHeight: theme.touchTarget.button,
          color: editable ? theme.colors.text : theme.colors.disabledText,
          fontSize: theme.typography.body,
          fontFamily: theme.typography.fontFamily.regular,
          paddingVertical: theme.spacing.smd,
          ...(hasWrapperAccessory
            ? { paddingLeft: theme.spacing.md, paddingRight: theme.spacing.sm }
            : {
                borderWidth,
                borderColor,
                backgroundColor,
                borderRadius: theme.radii.input,
                paddingHorizontal: theme.spacing.md,
              }),
        },
        style,
      ]}
    />
  );

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={[styles.labelRow, { marginBottom: theme.spacing.sm }]}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.label,
            lineHeight: theme.typography.lineHeight.label,
            fontFamily: theme.typography.fontFamily.semibold,
            fontWeight: theme.typography.fontWeight.semibold,
          }}
        >
          {displayLabel}
        </Text>
        {prefillBadge ? (
          <View
            style={[
              styles.prefillBadge,
              {
                backgroundColor: theme.colors.primarySoft,
                borderRadius: theme.radii.xs + theme.radii.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.prefillText,
                {
                  color: theme.colors.primary,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontWeight: theme.typography.fontWeight.bold,
                },
              ]}
            >
              {prefillBadge}
            </Text>
          </View>
        ) : null}
      </View>

      {hasWrapperAccessory ? (
        <View
          style={[
            styles.inputWrapper,
            {
              minHeight: theme.touchTarget.button,
              borderWidth,
              borderColor,
              backgroundColor,
              borderRadius: theme.radii.input,
              paddingRight: theme.spacing.smd,
            },
          ]}
        >
          {textInputElement}
          {unitLabel ? (
            <Text
              style={{
                color: theme.colors.textMuted,
                fontSize: theme.typography.small,
                fontFamily: theme.typography.fontFamily.medium,
                marginLeft: theme.spacing.xs,
              }}
            >
              {unitLabel}
            </Text>
          ) : null}
          {rightAccessory ? (
            <View style={styles.accessory}>{rightAccessory}</View>
          ) : null}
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
            fontFamily: theme.typography.fontFamily.regular,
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
            fontFamily: theme.typography.fontFamily.regular,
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
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  prefillBadge: {
    alignSelf: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    marginLeft: 6,
  },
  prefillText: {
    fontSize: 11,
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
    marginLeft: 4,
  },
});
