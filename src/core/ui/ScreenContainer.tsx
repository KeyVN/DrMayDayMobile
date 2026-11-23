import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { OfflineBanner } from './OfflineBanner';

export interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  showOfflineBanner?: boolean;
  isOffline?: boolean;
  testID?: string;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared screen wrapper providing SafeArea, keyboard avoidance,
 * consistent padding, and optional read-only OfflineBanner.
 */
export function ScreenContainer({
  children,
  scrollable = true,
  showOfflineBanner = true,
  isOffline,
  testID = 'screen-container',
  contentStyle,
  style,
}: ScreenContainerProps): React.JSX.Element {
  const theme = useTheme();

  const innerContent = (
    <>
      {showOfflineBanner ? (
        <OfflineBanner
          isOffline={isOffline}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}
      {children}
    </>
  );

  return (
    <SafeAreaView
      testID={testID}
      style={[
        styles.safeArea,
        { backgroundColor: theme.colors.background },
        style,
      ]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scrollable ? (
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { padding: theme.spacing.md },
              contentStyle,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {innerContent}
          </ScrollView>
        ) : (
          <View
            style={[styles.flex, { padding: theme.spacing.md }, contentStyle]}
          >
            {innerContent}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
