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
import { formatDisplayDate } from '../../../src/core/ui';
import {
  resetMockUas7State,
  setMockUas7Eligibility,
} from '../../../src/features/uas7/api/uas7Mock';
import * as uas7Repository from '../../../src/features/uas7/api/uas7Repository';
import {
  submitUas7DailyScore,
  UAS7_DUPLICATE_ERROR_MESSAGE,
  UAS7_QUERY_KEYS,
} from '../../../src/features/uas7/api/uas7Repository';
import { formatLocalScoreDate } from '../../../src/features/uas7/utils/uas7Calculator';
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

async function renderScreen(
  onNavigateHistory = jest.fn(),
  onNavigateAas7Diary = jest.fn(),
) {
  const client = createTestQueryClient();
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <QueryClientProvider client={client}>
          <ThemeProvider>
            <Uas7DailyScoreScreen
              onNavigateHistory={onNavigateHistory}
              onNavigateAas7Diary={onNavigateAas7Diary}
            />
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

  it('edits today score, updates daily total, and exits edit mode with update success banner', async () => {
    const today = formatLocalScoreDate(new Date());
    await submitUas7DailyScore(
      {
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 1,
        iss7: 1,
        note: 'Ghi chú giữ nguyên',
      },
      { useMock: true },
    );

    const { tree, client } = await renderScreen();

    expect(collectText(tree)).toContain('2/6');
    const editBtn = tree.root.findByProps({
      testID: 'uas7-edit-today-button',
      accessibilityRole: 'button',
    });
    expect(editBtn.props.disabled).toBe(false);

    await act(async () => {
      editBtn.props.onPress();
    });

    expect(
      tree.root.findAllByProps({ testID: 'uas7-edit-mode-banner' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'uas7-duplicate-banner' }).length,
    ).toBe(0);

    const noteInputInEdit = tree.root.findByProps({
      testID: 'uas7-note-input',
    });
    expect(noteInputInEdit.props.editable).toBe(true);

    await act(async () => {
      noteInputInEdit.props.onChangeText('Đã cập nhật ghi chú mới');
    });

    const hss3 = tree.root.findByProps({
      testID: 'uas7-hss7-option-3',
      accessibilityRole: 'button',
    });
    const iss2 = tree.root.findByProps({
      testID: 'uas7-iss7-option-2',
      accessibilityRole: 'button',
    });

    await act(async () => {
      hss3.props.onPress();
      iss2.props.onPress();
    });

    expect(collectText(tree)).toContain('5/6');

    const saveEditBtn = tree.root.findByProps({
      testID: 'uas7-submit-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      saveEditBtn.props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'uas7-edit-mode-banner' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'uas7-duplicate-banner' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'uas7-submit-success' }).length,
    ).toBeGreaterThan(0);
    expect(collectText(tree)).toContain(
      'Đã cập nhật điểm UAS7 hôm nay thành công.',
    );
    expect(collectText(tree)).toContain('5/6');
    expect(
      tree.root.findByProps({ testID: 'uas7-note-input' }).props.value,
    ).toBe('Đã cập nhật ghi chú mới');

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('restores original scores when pressing cancel edit button', async () => {
    const today = formatLocalScoreDate(new Date());
    await submitUas7DailyScore(
      {
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 1,
        iss7: 2,
        note: 'Ghi chú ban đầu',
      },
      { useMock: true },
    );

    const { tree, client } = await renderScreen();
    expect(collectText(tree)).toContain('3/6');

    const editBtn = tree.root.findByProps({
      testID: 'uas7-edit-today-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      editBtn.props.onPress();
    });

    const hss3 = tree.root.findByProps({
      testID: 'uas7-hss7-option-3',
      accessibilityRole: 'button',
    });
    await act(async () => {
      hss3.props.onPress();
    });
    expect(collectText(tree)).toContain('5/6');

    const cancelBtn = tree.root.findByProps({
      testID: 'uas7-cancel-edit-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      cancelBtn.props.onPress();
    });

    expect(collectText(tree)).toContain('3/6');
    expect(
      tree.root.findAllByProps({ testID: 'uas7-edit-mode-banner' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'uas7-duplicate-banner' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('disables uas7-edit-today-button when offline', async () => {
    const today = formatLocalScoreDate(new Date());
    await submitUas7DailyScore(
      {
        medical_record_id: 'mr-active-001',
        score_date: today,
        hss7: 2,
        iss7: 1,
      },
      { useMock: true },
    );

    onlineManager.setOnline(false);

    const { tree, client } = await renderScreen();

    const editBtn = tree.root.findByProps({
      testID: 'uas7-edit-today-button',
      accessibilityRole: 'button',
    });
    expect(editBtn.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('renders DatePickerField for score date in DD/MM/YYYY and switches target date cleanly', async () => {
    const { tree, client } = await renderScreen();
    const today = formatLocalScoreDate(new Date());
    const dateDisplay = tree.root.findByProps({
      testID: 'uas7-score-date-input-display',
    });
    expect(dateDisplay.props.children).toBe(formatDisplayDate(today));

    const dateTrigger = tree.root.findByProps({
      testID: 'uas7-score-date-input',
      accessibilityRole: 'button',
    });
    await act(async () => {
      dateTrigger.props.onChangeText('2026-10-01');
    });

    expect(
      tree.root.findByProps({ testID: 'uas7-score-date-input-display' }).props
        .children,
    ).toBe('01/10/2026');
    expect(collectText(tree)).toContain('Ngày chấm điểm: 01/10/2026');
    expect(collectText(tree)).toContain('Lưu ngày T5');

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('renders Uas7SevenDayStrip (N1–N7) and navigates to Aas7Diary when tapping CTA', async () => {
    const onNavigateAas7Diary = jest.fn();
    const { tree, client } = await renderScreen(jest.fn(), onNavigateAas7Diary);

    expect(
      tree.root.findAllByProps({ testID: 'uas7-seven-day-strip' }).length,
    ).toBeGreaterThan(0);
    expect(collectText(tree)).toContain('ĐÃ CÓ TRÊN APP');
    expect(collectText(tree)).toContain(
      'Sẩn phù (HSS) + ngứa (ISS) = điểm UAS ngày. Cộng 7 ngày ra UAS7.',
    );
    expect(collectText(tree)).toContain('0đ');
    expect(collectText(tree)).toContain('3đ');
    for (let day = 1; day <= 7; day += 1) {
      expect(
        tree.root.findAllByProps({
          testID: `uas7-seven-day-strip-day-${day}`,
        }).length,
      ).toBeGreaterThan(0);
    }

    const cta = tree.root.findByProps({
      testID: 'uas7-open-aas7-diary-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      cta.props.onPress();
    });

    expect(onNavigateAas7Diary).toHaveBeenCalledWith(
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
        date: formatLocalScoreDate(new Date()),
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('invalidates all uas7 queries with refetchType all on submit and displays Vietnamese message for 409/1005 conflict', async () => {
    const { tree, client } = await renderScreen();
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');

    jest.spyOn(uas7Repository, 'submitUas7DailyScore').mockRejectedValueOnce(
      Object.assign(
        new Error('Thao tác bị xung đột hoặc dữ liệu đã tồn tại.'),
        {
          code: '1005',
          status: 409,
        },
      ),
    );

    const submitBtn = tree.root.findByProps({
      testID: 'uas7-submit-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      submitBtn.props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(collectText(tree)).toContain(UAS7_DUPLICATE_ERROR_MESSAGE);
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: ['uas7', 'history'],
        refetchType: 'all',
      }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: UAS7_QUERY_KEYS.eligibility(),
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });

  it('opens scoring form when active_record_id exists without blocking reason despite is_eligible false', async () => {
    jest.spyOn(uas7Repository, 'checkUas7Eligibility').mockResolvedValueOnce({
      eligible: false,
      is_eligible: false,
      active_record_id: '14',
      medical_record_id: '14',
      reason: null,
    });
    jest.spyOn(uas7Repository, 'getUas7History').mockResolvedValueOnce([]);
    jest.spyOn(uas7Repository, 'getUas7Cycles').mockResolvedValueOnce([]);

    const { tree, client } = await renderScreen();

    expect(
      tree.root.findAllByProps({ testID: 'uas7-ineligible-guide' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'uas7-submit-button' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    client.clear();
  });
});
