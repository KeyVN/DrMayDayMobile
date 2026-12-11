import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  TextInput,
  type KeyboardEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from 'react-native';

import {
  SafeAreaInsetsContext,
  type EdgeInsets,
} from 'react-native-safe-area-context';

const DEFAULT_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Reads safe-area insets without throwing when rendered outside `SafeAreaProvider`
 * in isolated unit tests.
 */
export function useSafeAreaInsetsSafe(): EdgeInsets {
  return React.useContext(SafeAreaInsetsContext) ?? DEFAULT_INSETS;
}

export interface MeasurableInputNode {
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
}

export type ScrollViewInstance = React.ComponentRef<typeof ScrollView>;

export interface KeyboardScrollContextValue {
  registerFocusedNode: (node: unknown) => void;
  unregisterFocusedNode: (node: unknown) => void;
}

export const KeyboardScrollContext = createContext<KeyboardScrollContextValue>({
  registerFocusedNode: () => {},
  unregisterFocusedNode: () => {},
});

/**
 * Tracks whether children are currently rendered inside a `BottomSheetModal`
 * so nested pickers (such as `DatePickerField`) switch to inline expansion
 * instead of opening a second stacked `<Modal>` on iOS.
 */
export const BottomSheetContext = createContext<boolean>(false);

/**
 * Subscribes to native keyboard show/hide events when `enabled` is true
 * and returns the active keyboard height.
 */
export function useKeyboardHeight(enabled = true): number {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setKeyboardHeight(0);
      return undefined;
    }
    if (typeof Keyboard?.addListener !== 'function') {
      return undefined;
    }

    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event: KeyboardEvent) => {
      const nextHeight = event?.endCoordinates?.height;
      setKeyboardHeight(
        typeof nextHeight === 'number' && Number.isFinite(nextHeight)
          ? Math.max(0, nextHeight)
          : 0,
      );
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub?.remove?.();
      hideSub?.remove?.();
    };
  }, [enabled]);

  return enabled ? keyboardHeight : 0;
}

function asMeasurableNode(node: unknown): MeasurableInputNode | null {
  if (
    node &&
    typeof node === 'object' &&
    'measureInWindow' in node &&
    typeof (node as MeasurableInputNode).measureInWindow === 'function'
  ) {
    return node as MeasurableInputNode;
  }
  return null;
}

function getCurrentlyFocusedMeasurableNode(): MeasurableInputNode | null {
  const state = (
    TextInput as unknown as {
      State?: { currentlyFocusedInput?: () => unknown };
    }
  ).State;
  if (typeof state?.currentlyFocusedInput === 'function') {
    return asMeasurableNode(state.currentlyFocusedInput());
  }
  return null;
}

/**
 * Tracks scroll offset & focused `TextInput`, automatically scrolling the
 * enclosing `ScrollView` so the active input clears the software keyboard.
 */
export function useAutoScrollFocusedInput(
  scrollViewRef: React.RefObject<ScrollViewInstance | null>,
  keyboardHeight: number,
  extraBottomInset = 0,
): {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  keyboardScrollValue: KeyboardScrollContextValue;
} {
  const scrollOffsetRef = useRef(0);
  const focusedNodeRef = useRef<MeasurableInputNode | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearScheduledScroll = useCallback(() => {
    if (scrollTimerRef.current !== null) {
      clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
  }, []);

  const scrollTargetAboveKeyboard = useCallback(
    (targetNode: MeasurableInputNode | null, activeKeyboardHeight: number) => {
      if (activeKeyboardHeight <= 0 || !scrollViewRef.current) {
        return;
      }

      const node = targetNode ?? getCurrentlyFocusedMeasurableNode();
      if (!node || typeof node.measureInWindow !== 'function') {
        return;
      }

      node.measureInWindow((_x, y, _width, height) => {
        if (
          !Number.isFinite(y) ||
          !Number.isFinite(height) ||
          !scrollViewRef.current
        ) {
          return;
        }
        const windowHeight = Dimensions.get('window').height;
        const visibleBottom =
          windowHeight - activeKeyboardHeight - 28 - extraBottomInset;
        if (y + height > visibleBottom) {
          const delta = y + height - visibleBottom;
          scrollViewRef.current.scrollTo({
            y: Math.max(0, scrollOffsetRef.current + delta),
            animated: true,
          });
        }
      });
    },
    [extraBottomInset, scrollViewRef],
  );

  useEffect(() => {
    clearScheduledScroll();
    if (keyboardHeight > 0) {
      scrollTimerRef.current = setTimeout(() => {
        scrollTimerRef.current = null;
        scrollTargetAboveKeyboard(focusedNodeRef.current, keyboardHeight);
      }, 60);
    }
    return clearScheduledScroll;
  }, [clearScheduledScroll, keyboardHeight, scrollTargetAboveKeyboard]);

  useEffect(() => clearScheduledScroll, [clearScheduledScroll]);

  const registerFocusedNode = useCallback(
    (node: unknown) => {
      const measurable = asMeasurableNode(node);
      focusedNodeRef.current = measurable;
      if (keyboardHeight > 0 && measurable) {
        clearScheduledScroll();
        scrollTimerRef.current = setTimeout(() => {
          scrollTimerRef.current = null;
          scrollTargetAboveKeyboard(measurable, keyboardHeight);
        }, 60);
      }
    },
    [clearScheduledScroll, keyboardHeight, scrollTargetAboveKeyboard],
  );

  const unregisterFocusedNode = useCallback((node: unknown) => {
    const measurable = asMeasurableNode(node);
    if (measurable && focusedNodeRef.current === measurable) {
      focusedNodeRef.current = null;
    }
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event?.nativeEvent?.contentOffset?.y;
      if (typeof y === 'number' && Number.isFinite(y)) {
        scrollOffsetRef.current = y;
      }
    },
    [],
  );

  const keyboardScrollValue = useMemo<KeyboardScrollContextValue>(
    () => ({ registerFocusedNode, unregisterFocusedNode }),
    [registerFocusedNode, unregisterFocusedNode],
  );

  return { onScroll, keyboardScrollValue };
}
