import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme, type ThemeTokens } from '../theme/ThemeProvider';
import { AppIcon, type AppIconName } from './AppIcon';

export type AlertBoxTone =
  | 'danger'
  | 'red'
  | 'warn'
  | 'warning'
  | 'info'
  | 'success';

export interface AlertBoxProps {
  message: string;
  title?: string;
  tone?: AlertBoxTone;
  icon?: AppIconName;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

interface AlertPalette {
  bg: string;
  border: string;
  text: string;
  iconColor: string;
  defaultIcon: AppIconName;
}

function getAlertPalette(tone: AlertBoxTone, theme: ThemeTokens): AlertPalette {
  const map: Record<AlertBoxTone, AlertPalette> = {
    danger: {
      bg: theme.colors.dangerSurface,
      border: theme.colors.dangerBorder,
      text: theme.colors.dangerText,
      iconColor: theme.colors.danger,
      defaultIcon: 'alert-circle',
    },
    red: {
      bg: theme.colors.dangerSurface,
      border: theme.colors.dangerBorder,
      text: theme.colors.dangerText,
      iconColor: theme.colors.danger,
      defaultIcon: 'alert-circle',
    },
    warn: {
      bg: theme.colors.warningSurface,
      border: theme.colors.warningBorder,
      text: theme.colors.warningText,
      iconColor: theme.colors.warning,
      defaultIcon: 'shield-alert',
    },
    warning: {
      bg: theme.colors.warningSurface,
      border: theme.colors.warningBorder,
      text: theme.colors.warningText,
      iconColor: theme.colors.warning,
      defaultIcon: 'shield-alert',
    },
    info: {
      bg: theme.colors.primarySoft,
      border: theme.colors.infoTealBorder,
      text: theme.colors.infoTealText,
      iconColor: theme.colors.primary,
      defaultIcon: 'alert-circle',
    },
    success: {
      bg: theme.colors.successSurface,
      border: theme.colors.successBorder,
      text: theme.colors.success,
      iconColor: theme.colors.success,
      defaultIcon: 'check-circle',
    },
  };
  return map[tone];
}

/**
 * Clinical callout / alert box matching V3 `.alert` variants.
 */
export function AlertBox({
  message,
  title,
  tone = 'info',
  icon,
  testID,
  style,
}: AlertBoxProps): React.JSX.Element {
  const theme = useTheme();
  const palette = getAlertPalette(tone, theme);

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      style={[
        styles.container,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: theme.radii.button,
          gap: theme.spacing.sm,
        },
        style,
      ]}
    >
      <View style={styles.iconWrap}>
        <AppIcon
          name={icon ?? palette.defaultIcon}
          size={18}
          color={palette.iconColor}
        />
      </View>
      <View style={styles.body}>
        {title ? (
          <Text
            style={[
              styles.title,
              {
                color: palette.text,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              },
            ]}
          >
            {title}
          </Text>
        ) : null}
        <Text
          style={[
            styles.message,
            {
              color: palette.text,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    padding: 13,
  },
  iconWrap: {
    marginTop: 1,
  },
  body: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 2,
  },
  message: {
    fontSize: 13,
    lineHeight: 19,
  },
});
