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
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { OfflineBanner } from './OfflineBanner';

export interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  showOfflineBanner?: boolean;
  isOffline?: boolean;
  edges?: readonly Edge[];
  testID?: string;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared Warm Paper screen wrapper providing SafeArea, keyboard avoidance,
 * consistent 4px-grid padding, and optional read-only OfflineBanner.
 */
export function ScreenContainer({
  children,
  scrollable = true,
  showOfflineBanner = true,
  isOffline,
  edges,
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

  const containerPadding = {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg + theme.spacing.xs,
  };

  return (
    <SafeAreaView
      testID={testID}
      edges={edges}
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
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              containerPadding,
              contentStyle,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {innerContent}
          </ScrollView>
        ) : (
          <View style={[styles.flex, containerPadding, contentStyle]}>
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
