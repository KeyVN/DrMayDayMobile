import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  HIDDEN_TAB_BAR_RECORD_ROUTES,
  shouldHidePatientTabBar,
} from '../../../src/core/navigation/PatientTabs';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import type { SectionMapItem } from '../../../src/features/dynamic-form/components/SectionMapSheet';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TONES,
  SLIDE_TYPOGRAPHY,
  SlideDashedButton,
  SlideFlowShell,
  SlideHeroBanner,
  SlideNoteCallout,
  SlideOptionCard,
  SlidePillBadge,
  SlideSectionMapView,
  SlideStepper,
  SlideThreeLevelScale,
  resolveSlideToneForTemplate,
} from '../../../src/features/patient-screening/ui';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function renderWithSafeArea(element: React.ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>{element}</ThemeProvider>
    </SafeAreaProvider>,
  );
}

const MAP_ITEMS: SectionMapItem[] = [
  {
    id: 'a1',
    index: 0,
    title: 'A.1 Thời gian diễn biến',
    status: 'completed',
  },
  {
    id: 'a2',
    index: 1,
    title: 'A.2 Biểu hiện tại Da',
    status: 'current',
  },
  {
    id: 'a3',
    index: 2,
    title: 'A.3 Biểu hiện Hô hấp',
    status: 'pending',
  },
];

describe('Slide 17 Design System Primitives', () => {
  it('defines canonical 3-tone palette, typography >= 15px body, and touch target >= 52px', () => {
    expect(SLIDE_COLORS.background).toBe('#FFFFFF');
    expect(SLIDE_TONES.danger.solid).toBe('#C8402F');
    expect(SLIDE_TONES.danger.soft).toBe('#FDF2F0');
    expect(SLIDE_TONES.teal.solid).toBe('#1F7D86');
    expect(SLIDE_TONES.teal.soft).toBe('#EEF6F7');
    expect(SLIDE_TONES.ink.solid).toBe('#16211F');
    expect(SLIDE_TONES.ink.soft).toBe('#F1EEE8');
    expect(SLIDE_TYPOGRAPHY.body.fontSize).toBeGreaterThanOrEqual(15);
    expect(SLIDE_TYPOGRAPHY.questionTitle.fontSize).toBeGreaterThanOrEqual(22);
    expect(SLIDE_TYPOGRAPHY.questionTitle.fontSize).toBeLessThanOrEqual(24);
    expect(SLIDE_TYPOGRAPHY.fontFamily.regular).toBe('BeVietnamPro-Regular');
    expect(SLIDE_METRICS.touchMin).toBeGreaterThanOrEqual(52);
    expect(SLIDE_METRICS.progressHeight).toBeGreaterThanOrEqual(3);
    expect(SLIDE_METRICS.progressHeight).toBeLessThanOrEqual(4);
    expect(SLIDE_METRICS.selectedBorderWidth).toBe(1.5);
  });

  it('resolves template tone correctly for acute (teal) vs chronic (ink)', () => {
    expect(
      resolveSlideToneForTemplate({
        id: 'tmpl-acute-a-fallback-v1',
        name: 'Phiếu khai báo mày đay cấp (A.1–A.9)',
      }),
    ).toBe('teal');
    expect(
      resolveSlideToneForTemplate({
        id: 'tmpl-chronic-b-fallback-v1',
        name: 'Phiếu khai báo mày đay mạn tính (B.1–B.10)',
      }),
    ).toBe('ink');
    expect(resolveSlideToneForTemplate({ id: 'MAN_TU_KHAI' })).toBe('ink');
    expect(resolveSlideToneForTemplate(null)).toBe('teal');
  });

  it('hides patient bottom tab bar only for step-by-step flow routes', () => {
    for (const route of HIDDEN_TAB_BAR_RECORD_ROUTES) {
      expect(shouldHidePatientTabBar(route)).toBe(true);
    }
    expect(shouldHidePatientTabBar('MedicalRecordHistory')).toBe(false);
    expect(shouldHidePatientTabBar('MedicalRecordDetail')).toBe(false);
    expect(shouldHidePatientTabBar(undefined)).toBe(false);
  });

  it('renders SlideFlowShell with progress bar, split back footer, map button, and secondary action', async () => {
    const onBack = jest.fn();
    const onPrimaryPress = jest.fn();
    const onSecondaryPress = jest.fn();
    const onOpenMap = jest.fn();

    const view = await renderWithSafeArea(
      <SlideFlowShell
        testID="shell"
        tone="teal"
        progress={0.4}
        eyebrow="A.1 THỜI GIAN"
        badges={<SlidePillBadge label="BA CẤP" variant="acute" />}
        title="Đợt này xuất hiện từ khi nào?"
        subtitle="Chọn mốc gần nhất để dễ đối chiếu."
        footerSplitBack
        onBack={onBack}
        onOpenMap={onOpenMap}
        primaryLabel="Tiếp tục"
        onPrimaryPress={onPrimaryPress}
        secondaryLabel="Để sau"
        onSecondaryPress={onSecondaryPress}
      >
        <Text>Nội dung câu hỏi</Text>
      </SlideFlowShell>,
    );

    const rootStyle = StyleSheet.flatten(
      view.getByTestId('shell').props.style,
    );
    expect(rootStyle.backgroundColor).toBe('#FFFFFF');
    expect(view.getByTestId('shell-progress-fill')).toBeTruthy();

    await fireEvent.press(view.getByTestId('shell-back-btn'));
    await fireEvent.press(view.getByTestId('shell-map-btn'));
    await fireEvent.press(view.getByTestId('shell-primary-btn'));
    await fireEvent.press(view.getByTestId('shell-secondary-btn'));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onOpenMap).toHaveBeenCalledTimes(1);
    expect(onPrimaryPress).toHaveBeenCalledTimes(1);
    expect(onSecondaryPress).toHaveBeenCalledTimes(1);
    await view.unmount();
  });

  it('renders SlideOptionCard for single/multiple modes with >= 52px height, no shadows, and dangerHighlight', async () => {
    const onPress = jest.fn();
    const view = await renderWithSafeArea(
      <>
        <SlideOptionCard
          testID="opt-single"
          label="Đã chọn"
          description="Mô tả phụ"
          selected
          mode="single"
          tone="teal"
          onPress={onPress}
        />
        <SlideOptionCard
          testID="opt-multi"
          label="Khó thở"
          selected
          mode="multiple"
          dangerHighlight
          onPress={onPress}
        />
      </>,
    );

    const single = view.getByTestId('opt-single');
    const singleStyle = StyleSheet.flatten(single.props.style);
    expect(single.props.accessibilityRole).toBe('radio');
    expect(single.props.accessibilityState.checked).toBe(true);
    expect(singleStyle.minHeight).toBeGreaterThanOrEqual(52);
    expect(singleStyle.borderWidth).toBe(1.5);
    expect(singleStyle.borderColor).toBe(SLIDE_COLORS.teal);
    expect(singleStyle.shadowOpacity).toBeUndefined();
    expect(singleStyle.elevation).toBeUndefined();

    const multi = view.getByTestId('opt-multi');
    const multiStyle = StyleSheet.flatten(multi.props.style);
    expect(multi.props.accessibilityRole).toBe('checkbox');
    expect(multiStyle.borderColor).toBe(SLIDE_COLORS.danger);
    expect(multiStyle.backgroundColor).toBe(SLIDE_COLORS.dangerSoft);

    await fireEvent.press(single);
    await fireEvent.press(multi);
    expect(onPress).toHaveBeenCalledTimes(2);
    await view.unmount();
  });

  it('renders SlideThreeLevelScale and triggers onChange with selected tone state', async () => {
    const onChange = jest.fn();
    const view = await renderWithSafeArea(
      <SlideThreeLevelScale
        testID="scale"
        tone="ink"
        value="worse"
        onChange={onChange}
        options={[
          { value: 'new', label: 'Mới' },
          { value: 'worse', label: 'Tăng nặng' },
          { value: 'same', label: 'Không đổi' },
        ]}
      />,
    );

    expect(
      view.getByTestId('scale-worse').props.accessibilityState.selected,
    ).toBe(true);
    expect(
      view.getByTestId('scale-new').props.accessibilityState.selected,
    ).toBe(false);

    await fireEvent.press(view.getByTestId('scale-new'));
    expect(onChange).toHaveBeenCalledWith('new');
    await view.unmount();
  });

  it('renders SlideHeroBanner, SlideNoteCallout, SlideDashedButton, SlidePillBadge, and SlideStepper', async () => {
    const onDashedPress = jest.fn();
    const onStepChange = jest.fn();

    const view = await renderWithSafeArea(
      <>
        <SlideHeroBanner
          testID="hero"
          tone="danger"
          eyebrow="CẢNH BÁO"
          badgeLabel="MỚI"
          title="Nguy cơ cao — đến viện ngay"
          subtitle="Liên hệ cấp cứu 115"
        />
        <SlideNoteCallout
          testID="note"
          variant="sand"
          title="Lưu ý"
          body="Không nhớ rõ thì để trống."
        />
        <SlideDashedButton
          testID="dashed"
          tone="ink"
          label="+ Thêm thuốc"
          subtitle="Dùng lại từ Bước 3"
          onPress={onDashedPress}
        />
        <SlidePillBadge testID="badge" label="AUTO" variant="auto" />
        <SlideStepper
          testID="stepper"
          label="Số tuần"
          value={14}
          min={1}
          max={15}
          unit="tuần"
          onChange={onStepChange}
        />
      </>,
    );

    expect(
      StyleSheet.flatten(view.getByTestId('hero').props.style).backgroundColor,
    ).toBe(SLIDE_COLORS.danger);
    expect(
      StyleSheet.flatten(view.getByTestId('note').props.style).backgroundColor,
    ).toBe(SLIDE_COLORS.sand);
    expect(
      StyleSheet.flatten(view.getByTestId('dashed').props.style).borderStyle,
    ).toBe('dashed');
    expect(view.getByTestId('badge')).toBeTruthy();

    await fireEvent.press(view.getByTestId('dashed'));
    expect(onDashedPress).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByTestId('stepper-decrement'));
    await fireEvent.press(view.getByTestId('stepper-increment'));
    expect(onStepChange).toHaveBeenNthCalledWith(1, 13);
    expect(onStepChange).toHaveBeenNthCalledWith(2, 15);
    await view.unmount();
  });

  it('respects SlideStepper min/max boundaries', async () => {
    const onChange = jest.fn();
    const view = await renderWithSafeArea(
      <SlideStepper
        testID="stepper-bound"
        value={0}
        min={0}
        max={0}
        onChange={onChange}
      />,
    );

    expect(
      view.getByTestId('stepper-bound-decrement').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      view.getByTestId('stepper-bound-increment').props.accessibilityState
        .disabled,
    ).toBe(true);
    await fireEvent.press(view.getByTestId('stepper-bound-decrement'));
    await fireEvent.press(view.getByTestId('stepper-bound-increment'));
    expect(onChange).not.toHaveBeenCalled();
    await view.unmount();
  });

  it('renders SlideSectionMapView with checkmarks, selects target item, and closes', async () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();

    const hidden = await renderWithSafeArea(
      <SlideSectionMapView
        visible={false}
        tone="teal"
        title="9 phần khai báo"
        items={MAP_ITEMS}
        onSelect={onSelect}
        onClose={onClose}
      />,
    );
    expect(hidden.queryByTestId('slide-section-map')).toBeNull();
    await hidden.unmount();

    const view = await renderWithSafeArea(
      <SlideSectionMapView
        visible
        tone="ink"
        eyebrow="BỆNH ÁN MẠN TÍNH"
        title="3 phần khai báo"
        subtitle="Bạn có thể dừng giữa chừng."
        items={MAP_ITEMS}
        ctaLabel="Tiếp tục phần A.2"
        onSelect={onSelect}
        onClose={onClose}
      />,
    );

    expect(view.getByTestId('slide-section-map-check-a1')).toBeTruthy();
    expect(
      view.getByTestId('slide-section-map-item-a2').props.accessibilityState
        .selected,
    ).toBe(true);

    await fireEvent.press(view.getByTestId('slide-section-map-item-a3'));
    expect(onSelect).toHaveBeenCalledWith(2);
    expect(onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByTestId('slide-section-map-cta-btn'));
    expect(onClose).toHaveBeenCalledTimes(2);
    await view.unmount();
  });
});
