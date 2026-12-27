/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { queryClient } from '../src/core/storage/QueryPersistProvider';
import { useSessionStore } from '../src/core/session/sessionStore';
import {
  emitNoopForegroundMessage,
  resetNoopMessagingAdapter,
} from '../src/features/notifications/adapters/noopMessagingAdapter';
import { deepLinkRouter } from '../src/features/notifications/services/deepLinkRouter';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  const mockInitialMetrics = {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 44, left: 0, right: 0, bottom: 34 },
  };
  return {
    ...actual,
    SafeAreaProvider: ({
      children,
    }: {
      children: React.ReactNode;
    }): React.JSX.Element => (
      <actual.SafeAreaProvider initialMetrics={mockInitialMetrics}>
        {children}
      </actual.SafeAreaProvider>
    ),
  };
});

test('renders App with RootNavigator shell cleanly and hydrates session on mount', async () => {
  const hydrateSpy = jest.spyOn(useSessionStore.getState(), 'hydrateSession');

  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  expect(hydrateSpy).toHaveBeenCalledTimes(1);
  expect(
    tree!.root.findAllByProps({ testID: 'auth-welcome-screen' }).length,
  ).toBeGreaterThan(0);

  await act(async () => {
    tree!.unmount();
  });
  hydrateSpy.mockRestore();
});

test('shows ForegroundNotificationBanner on foreground FCM message and routes on tap', async () => {
  resetNoopMessagingAdapter();
  const invalidateSpy = jest
    .spyOn(queryClient, 'invalidateQueries')
    .mockResolvedValue(undefined);
  const openSpy = jest.spyOn(deepLinkRouter, 'open').mockReturnValue({
    ok: false,
    reason: 'UNAUTHENTICATED',
    message: 'unauthenticated',
  });

  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });

  expect(
    tree!.root.findAllByProps({ testID: 'foreground-notification-banner' }),
  ).toHaveLength(0);

  await act(async () => {
    emitNoopForegroundMessage({
      title: 'Thông báo từ bác sĩ',
      body: 'Hồ sơ của bạn đã có đơn thuốc mới.',
      type: 'general',
      referenceId: 'rx:mr-88',
    });
  });

  expect(
    tree!.root.findAllByProps({ testID: 'foreground-notification-banner' })
      .length,
  ).toBeGreaterThan(0);

  const pressable = tree!.root.findAllByProps({
    testID: 'foreground-notification-banner-press',
  })[0];
  await act(async () => {
    pressable.props.onPress();
  });

  expect(openSpy).toHaveBeenCalledWith({
    type: 'general',
    referenceId: 'rx:mr-88',
  });
  expect(
    tree!.root.findAllByProps({ testID: 'foreground-notification-banner' }),
  ).toHaveLength(0);

  await act(async () => {
    tree!.unmount();
  });
  invalidateSpy.mockRestore();
  openSpy.mockRestore();
});
