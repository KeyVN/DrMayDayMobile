import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  BODY_PARTS,
  BodyMapSvg,
} from '../../../src/features/lesion/components/BodyMapSvg';

function StatefulBodyMapHarness({
  onSelectSpy,
}: {
  onSelectSpy: (bodyPart: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <ThemeProvider>
      <BodyMapSvg
        selectedBodyPart={selected}
        onSelectBodyPart={part => {
          setSelected(part);
          onSelectSpy(part);
        }}
      />
    </ThemeProvider>
  );
}

describe('BodyMapSvg', () => {
  it('syncs two-way between SVG regions and quick-select chips', async () => {
    const onSelectSpy = jest.fn();
    const screen = await render(
      <StatefulBodyMapHarness onSelectSpy={onSelectSpy} />,
    );

    // 1. Tap an SVG region -> syncs chip & summary
    const leftArmRegion = screen.getByTestId('bodymap-region-left_arm');
    await fireEvent(leftArmRegion, 'press');

    expect(onSelectSpy).toHaveBeenCalledWith('left_arm');
    expect(
      screen.getByTestId('bodymap-chip-left_arm').props.accessibilityState,
    ).toMatchObject({ selected: true, disabled: false });
    expect(screen.getByTestId('bodymap-selected-summary')).toHaveTextContent(
      'Vị trí đã chọn: Tay trái',
    );

    // 2. Tap a back-only chip -> switches to back side and syncs SVG region
    const upperBackChip = screen.getByTestId('bodymap-chip-upper_back');
    await fireEvent.press(upperBackChip);

    expect(onSelectSpy).toHaveBeenCalledWith('upper_back');
    expect(screen.getByTestId('bodymap-canvas-back')).toBeTruthy();
    expect(
      screen.getByTestId('bodymap-region-upper_back').props.accessibilityState,
    ).toMatchObject({ selected: true, disabled: false });
  });

  it('attaches accessibilityLabel and accessibilityRole to all regions and chips per ADR-0003', async () => {
    const screen = await render(
      <ThemeProvider>
        <BodyMapSvg selectedBodyPart={null} onSelectBodyPart={jest.fn()} />
      </ThemeProvider>,
    );

    for (const part of BODY_PARTS) {
      const chip = screen.getByTestId(`bodymap-chip-${part.id}`);
      expect(chip.props.accessibilityRole).toBe('button');
      expect(chip.props.accessibilityLabel).toBe(`Chọn nhanh ${part.label}`);

      if (part.sides.includes('front')) {
        const region = screen.getByTestId(`bodymap-region-${part.id}`);
        expect(region.props.accessibilityRole).toBe('button');
        expect(region.props.accessibilityLabel).toBe(
          `Vùng cơ thể: ${part.label}`,
        );
      }
    }
  });
});
