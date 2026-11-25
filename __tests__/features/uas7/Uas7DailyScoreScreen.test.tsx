import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  resetMockUas7State,
  setMockUas7Eligibility,
} from '../../../src/features/uas7/api/uas7Mock';
import { Uas7DailyScoreScreen } from '../../../src/features/uas7/screens/Uas7DailyScoreScreen';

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
      return Array.isArray(children) ? children.join('') : String(children ?? '');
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

async function renderScreen(onNavigateHistory = jest.fn()) {
  const client = createTestQueryClient();
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <QueryClientProvider client={client}>
          <ThemeProvider>
            <Uas7DailyScoreScreen onNavigateHistory={onNavigateHistory} />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
  });
  await flushPromises();
  await flushPromises();
  return { tree: tree!, client };
}

describe('Uas7DailyScoreScreen', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockUas7State();
    jest.restoreAllMocks();
  });

  it('displays guidance message when eligible === false and hides submit button', async () => {
    setMockUas7Eligibility({
      eligible: 'false',
      medical_record_id: null,
      reason: 'Bạn chưa có hồ sơ bệnh án đang hoạt động để chấm điểm UAS7.',
    });

    const { tree, client } = await renderScreen();

    expect(
      tree.root.findAllByProps({ testID: 'uas7-ineligible-guide' }).length,
    ).toBeGreaterThan(0);
    expect(collectText(tree)).toContain('chưa có hồ sơ bệnh án');
    expect(
      tree.root.findAllByProps({ testID: 'uas7-submit-button' }).length,
    ).toBe(0);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('locks submit button and shows OfflineBanner when device is offline (ADR-0004)', async () => {
    onlineManager.setOnline(false);

    const { tree, client } = await renderScreen();

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);

    const submitButtons = tree.root.findAllByProps({
      testID: 'uas7-submit-button',
      accessibilityRole: 'button',
    });
    expect(submitButtons.length).toBeGreaterThan(0);
    expect(submitButtons[0].props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('submits daily score with selected HSS7, ISS7, and note, then locks duplicate submission for today', async () => {
    const { tree, client } = await renderScreen();

    const hss2 = tree.root.findByProps({
      testID: 'uas7-hss7-option-2',
      accessibilityRole: 'button',
    });
    const iss3 = tree.root.findByProps({
      testID: 'uas7-iss7-option-3',
      accessibilityRole: 'button',
    });
    const noteInput = tree.root.findByProps({ testID: 'uas7-note-input' });

    await act(async () => {
      hss2.props.onPress();
      iss3.props.onPress();
      noteInput.props.onChangeText('Ngứa nhiều về đêm');
    });

    expect(collectText(tree)).toContain('5/6');

    const submitBtn = tree.root.findByProps({
      testID: 'uas7-submit-button',
      accessibilityRole: 'button',
    });
    expect(submitBtn.props.disabled).toBe(false);

    await act(async () => {
      submitBtn.props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'uas7-duplicate-banner' }).length,
    ).toBeGreaterThan(0);
    const submitBtnAfter = tree.root.findByProps({
      testID: 'uas7-submit-button',
      accessibilityRole: 'button',
    });
    expect(submitBtnAfter.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });
});
