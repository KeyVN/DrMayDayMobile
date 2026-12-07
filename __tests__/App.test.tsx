/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { useSessionStore } from '../src/core/session/sessionStore';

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
    tree!.root.findAllByProps({ testID: 'auth-login-screen' }).length,
  ).toBeGreaterThan(0);

  await act(async () => {
    tree!.unmount();
  });
  hydrateSpy.mockRestore();
});
