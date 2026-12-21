import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  SectionMapSheet,
  type SectionMapItem,
} from '../../../src/features/dynamic-form/components/SectionMapSheet';

const SAMPLE_ITEMS: SectionMapItem[] = [
  {
    id: 'sec-1',
    index: 0,
    title: 'A.1. Thời gian diễn biến',
    status: 'completed',
    readOnlyLabel: 'Chỉ đọc',
  },
  {
    id: 'sec-2',
    index: 1,
    title: 'A.2. Da',
    status: 'current',
  },
  {
    id: 'sec-3',
    index: 2,
    title: 'A.3. Hô hấp',
    status: 'pending',
  },
];

async function renderSheet(props: React.ComponentProps<typeof SectionMapSheet>) {
  return render(
    <ThemeProvider>
      <SectionMapSheet {...props} />
    </ThemeProvider>,
  );
}

describe('SectionMapSheet', () => {
  it('renders nothing when visible is false', async () => {
    const view = await renderSheet({
      visible: false,
      items: SAMPLE_ITEMS,
      onSelect: jest.fn(),
      onClose: jest.fn(),
    });

    expect(view.queryByTestId('section-map-sheet')).toBeNull();
    await view.unmount();
  });

  it('renders completed, current, and pending items with status badges, check icon, and summary', async () => {
    const view = await renderSheet({
      visible: true,
      items: SAMPLE_ITEMS,
      onSelect: jest.fn(),
      onClose: jest.fn(),
    });

    expect(view.getByTestId('section-map-sheet')).toBeTruthy();
    expect(
      view.getByText('Đã hoàn thành 1 / 3 phần • Đang ở bước 2'),
    ).toBeTruthy();
    expect(view.getByTestId('section-map-sheet-legend-completed')).toBeTruthy();
    expect(view.getByTestId('section-map-sheet-check-sec-1')).toBeTruthy();
    expect(view.queryByTestId('section-map-sheet-check-sec-2')).toBeNull();
    expect(view.queryByTestId('section-map-sheet-check-sec-3')).toBeNull();

    expect(
      view.getByTestId('section-map-sheet-status-sec-1'),
    ).toHaveTextContent('Đã hoàn thành');
    expect(
      view.getByTestId('section-map-sheet-status-sec-2'),
    ).toHaveTextContent('Đang điền');
    expect(
      view.getByTestId('section-map-sheet-status-sec-3'),
    ).toHaveTextContent('Chưa điền');
    expect(view.getByText('Chỉ đọc')).toBeTruthy();

    expect(
      view.getByTestId('section-map-sheet-item-sec-2').props.accessibilityState
        ?.selected,
    ).toBe(true);
    expect(
      view.getByTestId('section-map-sheet-item-sec-3').props.accessibilityState
        ?.selected,
    ).toBe(false);

    await view.unmount();
  });

  it('jumps to selected section index and closes sheet on press', async () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();
    const view = await renderSheet({
      visible: true,
      items: SAMPLE_ITEMS,
      onSelect,
      onClose,
    });

    await fireEvent.press(view.getByTestId('section-map-sheet-item-sec-3'));
    expect(onSelect).toHaveBeenCalledWith(2);
    expect(onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByTestId('section-map-sheet-close-btn'));
    expect(onClose).toHaveBeenCalledTimes(2);

    await view.unmount();
  });
});
