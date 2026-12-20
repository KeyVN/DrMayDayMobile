import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  BottomSheetModal,
  DatePickerField,
  formatDisplayDate,
  formatLocalYmd,
} from '../../../src/core/ui';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function renderWithTheme(ui: React.ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('DatePickerField (Warm Paper V3 pure-JS)', () => {
  jest.setTimeout(15000);
  it('displays DD/MM/YYYY while emitting canonical YYYY-MM-DD on calendar day pick', async () => {
    const onChange = jest.fn();
    const screen = await renderWithTheme(
      <DatePickerField
        testID="followup-date"
        label="Ngày hẹn"
        value="2026-10-13"
        onChange={onChange}
      />,
    );

    expect(screen.getByTestId('followup-date-display')).toHaveTextContent(
      '13/10/2026',
    );

    await fireEvent.press(screen.getByTestId('followup-date'));
    expect(screen.getByTestId('followup-date-calendar-grid')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('followup-date-day-2026-10-20'));
    expect(onChange).toHaveBeenCalledWith('2026-10-20');
    await screen.unmount();
  });

  it('supports quick Month / Year switching and Today button', async () => {
    const onChange = jest.fn();
    const screen = await renderWithTheme(
      <DatePickerField
        testID="bhyt-date"
        label="Hạn BHYT"
        value="2026-05-10"
        onChange={onChange}
      />,
    );

    await fireEvent.press(screen.getByTestId('bhyt-date'));
    await fireEvent.press(screen.getByTestId('bhyt-date-toggle-month-year'));
    expect(screen.getByTestId('bhyt-date-month-year-panel')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('bhyt-date-year-2028'));
    await fireEvent.press(screen.getByTestId('bhyt-date-month-12'));
    expect(screen.getByTestId('bhyt-date-calendar-grid')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('bhyt-date-day-2028-12-31'));
    expect(onChange).toHaveBeenCalledWith('2028-12-31');

    await fireEvent.press(screen.getByTestId('bhyt-date'));
    await fireEvent.press(screen.getByTestId('bhyt-date-today-btn'));
    expect(onChange).toHaveBeenLastCalledWith(formatLocalYmd(new Date()));
    await screen.unmount();
  });

  it('preserves ISO datetime output in valueMode="iso" while displaying DD/MM/YYYY', async () => {
    const onChange = jest.fn();
    const screen = await renderWithTheme(
      <DatePickerField
        testID="lesion-date"
        label="Thời điểm khởi phát"
        valueMode="iso"
        value="2026-08-15T10:30:00.000Z"
        onChange={onChange}
      />,
    );

    expect(screen.getByTestId('lesion-date-display')).toHaveTextContent(
      formatDisplayDate('2026-08-15T10:30:00.000Z'),
    );

    await fireEvent.press(screen.getByTestId('lesion-date'));
    await fireEvent.press(screen.getByTestId('lesion-date-day-2026-08-18'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const emitted = onChange.mock.calls[0][0] as string;
    expect(emitted).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(formatDisplayDate(emitted)).toBe('18/08/2026');
    await screen.unmount();
  });

  it('uses local calendar day instead of UTC date prefix for midnight-crossing ISO timestamps', async () => {
    const isoUtcBoundary = '2026-12-09T18:30:00.000Z';
    const expectedLocalYmd = formatLocalYmd(new Date(isoUtcBoundary));
    const [expY, expM, expD] = expectedLocalYmd.split('-');
    const expectedDisplay = `${expD}/${expM}/${expY}`;

    const onChange = jest.fn();
    const screen = await renderWithTheme(
      <DatePickerField
        testID="utc-iso-date"
        label="Thời điểm khởi phát"
        valueMode="iso"
        value={isoUtcBoundary}
        onChange={onChange}
      />,
    );

    expect(screen.getByTestId('utc-iso-date-display')).toHaveTextContent(
      expectedDisplay,
    );

    await fireEvent.press(screen.getByTestId('utc-iso-date'));
    await fireEvent.press(
      screen.getByTestId(`utc-iso-date-day-${expectedLocalYmd}`),
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(formatDisplayDate(onChange.mock.calls[0][0] as string)).toBe(
      expectedDisplay,
    );
    await screen.unmount();
  });

  it('switches to inline calendar inside BottomSheetModal to avoid nested Modal on iOS', async () => {
    const onChange = jest.fn();
    const screen = await renderWithTheme(
      <BottomSheetModal visible onClose={jest.fn()} title="Sheet">
        <DatePickerField
          testID="stop-med-date"
          label="Ngừng từ ngày"
          value="2026-09-10"
          onChange={onChange}
        />
        <Text>Footer</Text>
      </BottomSheetModal>,
    );

    await fireEvent.press(screen.getByTestId('stop-med-date'));
    expect(screen.getByTestId('stop-med-date-inline-panel')).toBeTruthy();
    expect(screen.queryByTestId('stop-med-date-sheet')).toBeNull();

    await fireEvent.press(screen.getByTestId('stop-med-date-day-2026-09-14'));
    expect(onChange).toHaveBeenCalledWith('2026-09-14');
    await screen.unmount();
  });

  it('preserves testID error slot and onChangeText compatibility for regression tests', async () => {
    const onChange = jest.fn();
    const screen = await renderWithTheme(
      <DatePickerField
        testID="compat-date"
        label="Ngày"
        value=""
        errorMessage="Ngày không hợp lệ"
        onChange={onChange}
      />,
    );

    expect(screen.getByTestId('compat-date-error')).toHaveTextContent(
      'Ngày không hợp lệ',
    );
    await fireEvent.changeText(screen.getByTestId('compat-date'), '2026-11-05');
    expect(onChange).toHaveBeenCalledWith('2026-11-05');
    await screen.unmount();
  });

  it('hides YYYY-MM-DD format hints in placeholder and helperText while preserving normal helperText', async () => {
    const screen = await renderWithTheme(
      <DatePickerField
        testID="format-hint-date"
        label="Ngày sinh"
        value=""
        placeholder="YYYY-MM-DD"
        helperText="Nhập theo định dạng YYYY-MM-DD"
        onChange={jest.fn()}
      />,
    );

    expect(screen.queryByTestId('format-hint-date-helper')).toBeNull();
    expect(screen.getByTestId('format-hint-date-display')).toHaveTextContent(
      '',
    );
    await screen.unmount();

    const normalScreen = await renderWithTheme(
      <DatePickerField
        testID="normal-helper-date"
        label="Ngày khám"
        value=""
        helperText="Chọn ngày tái khám dự kiến"
        onChange={jest.fn()}
      />,
    );

    expect(
      normalScreen.getByTestId('normal-helper-date-helper'),
    ).toHaveTextContent('Chọn ngày tái khám dự kiến');
    await normalScreen.unmount();
  });
});
