import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { ThemeTokens } from '../theme/tokens';

/**
 * Shared Native Stack header styling for clinical screens.
 */
export function createClinicalHeaderOptions(
  theme: ThemeTokens,
): NativeStackNavigationOptions {
  return {
    headerStyle: {
      backgroundColor: theme.colors.surface,
    },
    headerTintColor: theme.colors.text,
    headerTitleStyle: {
      fontWeight: theme.typography.fontWeight.semibold,
      fontSize: 17,
      color: theme.colors.text,
    },
    headerShadowVisible: false,
    contentStyle: {
      backgroundColor: theme.colors.background,
    },
  };
}
