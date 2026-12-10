import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export interface SuccessBannerProps {
  message?: string | null;
  title?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function SuccessBanner({
  message,
  title = 'Thành công',
  testID = 'success-banner',
  style,
}: SuccessBannerProps): React.JSX.Element | null {
  const theme = useTheme();

  if (!message) {
    return null;
  }

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.successSurface,
          borderColor: theme.colors.successBorder,
          borderLeftColor: theme.colors.success,
          borderRadius: theme.radii.button,
          padding: theme.spacing.md,
        },
        style,
      ]}
    >
      <Text
        style={{
          color: theme.colors.success,
          fontSize: theme.typography.label,
          lineHeight: theme.typography.lineHeight.label,
          fontFamily: theme.typography.fontFamily.semibold,
          fontWeight: theme.typography.fontWeight.semibold,
          marginBottom: theme.spacing.xs,
        }}
      >
        ✓ {title}
      </Text>
      <Text
        style={{
          color: theme.colors.text,
          fontSize: theme.typography.body,
          lineHeight: theme.typography.lineHeight.body,
          fontFamily: theme.typography.fontFamily.regular,
        }}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderLeftWidth: 4,
  },
});
