import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppIcon } from './AppIcon';

export interface SuccessBannerProps {
  message?: string | null;
  title?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Accessible inline success banner with crisp clipped left accent stripe.
 */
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
          borderRadius: theme.radii.button,
          padding: theme.spacing.md,
          paddingLeft: theme.spacing.md + 3,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.accentBar, { backgroundColor: theme.colors.success }]}
      />
      <View style={[styles.titleRow, { marginBottom: theme.spacing.xs }]}>
        <AppIcon name="check-circle" size={18} color={theme.colors.success} />
        <Text
          style={[
            styles.titleText,
            {
              color: theme.colors.success,
              fontSize: theme.typography.label,
              lineHeight: theme.typography.lineHeight.label,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          {title}
        </Text>
      </View>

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
    overflow: 'hidden',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    flex: 1,
  },
});
