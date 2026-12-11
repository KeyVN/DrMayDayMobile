import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import {
  BottomSheetContext,
  KeyboardScrollContext,
  useAutoScrollFocusedInput,
  useKeyboardHeight,
  useSafeAreaInsetsSafe,
} from './useKeyboardAvoidance';

export interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Warm Paper V3 bottom sheet modal with grabber handle and backdrop dismiss.
 */
export function BottomSheetModal({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  testID = 'bottom-sheet',
  style,
}: BottomSheetModalProps): React.JSX.Element | null {
  const theme = useTheme();
  const insets = useSafeAreaInsetsSafe();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight(visible);
  const [footerHeight, setFooterHeight] = useState(0);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );
  const { onScroll, keyboardScrollValue } = useAutoScrollFocusedInput(
    scrollViewRef,
    keyboardHeight,
    footer ? footerHeight + 16 : 0,
  );

  useEffect(() => {
    if (!visible || !footer) {
      setFooterHeight(0);
    }
  }, [footer, visible]);

  const handleFooterLayout = (event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setFooterHeight(prev => (prev === nextHeight ? prev : nextHeight));
  };

  if (!visible) {
    return null;
  }

  const maxSheetHeight =
    keyboardHeight > 0
      ? Math.max(240, windowHeight - keyboardHeight - insets.top - 24)
      : Math.round(windowHeight * 0.85);

  const sheetDynamicStyle: ViewStyle = {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: theme.radii.hero,
    borderTopRightRadius: theme.radii.hero,
    maxHeight: maxSheetHeight,
    marginBottom: Platform.OS === 'android' ? keyboardHeight : 0,
    paddingBottom: keyboardHeight > 0 ? 16 : Math.max(28, insets.bottom + 12),
  };

  return (
    <Modal
      testID={testID}
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <Pressable
          testID={`${testID}-backdrop`}
          accessibilityRole="button"
          accessibilityLabel="Đóng cửa sổ"
          onPress={onClose}
          style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
        />
        <View
          testID={`${testID}-sheet`}
          style={[styles.sheet, sheetDynamicStyle, style]}
        >
          <View
            style={[
              styles.grabber,
              {
                backgroundColor: theme.colors.grabber,
                borderRadius: theme.radii.pill,
              },
            ]}
          />
          {title ? (
            <Text
              style={[
                styles.title,
                subtitle ? styles.titleWithSubtitle : styles.titleStandalone,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontWeight: theme.typography.fontWeight.bold,
                },
              ]}
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text
              style={[
                styles.subtitle,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
          <BottomSheetContext.Provider value={true}>
            <KeyboardScrollContext.Provider value={keyboardScrollValue}>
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
                contentContainerStyle={{ paddingBottom: theme.spacing.md }}
              >
                {children}
              </ScrollView>
              {footer ? (
                <View onLayout={handleFooterLayout} style={styles.footer}>
                  {footer}
                </View>
              ) : null}
            </KeyboardScrollContext.Provider>
          </BottomSheetContext.Provider>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    maxHeight: '85%',
    width: '100%',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 28,
  },
  grabber: {
    width: 44,
    height: 5,
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    lineHeight: 24,
  },
  titleWithSubtitle: {
    marginBottom: 4,
  },
  titleStandalone: {
    marginBottom: 12,
  },
  subtitle: {
    marginBottom: 13,
  },
  footer: {
    marginTop: 12,
  },
});
