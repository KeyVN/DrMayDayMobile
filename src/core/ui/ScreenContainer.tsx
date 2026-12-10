import React, { useCallback, useRef, useState } from 'react';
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
import {
  KeyboardScrollContext,
  useAutoScrollFocusedInput,
  useKeyboardHeight,
  useSafeAreaInsetsSafe,
} from './useKeyboardAvoidance';

export interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  showOfflineBanner?: boolean;
  isOffline?: boolean;
  edges?: readonly Edge[];
  keyboardVerticalOffset?: number;
  testID?: string;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared Warm Paper screen wrapper providing SafeArea, header-aware keyboard
 * avoidance, automatic scroll-to-focused input, consistent 4px-grid padding,
 * and optional read-only OfflineBanner.
 */
export function ScreenContainer({
  children,
  scrollable = true,
  showOfflineBanner = true,
  isOffline,
  edges,
  keyboardVerticalOffset,
  testID = 'screen-container',
  contentStyle,
  style,
}: ScreenContainerProps): React.JSX.Element {
  const theme = useTheme();
  const insets = useSafeAreaInsetsSafe();
  const keyboardHeight = useKeyboardHeight();
  const containerRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );
  const [measuredTopOffset, setMeasuredTopOffset] = useState<number | null>(
    null,
  );

  const { onScroll, keyboardScrollValue } = useAutoScrollFocusedInput(
    scrollViewRef,
    keyboardHeight,
  );

  const handleContainerLayout = useCallback(() => {
    if (
      keyboardVerticalOffset !== undefined ||
      typeof containerRef.current?.measureInWindow !== 'function'
    ) {
      return;
    }
    containerRef.current.measureInWindow((_x: number, y: number) => {
      if (typeof y === 'number' && Number.isFinite(y) && y >= 0) {
        setMeasuredTopOffset(prev => (prev === y ? prev : y));
      }
    });
  }, [keyboardVerticalOffset]);

  const hasTopEdge = !edges || edges.includes('top');
  const fallbackOffset = hasTopEdge ? 0 : insets.top + 56;
  const resolvedOffset =
    keyboardVerticalOffset ?? measuredTopOffset ?? fallbackOffset;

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

  const baseBottomPadding = theme.spacing.lg + theme.spacing.xs;
  const androidKeyboardBottomPadding =
    Platform.OS === 'android' && keyboardHeight > 0
      ? keyboardHeight + theme.spacing.lg
      : baseBottomPadding;

  const containerPadding = {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    paddingBottom: scrollable
      ? androidKeyboardBottomPadding
      : baseBottomPadding,
  };

  return (
    <SafeAreaView
      ref={containerRef}
      onLayout={handleContainerLayout}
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
        keyboardVerticalOffset={Platform.OS === 'ios' ? resolvedOffset : 0}
      >
        <KeyboardScrollContext.Provider value={keyboardScrollValue}>
          {scrollable ? (
            <ScrollView
              ref={scrollViewRef}
              showsVerticalScrollIndicator={false}
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === 'ios' ? 'interactive' : 'on-drag'
              }
              onScroll={onScroll}
              scrollEventThrottle={16}
              contentContainerStyle={[
                styles.scrollContent,
                containerPadding,
                contentStyle,
              ]}
            >
              {innerContent}
            </ScrollView>
          ) : (
            <View style={[styles.flex, containerPadding, contentStyle]}>
              {innerContent}
            </View>
          )}
        </KeyboardScrollContext.Provider>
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
