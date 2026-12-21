import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { defaultThemeTokens } from '../../../src/core/theme/tokens';
import {
  AlertBox,
  AppIcon,
  AvatarBadge,
  BottomSheetModal,
  ErrorBanner,
  FilterChip,
  FormField,
  KeyValueRow,
  LargeButton,
  MetricTile,
  OfflineBanner,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
  SegmentedControl,
  SourceBadge,
  StateView,
  StatusBadge,
  ToastBanner,
  WarmCard,
} from '../../../src/core/ui';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderWithTheme(element: React.ReactElement) {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>{element}</ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree!;
}

function findStyledByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  const matches = tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.testID === testID &&
      node.props.style !== undefined,
  );
  expect(matches.length).toBeGreaterThan(0);
  return matches[0];
}

function findPressableByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
  role = 'button',
) {
  const matches = tree.root.findAllByProps({
    testID,
    accessibilityRole: role,
  });
  expect(matches.length).toBeGreaterThan(0);
  return matches[0];
}

function getFlattenedStyle(
  node: ReactTestRenderer.ReactTestInstance,
  pressed = false,
) {
  const raw =
    typeof node.props.style === 'function'
      ? node.props.style({ pressed })
      : node.props.style;
  return StyleSheet.flatten(raw);
}

describe('V3 Warm Paper & Ink Primitives', () => {
  it('exports all core and V3 primitives through src/core/ui index', () => {
    expect(AppIcon).toBeDefined();
    expect(LargeButton).toBeDefined();
    expect(FormField).toBeDefined();
    expect(ErrorBanner).toBeDefined();
    expect(OfflineBanner).toBeDefined();
    expect(ScreenContainer).toBeDefined();
    expect(StateView).toBeDefined();
    expect(WarmCard).toBeDefined();
    expect(StatusBadge).toBeDefined();
    expect(SourceBadge).toBeDefined();
    expect(FilterChip).toBeDefined();
    expect(SegmentedControl).toBeDefined();
    expect(BottomSheetModal).toBeDefined();
    expect(AlertBox).toBeDefined();
    expect(KeyValueRow).toBeDefined();
    expect(MetricTile).toBeDefined();
    expect(ProgressBar).toBeDefined();
    expect(AvatarBadge).toBeDefined();
    expect(ToastBanner).toBeDefined();
    expect(SectionHeader).toBeDefined();
  });

  describe('WarmCard', () => {
    it('renders default, hero, subtle, and summary variants and handles onPress', async () => {
      const onPress = jest.fn();
      const tree = await renderWithTheme(
        <>
          <WarmCard testID="card-default" onPress={onPress}>
            <Text>Default</Text>
          </WarmCard>
          <WarmCard testID="card-hero" variant="hero">
            <Text>Hero</Text>
          </WarmCard>
          <WarmCard testID="card-subtle" variant="subtle">
            <Text>Subtle</Text>
          </WarmCard>
          <WarmCard testID="card-summary" variant="summary">
            <Text>Summary</Text>
          </WarmCard>
        </>,
      );

      const defaultPressable = findPressableByTestId(tree, 'card-default');
      const defaultStyle = getFlattenedStyle(defaultPressable, true);
      expect(defaultStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.surface,
      );
      expect(defaultStyle.borderRadius).toBe(defaultThemeTokens.radii.card);
      expect(defaultStyle.minHeight).toBeGreaterThanOrEqual(48);

      await act(async () => {
        defaultPressable.props.onPress();
      });
      expect(onPress).toHaveBeenCalledTimes(1);

      const heroStyle = getFlattenedStyle(
        findStyledByTestId(tree, 'card-hero'),
      );
      expect(heroStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.secondary,
      );
      expect(heroStyle.borderRadius).toBe(defaultThemeTokens.radii.hero);

      const subtleStyle = getFlattenedStyle(
        findStyledByTestId(tree, 'card-subtle'),
      );
      expect(subtleStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.surfaceSubtle,
      );

      const summaryStyle = getFlattenedStyle(
        findStyledByTestId(tree, 'card-summary'),
      );
      expect(summaryStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.primarySoft,
      );

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders accentColor stripe inside overflow-hidden container with uniform borderWidth', async () => {
      const tree = await renderWithTheme(
        <WarmCard testID="card-accent" accentColor="#1F7D86">
          <Text>Accent body</Text>
        </WarmCard>,
      );

      const cardStyle = getFlattenedStyle(
        findStyledByTestId(tree, 'card-accent'),
      );
      expect(cardStyle.overflow).toBe('hidden');
      expect(cardStyle.borderWidth).toBe(1);
      expect(cardStyle.borderLeftWidth).toBeUndefined();

      const accentBar = findStyledByTestId(tree, 'card-accent-accent');
      expect(getFlattenedStyle(accentBar).backgroundColor).toBe('#1F7D86');

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('StatusBadge & SourceBadge', () => {
    it('renders semantic StatusBadge tones with V3 palette and optional icon', async () => {
      const tree = await renderWithTheme(
        <>
          <StatusBadge testID="badge-wait" label="Đang chờ" tone="wait" />
          <StatusBadge
            testID="badge-danger"
            label="NSAIDs"
            tone="danger"
            icon="alert-circle"
          />
          <StatusBadge testID="badge-ok" label="Hoàn tất" tone="ok" />
          <StatusBadge testID="badge-info" label="Tái khám" tone="info" />
          <StatusBadge testID="badge-teal" label="CSU + CIndU" tone="teal" />
          <StatusBadge testID="badge-neutral" label="Khác" tone="neutral" />
        </>,
      );

      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'badge-wait'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.warningSurface);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'badge-danger'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.dangerSurface);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'badge-ok')).backgroundColor,
      ).toBe(defaultThemeTokens.colors.successSurface);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'badge-info'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.infoSurface);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'badge-teal'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.primarySoft);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'badge-neutral'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.surfaceSubtle);

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders SourceBadge provenance variants for HIS, Patient, and System', async () => {
      const tree = await renderWithTheme(
        <>
          <SourceBadge testID="src-his" source="his" />
          <SourceBadge testID="src-patient" source="patient" icon="user" />
          <SourceBadge testID="src-system" source="system" label="Tự động" />
        </>,
      );

      const his = findStyledByTestId(tree, 'src-his');
      expect(getFlattenedStyle(his).backgroundColor).toBe(
        defaultThemeTokens.colors.hisBg,
      );
      expect(his.findByType(Text).props.children).toBe('HIS');

      const patient = findStyledByTestId(tree, 'src-patient');
      expect(getFlattenedStyle(patient).backgroundColor).toBe(
        defaultThemeTokens.colors.patientSourceBg,
      );
      expect(patient.findByType(Text).props.children).toBe('BN nhập');

      const sys = findStyledByTestId(tree, 'src-system');
      expect(getFlattenedStyle(sys).backgroundColor).toBe(
        defaultThemeTokens.colors.systemSourceBg,
      );
      expect(sys.findByType(Text).props.children).toBe('Tự động');

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('FilterChip', () => {
    it('enforces >= 48dp touch target, active ink/teal styles, disabled state, and selection', async () => {
      const onPress = jest.fn();
      const tree = await renderWithTheme(
        <>
          <FilterChip testID="chip-unselected" label="Nóng" onPress={onPress} />
          <FilterChip
            testID="chip-ink"
            label="Hôm nay"
            selected
            onPress={onPress}
          />
          <FilterChip
            testID="chip-teal"
            label="Lọc"
            selected
            tone="teal"
            onPress={onPress}
          />
          <FilterChip
            testID="chip-disabled"
            label="Khoá"
            disabled
            onPress={onPress}
          />
        </>,
      );

      const unselected = findPressableByTestId(tree, 'chip-unselected');
      expect(
        getFlattenedStyle(unselected, true).minHeight,
      ).toBeGreaterThanOrEqual(48);
      expect(unselected.props.accessibilityState.selected).toBe(false);

      const inkChip = findPressableByTestId(tree, 'chip-ink');
      expect(getFlattenedStyle(inkChip).backgroundColor).toBe(
        defaultThemeTokens.colors.secondary,
      );
      expect(inkChip.props.accessibilityState.selected).toBe(true);

      const tealChip = findPressableByTestId(tree, 'chip-teal');
      expect(getFlattenedStyle(tealChip).backgroundColor).toBe(
        defaultThemeTokens.colors.primarySoft,
      );

      const disabledChip = findPressableByTestId(tree, 'chip-disabled');
      expect(getFlattenedStyle(disabledChip, true).backgroundColor).toBe(
        defaultThemeTokens.colors.disabledBackground,
      );
      expect(disabledChip.props.accessibilityState.disabled).toBe(true);

      await act(async () => {
        unselected.props.onPress();
      });
      expect(onPress).toHaveBeenCalledTimes(1);

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('SegmentedControl', () => {
    it('supports grid (>= 52dp) and tabs (>= 48dp) variants and emits onChange', async () => {
      const onChange = jest.fn();
      const tree = await renderWithTheme(
        <>
          <SegmentedControl
            testID="seg-grid"
            value="both"
            onChange={onChange}
            columns={3}
            options={[
              { value: 'wheal', label: 'Chỉ sẩn phù', testID: 'opt-wheal' },
              {
                value: 'angio',
                label: 'Chỉ phù mạch',
                testID: 'opt-angio',
                disabled: true,
              },
              { value: 'both', label: 'Cả hai', testID: 'opt-both' },
            ]}
          />
          <SegmentedControl
            testID="seg-tabs"
            variant="tabs"
            value="today"
            onChange={onChange}
            options={[
              { value: 'today', label: 'Hôm nay', testID: 'tab-today' },
              { value: 'week', label: 'Tuần này', testID: 'tab-week' },
              {
                value: 'locked',
                label: 'Khoá',
                testID: 'tab-locked',
                disabled: true,
              },
            ]}
          />
        </>,
      );

      const whealBtn = findPressableByTestId(tree, 'opt-wheal', 'radio');
      const angioBtn = findPressableByTestId(tree, 'opt-angio', 'radio');
      const bothBtn = findPressableByTestId(tree, 'opt-both', 'radio');
      expect(
        getFlattenedStyle(whealBtn, true).minHeight,
      ).toBeGreaterThanOrEqual(52);
      expect(bothBtn.props.accessibilityState.checked).toBe(true);
      expect(getFlattenedStyle(bothBtn).backgroundColor).toBe(
        defaultThemeTokens.colors.primarySoft,
      );
      expect(angioBtn.props.accessibilityState.disabled).toBe(true);
      expect(getFlattenedStyle(angioBtn).backgroundColor).toBe(
        defaultThemeTokens.colors.disabledBackground,
      );

      const weekTab = findPressableByTestId(tree, 'tab-week', 'radio');
      expect(getFlattenedStyle(weekTab, true).minHeight).toBeGreaterThanOrEqual(
        48,
      );

      await act(async () => {
        whealBtn.props.onPress();
        weekTab.props.onPress();
      });
      expect(onChange).toHaveBeenCalledWith('wheal');
      expect(onChange).toHaveBeenCalledWith('week');

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('BottomSheetModal', () => {
    it('hides when closed and renders Warm Paper sheet with footer and backdrop close when open', async () => {
      const hiddenTree = await renderWithTheme(
        <BottomSheetModal
          testID="test-sheet"
          visible={false}
          onClose={jest.fn()}
          title="Thêm test"
        >
          <Text>Nội dung</Text>
        </BottomSheetModal>,
      );
      expect(
        hiddenTree.root.findAllByProps({ testID: 'test-sheet-sheet' }).length,
      ).toBe(0);
      await act(async () => {
        hiddenTree.unmount();
      });

      const onClose = jest.fn();
      const openTree = await renderWithTheme(
        <BottomSheetModal
          testID="test-sheet"
          visible
          onClose={onClose}
          title="Thêm test kích thích"
          subtitle="Chọn test phù hợp"
          footer={<Text testID="sheet-footer">Đóng</Text>}
        >
          <Text testID="sheet-body">FricTest</Text>
        </BottomSheetModal>,
      );

      const sheet = findStyledByTestId(openTree, 'test-sheet-sheet');
      expect(getFlattenedStyle(sheet).backgroundColor).toBe(
        defaultThemeTokens.colors.background,
      );
      expect(
        openTree.root.findAllByProps({ testID: 'sheet-body' }).length,
      ).toBeGreaterThan(0);
      expect(
        openTree.root.findAllByProps({ testID: 'sheet-footer' }).length,
      ).toBeGreaterThan(0);

      await act(async () => {
        findPressableByTestId(openTree, 'test-sheet-backdrop').props.onPress();
        openTree.root.findByType(Modal).props.onRequestClose();
      });
      expect(onClose).toHaveBeenCalledTimes(2);

      await act(async () => {
        openTree.unmount();
      });
    });

    it('does not attach Keyboard listeners when BottomSheetModal is closed', async () => {
      const addListenerSpy = jest.spyOn(Keyboard, 'addListener');
      const closedTree = await renderWithTheme(
        <BottomSheetModal
          testID="closed-sheet"
          visible={false}
          onClose={jest.fn()}
          title="Đang đóng"
        >
          <Text>Hidden</Text>
        </BottomSheetModal>,
      );

      expect(addListenerSpy).not.toHaveBeenCalled();

      await act(async () => {
        closedTree.unmount();
      });
    });

    it('wraps BottomSheetModal in KeyboardAvoidingView and adjusts maxHeight on keyboard show/hide', async () => {
      const listeners = new Map<string, (event: unknown) => void>();
      const removeSpy = jest.fn();
      const addListenerSpy = jest
        .spyOn(Keyboard, 'addListener')
        .mockImplementation((eventName, listener) => {
          listeners.set(String(eventName), listener as (e: unknown) => void);
          return { remove: removeSpy } as unknown as ReturnType<
            typeof Keyboard.addListener
          >;
        });

      const tree = await renderWithTheme(
        <BottomSheetModal
          testID="kb-sheet"
          visible
          onClose={jest.fn()}
          title="Nhập thuốc"
        >
          <Text>Body</Text>
        </BottomSheetModal>,
      );

      expect(tree.root.findAllByType(KeyboardAvoidingView).length).toBe(1);
      const scroll = tree.root.findByType(ScrollView);
      if (Platform.OS === 'ios') {
        expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(true);
      }

      const showEvent =
        Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
      const hideEvent =
        Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

      const beforeHeight = getFlattenedStyle(
        findStyledByTestId(tree, 'kb-sheet-sheet'),
      ).maxHeight;

      await act(async () => {
        listeners.get(showEvent)?.({ endCoordinates: { height: 320 } });
      });

      const whileOpenHeight = getFlattenedStyle(
        findStyledByTestId(tree, 'kb-sheet-sheet'),
      ).maxHeight;
      expect(typeof beforeHeight).toBe('number');
      expect(typeof whileOpenHeight).toBe('number');
      expect(Number(whileOpenHeight)).toBeLessThan(Number(beforeHeight));

      await act(async () => {
        listeners.get(hideEvent)?.({});
      });
      const restoredHeight = getFlattenedStyle(
        findStyledByTestId(tree, 'kb-sheet-sheet'),
      ).maxHeight;
      expect(restoredHeight).toBe(beforeHeight);

      await act(async () => {
        tree.unmount();
      });
      expect(removeSpy).toHaveBeenCalledTimes(addListenerSpy.mock.calls.length);
    });
  });

  describe('AlertBox', () => {
    it('renders danger, warn, info, and success clinical alerts', async () => {
      const tree = await renderWithTheme(
        <>
          <AlertBox
            testID="alert-danger"
            tone="danger"
            title="Cảnh báo"
            message="Tiền sử dị ứng NSAIDs"
          />
          <AlertBox
            testID="alert-warn"
            tone="warn"
            message="Chưa đồng bộ HIS"
          />
          <AlertBox
            testID="alert-info"
            tone="info"
            icon="layers"
            message="Hệ thống chỉ tóm tắt dữ liệu"
          />
          <AlertBox
            testID="alert-success"
            tone="success"
            message="Đã lưu hoàn tất"
          />
        </>,
      );

      const danger = findStyledByTestId(tree, 'alert-danger');
      expect(danger.props.accessibilityRole).toBe('alert');
      expect(getFlattenedStyle(danger).backgroundColor).toBe(
        defaultThemeTokens.colors.dangerSurface,
      );
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'alert-warn'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.warningSurface);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'alert-info'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.primarySoft);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'alert-success'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.successSurface);

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('Data Display, Avatar, Toast, and SectionHeader', () => {
    it('renders KeyValueRow, MetricTile, ProgressBar, AvatarBadge, ToastBanner, and SectionHeader', async () => {
      const onAction = jest.fn();
      const tree = await renderWithTheme(
        <>
          <SectionHeader
            testID="sec-header"
            title="Cần xử lý"
            actionLabel="Xem tất cả"
            onActionPress={onAction}
          />
          <SectionHeader
            testID="sec-badge-header"
            title="Tiến độ"
            rightAccessory={<StatusBadge label="7/9 nhóm" tone="ok" />}
          />
          <KeyValueRow testID="kv-row" label="Mã hồ sơ" value="HS-2026-01952" />
          <KeyValueRow
            testID="kv-node"
            label="Trạng thái"
            showDivider={false}
            value={<Text testID="kv-custom">Đạt</Text>}
          />
          <MetricTile testID="metric-surface" label="Đang chờ" value={2} />
          <MetricTile
            testID="metric-subtle"
            label="UAS7"
            value="24 / 42"
            variant="subtle"
          />
          <ProgressBar testID="prog-bar" progress={140} />
          <ProgressBar testID="prog-neg" progress={-10} color="#16211F" />
          <ProgressBar testID="prog-nan" progress={Number.NaN} />
          <AvatarBadge
            testID="avatar-doc"
            name="Nguyễn Minh An"
            variant="doctor"
          />
          <AvatarBadge testID="avatar-one" name="An" variant="patient" />
          <AvatarBadge testID="avatar-empty" name="   " variant="patient" />
          <AvatarBadge
            testID="avatar-pt"
            initials="NM"
            variant="patient"
            size={38}
          />
          <ToastBanner testID="toast-on" visible message="Đã lưu bản nháp" />
          <ToastBanner
            testID="toast-ok"
            visible
            tone="success"
            message="Hoàn tất"
          />
          <ToastBanner
            testID="toast-err"
            visible
            tone="danger"
            message="Thất bại"
          />
          <ToastBanner testID="toast-off" visible={false} message="Ẩn" />
        </>,
      );

      const actionBtn = findPressableByTestId(tree, 'sec-header-action');
      expect(
        getFlattenedStyle(actionBtn, true).minHeight,
      ).toBeGreaterThanOrEqual(48);
      await act(async () => {
        actionBtn.props.onPress();
      });
      expect(onAction).toHaveBeenCalledTimes(1);

      expect(
        tree.root.findAllByProps({ testID: 'kv-custom' }).length,
      ).toBeGreaterThan(0);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'metric-subtle'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.surfaceSubtle);

      expect(
        findStyledByTestId(tree, 'prog-bar').props.accessibilityValue,
      ).toEqual({ min: 0, max: 100, now: 100 });
      expect(
        findStyledByTestId(tree, 'prog-neg').props.accessibilityValue,
      ).toEqual({ min: 0, max: 100, now: 0 });
      expect(
        findStyledByTestId(tree, 'prog-nan').props.accessibilityValue,
      ).toEqual({ min: 0, max: 100, now: 0 });

      const docAvatar = findStyledByTestId(tree, 'avatar-doc');
      expect(getFlattenedStyle(docAvatar).backgroundColor).toBe(
        defaultThemeTokens.colors.secondary,
      );
      expect(docAvatar.findByType(Text).props.children).toBe('MA');
      expect(
        findStyledByTestId(tree, 'avatar-one').findByType(Text).props.children,
      ).toBe('AN');
      expect(
        findStyledByTestId(tree, 'avatar-empty').findByType(Text).props
          .children,
      ).toBe('?');

      const ptAvatar = findStyledByTestId(tree, 'avatar-pt');
      expect(getFlattenedStyle(ptAvatar).backgroundColor).toBe(
        defaultThemeTokens.colors.primarySoft,
      );

      expect(
        tree.root.findAllByProps({ testID: 'toast-on' }).length,
      ).toBeGreaterThan(0);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'toast-ok')).backgroundColor,
      ).toBe(defaultThemeTokens.colors.success);
      expect(
        getFlattenedStyle(findStyledByTestId(tree, 'toast-err'))
          .backgroundColor,
      ).toBe(defaultThemeTokens.colors.danger);
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' && node.props.testID === 'toast-off',
        ).length,
      ).toBe(0);

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders AvatarBadge image when imageUrl is provided and falls back to initials on empty/error', async () => {
      const tree = await renderWithTheme(
        <>
          <AvatarBadge
            testID="avatar-img"
            name="Nguyễn Minh An"
            imageUrl="https://example.com/avatar.jpg"
            variant="patient"
            size={52}
          />
          <AvatarBadge
            name="Trần Bình"
            imageUrl="https://example.com/no-testid.jpg"
            variant="patient"
          />
          <AvatarBadge
            testID="avatar-blank-url"
            name="Lê Hoa"
            imageUrl="   "
            variant="patient"
          />
        </>,
      );

      const avatarImage = tree.root.findByProps({
        testID: 'avatar-img-image',
      });
      expect(avatarImage.props.source).toEqual({
        uri: 'https://example.com/avatar.jpg',
      });

      // Fallback when image fails to load
      await act(async () => {
        avatarImage.props.onError();
      });
      const fallbackAvatar = findStyledByTestId(tree, 'avatar-img');
      expect(fallbackAvatar.findByType(Text).props.children).toBe('MA');
      expect(
        tree.root.findAllByProps({ testID: 'avatar-img-image' }).length,
      ).toBe(0);

      // Avatar without testID still renders an Image
      expect(tree.root.findAllByType(Image).length).toBe(1);

      // Whitespace-only imageUrl falls back immediately to initials
      expect(
        findStyledByTestId(tree, 'avatar-blank-url').findByType(Text).props
          .children,
      ).toBe('LH');

      await act(async () => {
        tree.unmount();
      });
    });
  });
});
