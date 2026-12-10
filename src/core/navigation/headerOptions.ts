import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { ThemeTokens } from '../theme/tokens';

/**
 * Shared Native Stack header styling for Warm Paper & Ink V3 clinical screens.
 */
export function createClinicalHeaderOptions(
  theme: ThemeTokens,
): NativeStackNavigationOptions {
  return {
    headerStyle: {
      backgroundColor: theme.colors.background,
    },
    headerTintColor: theme.colors.text,
    headerTitleStyle: {
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      fontSize: 18,
      color: theme.colors.text,
    },
    headerShadowVisible: false,
    contentStyle: {
      backgroundColor: theme.colors.background,
    },
  };
}
