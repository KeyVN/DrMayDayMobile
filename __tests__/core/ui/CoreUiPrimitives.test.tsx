import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import {
  useAutoScrollFocusedInput,
  type ScrollViewInstance,
} from '../../../src/core/ui/useKeyboardAvoidance';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createClinicalHeaderOptions } from '../../../src/core/navigation/headerOptions';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { defaultThemeTokens } from '../../../src/core/theme/tokens';
import { AppIcon } from '../../../src/core/ui/AppIcon';
import { LargeButton } from '../../../src/core/ui/LargeButton';
import { ErrorBanner } from '../../../src/core/ui/ErrorBanner';
import { SuccessBanner } from '../../../src/core/ui/SuccessBanner';
import { OfflineBanner } from '../../../src/core/ui/OfflineBanner';
import { FormField } from '../../../src/core/ui/FormField';
import { ScreenContainer } from '../../../src/core/ui/ScreenContainer';
import { StateView } from '../../../src/core/ui/StateView';
import * as QueryPersistProvider from '../../../src/core/storage/QueryPersistProvider';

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

function getButtonNode(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  const matches = tree.root.findAllByProps({
    testID,
    accessibilityRole: 'button',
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

describe('Core UI Primitives & Theme', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('LargeButton', () => {
    it('enforces >= 52dp touch target and triggers onPress', async () => {
      const onPress = jest.fn();
      const tree = await renderWithTheme(
        <LargeButton
          testID="btn-submit"
          label="Lưu bệnh án"
          onPress={onPress}
        />,
      );

      const pressable = getButtonNode(tree, 'btn-submit');
      const flatStyle = getFlattenedStyle(pressable);

      expect(flatStyle.minHeight).toBeGreaterThanOrEqual(52);
      expect(defaultThemeTokens.touchTarget.min).toBeGreaterThanOrEqual(48);

      await act(async () => {
        pressable.props.onPress();
      });
      expect(onPress).toHaveBeenCalledTimes(1);

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders disabled state when disabled or offline-locked', async () => {
      const onPress = jest.fn();
      const tree = await renderWithTheme(
        <LargeButton
          testID="btn-disabled"
          label="Gửi dữ liệu"
          onPress={onPress}
          disabled
        />,
      );

      const pressable = getButtonNode(tree, 'btn-disabled');
      expect(pressable.props.disabled).toBe(true);
      expect(pressable.props.accessibilityState).toEqual({
        disabled: true,
        busy: false,
      });

      const flatStyle = getFlattenedStyle(pressable, true);
      expect(flatStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.disabledBackground,
      );

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders loading spinner and busy accessibility state', async () => {
      const tree = await renderWithTheme(
        <LargeButton
          testID="btn-loading"
          label="Đang gửi..."
          onPress={jest.fn()}
          variant="danger"
          loading
        />,
      );

      const pressable = getButtonNode(tree, 'btn-loading');
      expect(pressable.props.disabled).toBe(true);
      expect(pressable.props.accessibilityState).toEqual({
        disabled: true,
        busy: true,
      });
      expect(
        tree.root.findAllByProps({ testID: 'btn-loading-spinner' }).length,
      ).toBeGreaterThan(0);

      await act(async () => {
        tree.unmount();
      });
    });

    it('supports secondary and outline variants', async () => {
      const tree = await renderWithTheme(
        <>
          <LargeButton
            testID="btn-secondary"
            label="Phụ"
            variant="secondary"
            onPress={jest.fn()}
          />
          <LargeButton
            testID="btn-outline"
            label="Viền"
            variant="outline"
            onPress={jest.fn()}
          />
        </>,
      );

      const secStyle = getFlattenedStyle(getButtonNode(tree, 'btn-secondary'));
      const outStyle = getFlattenedStyle(getButtonNode(tree, 'btn-outline'));

      expect(secStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.secondary,
      );
      expect(outStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.background,
      );
      expect(outStyle.borderColor).toBe(defaultThemeTokens.colors.primary);

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('ErrorBanner', () => {
    it('renders nothing when message is null or empty', async () => {
      const tree = await renderWithTheme(<ErrorBanner message={null} />);
      expect(tree.root.findAllByProps({ testID: 'error-banner' }).length).toBe(
        0,
      );

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders error message and >= 48dp Retry button', async () => {
      const onRetry = jest.fn();
      const tree = await renderWithTheme(
        <ErrorBanner message="Không thể kết nối máy chủ." onRetry={onRetry} />,
      );

      const banner = tree.root.findByProps({
        testID: 'error-banner',
        accessibilityRole: 'alert',
      });
      const texts = banner.findAllByType(Text).map(node => node.props.children);
      expect(texts).toContain('Không thể kết nối máy chủ.');

      const retryBtn = getButtonNode(tree, 'error-banner-retry');
      const retryStyle = getFlattenedStyle(retryBtn);
      expect(retryStyle.minHeight).toBeGreaterThanOrEqual(48);

      await act(async () => {
        retryBtn.props.onPress();
      });
      expect(onRetry).toHaveBeenCalledTimes(1);

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('OfflineBanner', () => {
    it('hides when online and renders read-only warning when offline prop is true', async () => {
      const onlineTree = await renderWithTheme(
        <OfflineBanner isOffline={false} />,
      );
      expect(
        onlineTree.root.findAllByProps({ testID: 'offline-banner' }).length,
      ).toBe(0);
      await act(async () => {
        onlineTree.unmount();
      });

      const offlineTree = await renderWithTheme(<OfflineBanner isOffline />);
      const banner = offlineTree.root.findByProps({
        testID: 'offline-banner',
        accessibilityRole: 'alert',
      });
      const text = banner.findByType(Text).props.children;
      expect(text).toContain('Đang ngoại tuyến');
      expect(text).toContain('Chế độ chỉ đọc');
      await act(async () => {
        offlineTree.unmount();
      });
    });

    it('falls back to useNetworkStatus when isOffline prop is omitted', async () => {
      jest
        .spyOn(QueryPersistProvider, 'useNetworkStatus')
        .mockReturnValue({ isOnline: false, isOffline: true });

      const tree = await renderWithTheme(<OfflineBanner />);
      expect(
        tree.root.findAllByProps({
          testID: 'offline-banner',
          accessibilityRole: 'alert',
        }).length,
      ).toBeGreaterThan(0);

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('FormField', () => {
    it('renders required label, helper text, and >= 48dp input', async () => {
      const tree = await renderWithTheme(
        <FormField
          testID="input-phone"
          label="Số điện thoại"
          required
          helperText="Nhập 10 chữ số"
        />,
      );

      const labels = tree.root.findAllByType(Text).map(n => n.props.children);
      expect(labels).toContain('Số điện thoại *');
      expect(labels).toContain('Nhập 10 chữ số');

      const input = tree.root.findByType(TextInput);
      const inputStyle = StyleSheet.flatten(input.props.style);
      expect(inputStyle.minHeight).toBeGreaterThanOrEqual(48);

      await act(async () => {
        tree.unmount();
      });
    });

    it('shows errorMessage instead of helperText and highlights border', async () => {
      const tree = await renderWithTheme(
        <FormField
          testID="input-name"
          label="Họ và tên"
          helperText="Theo CMND/CCCD"
          errorMessage="Vui lòng nhập họ tên"
        />,
      );

      expect(
        tree.root.findAllByProps({ testID: 'input-name-error' }).length,
      ).toBeGreaterThan(0);
      expect(
        tree.root.findAllByProps({ testID: 'input-name-helper' }).length,
      ).toBe(0);

      const input = tree.root.findByType(TextInput);
      const inputStyle = StyleSheet.flatten(input.props.style);
      expect(inputStyle.borderColor).toBe(defaultThemeTokens.colors.danger);

      await act(async () => {
        tree.unmount();
      });
    });
  });

  describe('ScreenContainer & StateView', () => {
    it('renders OfflineBanner inside ScreenContainer when offline', async () => {
      const tree = await renderWithTheme(
        <ScreenContainer isOffline>
          <Text testID="screen-child">Nội dung</Text>
        </ScreenContainer>,
      );

      expect(
        tree.root.findAllByProps({
          testID: 'offline-banner',
          accessibilityRole: 'alert',
        }).length,
      ).toBeGreaterThan(0);
      expect(
        tree.root.findAllByProps({ testID: 'screen-child' }).length,
      ).toBeGreaterThan(0);

      await act(async () => {
        tree.unmount();
      });
    });

    it('configures KeyboardAvoidingView offset, automaticallyAdjustKeyboardInsets, and cleans up Keyboard listeners', async () => {
      const removeSpy = jest.fn();
      const addListenerSpy = jest
        .spyOn(Keyboard, 'addListener')
        .mockImplementation((_eventName, _listener) => {
          return { remove: removeSpy } as unknown as ReturnType<
            typeof Keyboard.addListener
          >;
        });

      const tree = await renderWithTheme(
        <ScreenContainer edges={['left', 'right']} keyboardVerticalOffset={88}>
          <FormField testID="kb-input" label="Ghi chú" value="" />
        </ScreenContainer>,
      );

      expect(addListenerSpy.mock.calls.length).toBeGreaterThanOrEqual(2);

      const kav = tree.root.findByType(KeyboardAvoidingView);
      const scrollView = tree.root.findByType(ScrollView);
      if (Platform.OS === 'ios') {
        expect(kav.props.keyboardVerticalOffset).toBe(88);
        expect(scrollView.props.automaticallyAdjustKeyboardInsets).toBe(true);
      }

      await act(async () => {
        tree.unmount();
      });
      expect(removeSpy).toHaveBeenCalledTimes(addListenerSpy.mock.calls.length);
    });

    it('scrolls obscured focused input above keyboard and falls back to currentlyFocusedInput after blur', async () => {
      jest.useFakeTimers();
      try {
        jest.spyOn(Dimensions, 'get').mockReturnValue({
          width: 390,
          height: 800,
          scale: 2,
          fontScale: 1,
        });
        const scrollToMock = jest.fn();
        const scrollRef: React.RefObject<ScrollViewInstance | null> = {
          current: { scrollTo: scrollToMock } as unknown as ScrollViewInstance,
        };

        let capturedActions:
          | ReturnType<typeof useAutoScrollFocusedInput>['keyboardScrollValue']
          | null = null;

        function Harness({ kbHeight }: { kbHeight: number }) {
          const { keyboardScrollValue } = useAutoScrollFocusedInput(
            scrollRef,
            kbHeight,
          );
          capturedActions = keyboardScrollValue;
          return <Text>Harness</Text>;
        }

        const tree = await renderWithTheme(<Harness kbHeight={300} />);
        // visibleBottom = 800 - 300 - 28 = 472

        const visibleNode = {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => cb(0, 300, 350, 50),
        };
        await act(async () => {
          capturedActions?.registerFocusedNode(visibleNode);
          jest.advanceTimersByTime(70);
        });
        expect(scrollToMock).not.toHaveBeenCalled();

        const obscuredNode = {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => cb(0, 500, 350, 52),
        };
        await act(async () => {
          capturedActions?.registerFocusedNode(obscuredNode);
          jest.advanceTimersByTime(70);
        });
        // 500 + 52 - 472 = 80
        expect(scrollToMock).toHaveBeenCalledWith({ y: 80, animated: true });

        scrollToMock.mockClear();
        const rawFocusedPinInput = {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => cb(0, 540, 350, 48),
        };
        const stateObj = (
          TextInput as unknown as {
            State?: { currentlyFocusedInput?: () => unknown };
          }
        ).State;
        const stateSpy = stateObj?.currentlyFocusedInput
          ? jest
              .spyOn(stateObj, 'currentlyFocusedInput')
              .mockReturnValue(rawFocusedPinInput)
          : null;

        await act(async () => {
          capturedActions?.unregisterFocusedNode(obscuredNode);
        });
        await act(async () => {
          tree.update(
            <SafeAreaProvider initialMetrics={initialMetrics}>
              <ThemeProvider>
                <Harness kbHeight={320} />
              </ThemeProvider>
            </SafeAreaProvider>,
          );
        });
        await act(async () => {
          jest.advanceTimersByTime(70);
        });
        if (stateSpy) {
          // visibleBottom = 800 - 320 - 28 = 452; 540 + 48 - 452 = 136
          expect(scrollToMock).toHaveBeenCalledWith({ y: 136, animated: true });
        }

        await act(async () => {
          tree.unmount();
        });
      } finally {
        jest.useRealTimers();
      }
    });

    it('accounts for extraBottomInset (e.g. sheet footer) when auto-scrolling focused input', async () => {
      jest.useFakeTimers();
      try {
        jest.spyOn(Dimensions, 'get').mockReturnValue({
          width: 390,
          height: 800,
          scale: 2,
          fontScale: 1,
        });
        const scrollToMock = jest.fn();
        const scrollRef: React.RefObject<ScrollViewInstance | null> = {
          current: { scrollTo: scrollToMock } as unknown as ScrollViewInstance,
        };

        let capturedActions:
          | ReturnType<typeof useAutoScrollFocusedInput>['keyboardScrollValue']
          | null = null;

        function Harness() {
          const { keyboardScrollValue } = useAutoScrollFocusedInput(
            scrollRef,
            300,
            80,
          );
          capturedActions = keyboardScrollValue;
          return <Text>Harness</Text>;
        }

        const tree = await renderWithTheme(<Harness />);
        // visibleBottom = 800 - 300 - 28 - 80 = 392
        const coveredByFooterNode = {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => cb(0, 410, 350, 50),
        };
        await act(async () => {
          capturedActions?.registerFocusedNode(coveredByFooterNode);
          jest.advanceTimersByTime(70);
        });
        // 410 + 50 - 392 = 68
        expect(scrollToMock).toHaveBeenCalledWith({ y: 68, animated: true });

        await act(async () => {
          tree.unmount();
        });
      } finally {
        jest.useRealTimers();
      }
    });

    it('renders loading, empty, and error states in StateView', async () => {
      const loadingTree = await renderWithTheme(<StateView status="loading" />);
      expect(
        loadingTree.root.findAllByProps({ testID: 'state-view-loading' })
          .length,
      ).toBeGreaterThan(0);
      await act(async () => {
        loadingTree.unmount();
      });

      const emptyTree = await renderWithTheme(
        <StateView status="empty" emptyDescription="Không tìm thấy hồ sơ." />,
      );
      expect(
        emptyTree.root.findAllByProps({ testID: 'state-view-empty' }).length,
      ).toBeGreaterThan(0);
      await act(async () => {
        emptyTree.unmount();
      });

      const onRetry = jest.fn();
      const errorTree = await renderWithTheme(
        <StateView status="error" errorMessage="Lỗi tải" onRetry={onRetry} />,
      );
      expect(
        errorTree.root.findAllByProps({ testID: 'state-view-error' }).length,
      ).toBeGreaterThan(0);
      const retryBtn = getButtonNode(
        errorTree,
        'state-view-error-banner-retry',
      );
      await act(async () => {
        retryBtn.props.onPress();
      });
      expect(onRetry).toHaveBeenCalledTimes(1);
      await act(async () => {
        errorTree.unmount();
      });
    });
  });

  describe('Wave 1 Additions (AppIcon, Compact Button, FormField Focus & Accessory, Header Options)', () => {
    it('renders AppIcon with vector stroke and accessible defaults', async () => {
      const tree = await renderWithTheme(
        <AppIcon
          testID="test-icon"
          name="stethoscope"
          size={20}
          color={defaultThemeTokens.colors.primary}
        />,
      );

      const svgNodes = tree.root.findAllByProps({
        testID: 'test-icon',
        width: 20,
      });
      expect(svgNodes.length).toBeGreaterThan(0);
      expect(svgNodes[0].props.height).toBe(20);
      expect(svgNodes[0].props.stroke).toBe(defaultThemeTokens.colors.primary);
      expect(svgNodes[0].props.accessible).toBe(false);

      await act(async () => {
        tree.unmount();
      });
    });

    it('supports compact size (>= 48dp) in LargeButton', async () => {
      const tree = await renderWithTheme(
        <LargeButton
          testID="btn-compact"
          label="Lọc"
          size="compact"
          onPress={jest.fn()}
        />,
      );

      const flatStyle = getFlattenedStyle(getButtonNode(tree, 'btn-compact'));
      expect(flatStyle.minHeight).toBe(defaultThemeTokens.touchTarget.min);

      await act(async () => {
        tree.unmount();
      });
    });

    it('handles focus border, placeholder token, and rightAccessory in FormField', async () => {
      const onFocus = jest.fn();
      const onBlur = jest.fn();
      const tree = await renderWithTheme(
        <FormField
          testID="input-focus"
          label="Mật khẩu"
          placeholder="Nhập mật khẩu"
          onFocus={onFocus}
          onBlur={onBlur}
        />,
      );

      const input = tree.root.findByType(TextInput);
      expect(input.props.placeholderTextColor).toBe(
        defaultThemeTokens.colors.textPlaceholder,
      );
      expect(StyleSheet.flatten(input.props.style).borderColor).toBe(
        defaultThemeTokens.colors.border,
      );

      await act(async () => {
        input.props.onFocus({});
      });
      expect(onFocus).toHaveBeenCalledTimes(1);
      expect(
        StyleSheet.flatten(tree.root.findByType(TextInput).props.style)
          .borderColor,
      ).toBe(defaultThemeTokens.colors.primary);

      await act(async () => {
        tree.root.findByType(TextInput).props.onBlur({});
      });
      expect(onBlur).toHaveBeenCalledTimes(1);

      await act(async () => {
        tree.unmount();
      });

      const accessoryTree = await renderWithTheme(
        <FormField
          testID="input-with-accessory"
          label="Mật khẩu"
          rightAccessory={<Text testID="accessory-node">Hiện</Text>}
        />,
      );
      expect(
        accessoryTree.root.findAllByProps({ testID: 'accessory-node' }).length,
      ).toBeGreaterThan(0);

      await act(async () => {
        accessoryTree.unmount();
      });
    });

    it('builds clinical stack header options from theme tokens', () => {
      const options = createClinicalHeaderOptions(defaultThemeTokens);
      expect(options.headerShadowVisible).toBe(false);
      expect(options.headerTintColor).toBe(defaultThemeTokens.colors.text);
      expect(options.headerStyle).toEqual({
        backgroundColor: defaultThemeTokens.colors.background,
      });
      expect(options.contentStyle).toEqual({
        backgroundColor: defaultThemeTokens.colors.background,
      });
    });

    it('exposes Warm Paper & Ink V3 palette, BeVietnamPro fonts, and radii', () => {
      expect(defaultThemeTokens.colors.background).toBe('#FDFCFA');
      expect(defaultThemeTokens.colors.surfaceSubtle).toBe('#F3F0EA');
      expect(defaultThemeTokens.colors.border).toBe('#E6E2DA');
      expect(defaultThemeTokens.colors.text).toBe('#16211F');
      expect(defaultThemeTokens.colors.primary).toBe('#1F7D86');
      expect(defaultThemeTokens.colors.primaryDark).toBe('#17666E');
      expect(defaultThemeTokens.colors.danger).toBe('#C8402F');
      expect(defaultThemeTokens.colors.hisBg).toBe('#FFF7D9');
      expect(defaultThemeTokens.colors.patientSourceBg).toBe('#EEF4FB');
      expect(defaultThemeTokens.colors.systemSourceBg).toBe('#EDF8F0');
      expect(defaultThemeTokens.radii.card).toBe(19);
      expect(defaultThemeTokens.radii.hero).toBe(24);
      expect(defaultThemeTokens.radii.pill).toBe(999);
      expect(defaultThemeTokens.typography.fontFamily).toEqual({
        regular: 'BeVietnamPro-Regular',
        medium: 'BeVietnamPro-Medium',
        semibold: 'BeVietnamPro-SemiBold',
        bold: 'BeVietnamPro-Bold',
        extrabold: 'BeVietnamPro-ExtraBold',
      });
    });

    it('renders all V3 AppIcon glyphs without error', async () => {
      const v3Icons = [
        'home',
        'users',
        'clock',
        'plus',
        'search',
        'edit',
        'check',
        'chevron-left',
        'more-vertical',
        'shield-alert',
        'pen-tool',
        'layers',
        'menu',
      ] as const;

      const tree = await renderWithTheme(
        <>
          {v3Icons.map(name => (
            <AppIcon key={name} testID={`icon-${name}`} name={name} />
          ))}
        </>,
      );

      for (const name of v3Icons) {
        expect(
          tree.root.findAllByProps({ testID: `icon-${name}` }).length,
        ).toBeGreaterThan(0);
      }

      await act(async () => {
        tree.unmount();
      });
    });

    it('supports surface and dark variants in LargeButton', async () => {
      const tree = await renderWithTheme(
        <>
          <LargeButton
            testID="btn-surface"
            label="Dữ liệu đã khai"
            variant="surface"
            onPress={jest.fn()}
          />
          <LargeButton
            testID="btn-dark"
            label="Tiếp tục"
            variant="dark"
            onPress={jest.fn()}
          />
        </>,
      );

      const surfaceStyle = getFlattenedStyle(
        getButtonNode(tree, 'btn-surface'),
      );
      const darkStyle = getFlattenedStyle(getButtonNode(tree, 'btn-dark'));

      expect(surfaceStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.surface,
      );
      expect(surfaceStyle.borderColor).toBe(defaultThemeTokens.colors.border);
      expect(surfaceStyle.minHeight).toBeGreaterThanOrEqual(52);
      expect(darkStyle.backgroundColor).toBe(
        defaultThemeTokens.colors.secondary,
      );

      await act(async () => {
        tree.unmount();
      });
    });

    it('supports optional unitLabel and prefillBadge in FormField', async () => {
      const tree = await renderWithTheme(
        <FormField
          testID="input-onset"
          label="Thời gian từ khởi phát"
          unitLabel="tuần"
          prefillBadge="BN nhập"
          value="8"
        />,
      );

      const textValues = tree.root
        .findAllByType(Text)
        .map(node => node.props.children);
      expect(textValues).toContain('tuần');
      expect(textValues).toContain('BN nhập');

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders SuccessBanner with clipped accent stripe and hides when empty', async () => {
      const emptyTree = await renderWithTheme(
        <SuccessBanner testID="test-success-banner" message={null} />,
      );
      expect(
        emptyTree.root
          .findAllByProps({ testID: 'test-success-banner' })
          .filter(node => typeof node.type === 'string'),
      ).toHaveLength(0);
      await act(async () => {
        emptyTree.unmount();
      });

      const tree = await renderWithTheme(
        <SuccessBanner
          testID="test-success-banner"
          message="Đổi mật khẩu thành công. Vui lòng đăng nhập lại."
        />,
      );
      const container = tree.root
        .findAllByProps({ testID: 'test-success-banner' })
        .find(node => typeof node.type === 'string');
      expect(container).toBeTruthy();
      const flattened = getFlattenedStyle(container!);
      expect(flattened.overflow).toBe('hidden');
      expect(flattened.borderWidth).toBe(1);
      expect(flattened.borderLeftWidth).toBeUndefined();
      const texts = tree.root
        .findAllByType(Text)
        .map(node => node.props.children);
      expect(texts).toContain('Thành công');
      expect(texts).toContain(
        'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.',
      );
      await act(async () => {
        tree.unmount();
      });
    });
  });
});
