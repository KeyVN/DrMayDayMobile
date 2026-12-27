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
import {
  Aas7DiaryScreen,
  AAS7_TIME_SHIFTS,
  resolveShiftForTime,
} from '../../../src/features/uas7/screens/Aas7DiaryScreen';
import * as aas7Repository from '../../../src/features/uas7/api/aas7Repository';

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

    const yesBtn = tree.root.findByProps({ testID: 'aas7-swelling-yes' });
    await act(async () => {
      yesBtn.props.onPress();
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
      tree.root.findByProps({ testID: 'aas7-swelling-yes' }).props.disabled,
    ).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'aas7-swelling-no' }).props.disabled,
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

  it('renders translation disclaimer and appendix selection guide', async () => {
    const { tree, client } = await renderScreen();

    const disclaimer = tree.root.findByProps({
      testID: 'aas7-translation-disclaimer',
    });
    expect(disclaimer).toBeTruthy();

    const guide = tree.root.findByProps({ testID: 'aas7-appendix-guide' });
    expect(guide).toBeTruthy();

    const text = collectText(tree);
    expect(text).toContain('CHƯA DUYỆT');
    expect(text).toContain(
      'Cấu trúc suy luận theo AAS7 chuẩn — cần đối chiếu bản dịch chính thức trước khi dùng.',
    );
    expect(text).toContain('Hướng dẫn chọn phụ lục');
    expect(text).toContain(
      'Có sẩn phù → UAS7 · Có phù mạch → AAS7 · Có cả hai → cả hai phụ lục, cùng 7 ngày.',
    );
    expect(text).toContain('Lưu hôm nay');

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('uses Slide 16 labels for activity limitation buttons', async () => {
    const { tree, client } = await renderScreen();

    const yesBtn = tree.root.findByProps({ testID: 'aas7-swelling-yes' });
    await act(async () => {
      yesBtn.props.onPress();
    });

    const expectedLabels = ['Không hạn chế', 'Nhẹ', 'Nặng', 'Không thể'];
    expectedLabels.forEach((label, index) => {
      const btn = tree.root.findByProps({
        testID: `aas7-activity-option-${index}`,
        accessibilityRole: 'button',
      });
      expect(btn.props.accessibilityLabel).toContain(`- ${label}`);
    });

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('allows saving immediately when Không swelling is selected', async () => {
    const createSpy = jest.spyOn(aas7Repository, 'createAas7Score');
    const { tree, client } = await renderScreen();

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

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        has_swelling_episode: false,
        discomfort_level: null,
        activity_limitation: null,
        appearance_impact: null,
        overall_severity: null,
      }),
      expect.anything(),
    );
    expect(
      tree.root.findAllByProps({ testID: 'aas7-submit-success' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('maps the three Slide 16 shift chips to HH:mm and syncs active chip on manual input', async () => {
    const createSpy = jest.spyOn(aas7Repository, 'createAas7Score');
    const { tree, client } = await renderScreen();

    const yesBtn = tree.root.findByProps({ testID: 'aas7-swelling-yes' });
    await act(async () => {
      yesBtn.props.onPress();
    });

    const onsetInput = tree.root.findByProps({ testID: 'aas7-onset-input' });
    const shift0To8 = tree.root.findByProps({
      testID: 'aas7-shift-0-8',
      accessibilityRole: 'button',
    });
    const shift8To16 = tree.root.findByProps({
      testID: 'aas7-shift-8-16',
      accessibilityRole: 'button',
    });
    const shift16To24 = tree.root.findByProps({
      testID: 'aas7-shift-16-24',
      accessibilityRole: 'button',
    });

    // Default onsetAt is '09:00' -> shift 8h–16h active without overwriting value
    expect(onsetInput.props.value).toBe('09:00');
    expect(shift8To16.props.accessibilityState.selected).toBe(true);
    expect(shift0To8.props.accessibilityState.selected).toBe(false);
    expect(shift16To24.props.accessibilityState.selected).toBe(false);

    // Tap each shift chip and verify default HH:mm mapping
    for (const shift of AAS7_TIME_SHIFTS) {
      await act(async () => {
        tree.root
          .findByProps({
            testID: shift.testID,
            accessibilityRole: 'button',
          })
          .props.onPress();
      });
      expect(
        tree.root.findByProps({ testID: 'aas7-onset-input' }).props.value,
      ).toBe(shift.defaultTime);
      expect(
        tree.root.findByProps({
          testID: shift.testID,
          accessibilityRole: 'button',
        }).props.accessibilityState.selected,
      ).toBe(true);
    }

    // Manual input '23:30' activates 16h–0h and preserves exact HH:mm in payload
    await act(async () => {
      tree.root
        .findByProps({ testID: 'aas7-onset-input' })
        .props.onChangeText('23:30');
    });
    expect(
      tree.root.findByProps({
        testID: 'aas7-shift-16-24',
        accessibilityRole: 'button',
      }).props.accessibilityState.selected,
    ).toBe(true);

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

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ onset_at: '23:30' }),
      expect.anything(),
    );

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('resolves shift boundaries accurately via resolveShiftForTime', () => {
    expect(resolveShiftForTime('00:00')).toBe('0-8');
    expect(resolveShiftForTime('07:59')).toBe('0-8');
    expect(resolveShiftForTime('08:00')).toBe('8-16');
    expect(resolveShiftForTime('09:00')).toBe('8-16');
    expect(resolveShiftForTime('15:59')).toBe('8-16');
    expect(resolveShiftForTime('16:00')).toBe('16-24');
    expect(resolveShiftForTime('22:15')).toBe('16-24');
    expect(resolveShiftForTime('23:30')).toBe('16-24');
    expect(resolveShiftForTime('')).toBeNull();
    expect(resolveShiftForTime('25:00')).toBeNull();
    expect(resolveShiftForTime('12:60')).toBeNull();
  });
});
