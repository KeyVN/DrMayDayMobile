import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetMockAas7State } from '../../../src/features/uas7/api/aas7Mock';
import { resetMockUas7State } from '../../../src/features/uas7/api/uas7Mock';
import { Aas7DiaryScreen } from '../../../src/features/uas7/screens/Aas7DiaryScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: false,
        networkMode: 'online',
      },
    },
  });
}

function collectText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map(node => {
      const children = node.props.children;
      return Array.isArray(children)
        ? children.join('')
        : String(children ?? '');
    })
    .join(' ');
}

async function flushPromises() {
  await act(async () => {
    await new Promise<void>(resolve => {
      setTimeout(resolve, 0);
    });
  });
}

async function renderScreen() {
  const client = createTestQueryClient();
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <QueryClientProvider client={client}>
          <ThemeProvider>
            <Aas7DiaryScreen medicalRecordId="mr-active-001" useMock />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
  });
  await flushPromises();
  await flushPromises();
  return { tree: tree!, client };
}

describe('Aas7DiaryScreen', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockUas7State();
    resetMockAas7State();
    jest.restoreAllMocks();
  });

  it('defaults to no swelling (total 0/12), toggles swelling on, computes daily total, and saves', async () => {
    const { tree, client } = await renderScreen();

    expect(
      tree.root.findByProps({ testID: 'aas7-daily-score-value' }).props
        .children,
    ).toBe('0/12');
    expect(
      tree.root.findAllByProps({ testID: 'aas7-swelling-details' }).length,
    ).toBe(0);

    const toggle = tree.root.findByProps({ testID: 'aas7-swelling-toggle' });
    await act(async () => {
      toggle.props.onValueChange(true);
    });

    expect(
      tree.root.findAllByProps({ testID: 'aas7-swelling-details' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'aas7-discomfort-option-2',
          accessibilityRole: 'button',
        })
        .props.onPress();
      tree.root
        .findByProps({
          testID: 'aas7-activity-option-1',
          accessibilityRole: 'button',
        })
        .props.onPress();
      tree.root
        .findByProps({
          testID: 'aas7-appearance-option-2',
          accessibilityRole: 'button',
        })
        .props.onPress();
      tree.root
        .findByProps({
          testID: 'aas7-overall-option-3',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });

    expect(
      tree.root.findByProps({ testID: 'aas7-daily-score-value' }).props
        .children,
    ).toBe('8/12');

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'aas7-submit-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'aas7-submit-success' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'aas7-existing-banner' }).length,
    ).toBeGreaterThan(0);

    // Update the saved entry in place
    await act(async () => {
      tree.root
        .findByProps({
          testID: 'aas7-discomfort-option-1',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'aas7-daily-score-value' }).props
        .children,
    ).toBe('7/12');

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'aas7-submit-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(collectText(tree)).toContain('Đã cập nhật nhật ký phù mạch');

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('disables form controls and shows offline notice when offline', async () => {
    await act(async () => {
      onlineManager.setOnline(false);
    });
    const { tree, client } = await renderScreen();

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'aas7-offline-notice' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findByProps({ testID: 'aas7-swelling-toggle' }).props.disabled,
    ).toBe(true);
    expect(
      tree.root.findByProps({
        testID: 'aas7-submit-button',
        accessibilityRole: 'button',
      }).props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });
});
