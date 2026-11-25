import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import type { Uas7HistoryEntry } from '../../../src/contracts/uas7.contract';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { Uas7ChartCard } from '../../../src/features/uas7/components/Uas7ChartCard';

const sampleHistory: Uas7HistoryEntry[] = [
  {
    id: '1',
    medical_record_id: 'mr-doc-1',
    score_date: '2026-05-01',
    hss7: 2,
    iss7: 1,
    daily_total: 3,
    note: null,
  },
  {
    id: '2',
    medical_record_id: 'mr-doc-1',
    score_date: '2026-05-02',
    hss7: 3,
    iss7: 2,
    daily_total: 5,
    note: 'Ngứa nhiều',
  },
  {
    id: '3',
    medical_record_id: 'mr-doc-1',
    score_date: '2026-05-03',
    hss7: 2,
    iss7: 2,
    daily_total: 4,
    note: null,
  },
];

async function renderCard(element: React.ReactElement) {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<ThemeProvider>{element}</ThemeProvider>);
  });
  return tree!;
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

describe('Uas7ChartCard (session-decoupled for Patient & Doctor reuse)', () => {
  it('renders daily total, 7-day total, severity band, and switches daily/weekly modes without session', async () => {
    const tree = await renderCard(
      <Uas7ChartCard
        patientId="patient-42"
        history={sampleHistory}
        title="Biểu đồ UAS7 bệnh nhân"
      />,
    );

    const allText = collectText(tree);
    expect(allText).toContain('Biểu đồ UAS7 bệnh nhân');
    // Latest daily total = 4 (2 + 2), 7-day total = 3 + 5 + 4 = 12 (Nhẹ)
    expect(allText).toContain('4/6');
    expect(allText).toContain('12/42');
    expect(allText).toContain('Nhẹ');

    expect(
      tree.root.findAllByProps({ testID: 'uas7-chart-daily-view' }).length,
    ).toBeGreaterThan(0);

    const weeklyToggle = tree.root.findByProps({
      testID: 'uas7-chart-mode-weekly',
    });
    await act(async () => {
      weeklyToggle.props.onPress();
    });

    expect(
      tree.root.findAllByProps({ testID: 'uas7-chart-weekly-view' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
  });

  it('renders empty state when history has no entries', async () => {
    const tree = await renderCard(<Uas7ChartCard history={[]} />);

    expect(
      tree.root.findAllByProps({ testID: 'uas7-chart-state-empty' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
  });
});
