import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  CHRONIC_GUIDANCE_COPY,
  CHRONIC_SCALE_DEFINITIONS,
  CHRONIC_SUBGROUP_ORDER,
  CHRONIC_SUBGROUPS,
  resolveChronicSubgroup,
} from '../../../src/features/patient-screening/content/chronicSubgroupContent';
import {
  ChronicSubgroupGuidanceScreen,
  type ChronicSubgroupGuidanceScreenProps,
} from '../../../src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createProps(
  params?: ChronicSubgroupGuidanceScreenProps['route']['params'],
) {
  const navigate = jest.fn();
  const navigation = {
    navigate,
    goBack: jest.fn(),
  } as unknown as ChronicSubgroupGuidanceScreenProps['navigation'];
  const route = {
    key: 'ChronicSubgroupGuidance-test',
    name: 'ChronicSubgroupGuidance',
    params,
  } as ChronicSubgroupGuidanceScreenProps['route'];
  return { navigation, route, navigate };
}

async function renderScreen(
  params?: ChronicSubgroupGuidanceScreenProps['route']['params'],
) {
  const props = createProps(params);
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <ChronicSubgroupGuidanceScreen
          navigation={props.navigation}
          route={props.route}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return props;
}

describe('chronicSubgroupContent', () => {
  it('defines all 4 chronic subgroups with valid scale definitions', () => {
    expect(CHRONIC_SUBGROUP_ORDER).toEqual([
      'csu',
      'cindu',
      'csu_cindu',
      'angioedema_only',
    ]);
    expect(CHRONIC_SUBGROUPS.csu.scales).toEqual([
      'UAS7',
      'UCT',
      'AAS7',
      'AECT',
    ]);
    expect(CHRONIC_SUBGROUPS.cindu.scales).toEqual(['UCT']);
    expect(CHRONIC_SUBGROUPS.csu_cindu.scales).toEqual([
      'UAS7',
      'UCT',
      'AAS7',
      'AECT',
    ]);
    expect(CHRONIC_SUBGROUPS.angioedema_only.scales).toEqual(['AAS7', 'AECT']);

    expect(CHRONIC_SCALE_DEFINITIONS.UAS7.durationOrCount).toContain('7 ngày');
    expect(CHRONIC_SCALE_DEFINITIONS.UCT.durationOrCount).toContain('4 câu');
    expect(CHRONIC_SCALE_DEFINITIONS.AAS7.durationOrCount).toContain(
      'nếu có phù mạch',
    );
    expect(CHRONIC_SCALE_DEFINITIONS.AECT.durationOrCount).toContain('5 câu');
  });

  it('resolveChronicSubgroup falls back safely to csu for invalid or empty input', () => {
    expect(resolveChronicSubgroup(undefined)).toBe('csu');
    expect(resolveChronicSubgroup(null)).toBe('csu');
    expect(resolveChronicSubgroup('unknown_subgroup')).toBe('csu');
    expect(resolveChronicSubgroup('cindu')).toBe('cindu');
    expect(resolveChronicSubgroup('angioedema_only')).toBe('angioedema_only');
  });
});

describe('ChronicSubgroupGuidanceScreen', () => {
  afterEach(async () => {
    await cleanup();
  });

  it('defaults to CSU when route params are missing and displays all 4 scales, disclaimer, and prefill note', async () => {
    await renderScreen(undefined);

    expect(screen.getByTestId('chronic-subgroup-guidance-screen')).toBeTruthy();
    expect(screen.getByTestId('chronic-subgroup-title').props.children).toBe(
      CHRONIC_SUBGROUPS.csu.title,
    );
    expect(screen.getByTestId('chronic-scale-card-UAS7')).toBeTruthy();
    expect(screen.getByTestId('chronic-scale-card-UCT')).toBeTruthy();
    expect(screen.getByTestId('chronic-scale-card-AAS7')).toBeTruthy();
    expect(screen.getByTestId('chronic-scale-card-AECT')).toBeTruthy();
    expect(screen.getByTestId('chronic-medical-disclaimer')).toBeTruthy();
    expect(screen.getByTestId('chronic-prefill-note').props.children).toBe(
      CHRONIC_GUIDANCE_COPY.prefillNote,
    );
  });

  it('falls back to CSU when initialSubgroup is invalid', async () => {
    await renderScreen({
      initialSubgroup: 'invalid' as unknown as 'csu',
    });

    expect(screen.getByTestId('chronic-subgroup-title').props.children).toBe(
      CHRONIC_SUBGROUPS.csu.title,
    );
  });

  it('honors initialSubgroup from route params', async () => {
    await renderScreen({ initialSubgroup: 'cindu' });

    expect(screen.getByTestId('chronic-subgroup-title').props.children).toBe(
      CHRONIC_SUBGROUPS.cindu.title,
    );
    expect(screen.getByTestId('chronic-scale-card-UCT')).toBeTruthy();
    expect(screen.queryByTestId('chronic-scale-card-UAS7')).toBeNull();
    expect(screen.queryByTestId('chronic-scale-card-AAS7')).toBeNull();
    expect(screen.queryByTestId('chronic-scale-card-AECT')).toBeNull();
    expect(
      screen.getAllByText(/test kích thích chuyên sâu/i).length,
    ).toBeGreaterThan(0);
  });

  it('switches across all 4 subgroups and updates guidance and scales accurately', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByTestId('subgroup-chip-cindu'));
    expect(screen.getByTestId('chronic-subgroup-title').props.children).toBe(
      CHRONIC_SUBGROUPS.cindu.title,
    );
    expect(screen.getByTestId('chronic-scale-card-UCT')).toBeTruthy();
    expect(screen.queryByTestId('chronic-scale-card-UAS7')).toBeNull();

    await fireEvent.press(screen.getByTestId('subgroup-chip-csu_cindu'));
    expect(screen.getByTestId('chronic-subgroup-title').props.children).toBe(
      CHRONIC_SUBGROUPS.csu_cindu.title,
    );
    expect(screen.getByTestId('chronic-scale-card-UAS7')).toBeTruthy();
    expect(screen.getByTestId('chronic-scale-card-UCT')).toBeTruthy();
    expect(screen.getByTestId('chronic-scale-card-AAS7')).toBeTruthy();
    expect(screen.getByTestId('chronic-scale-card-AECT')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('subgroup-chip-angioedema_only'));
    expect(screen.getByTestId('chronic-subgroup-title').props.children).toBe(
      CHRONIC_SUBGROUPS.angioedema_only.title,
    );
    expect(screen.getByTestId('chronic-scale-card-AAS7')).toBeTruthy();
    expect(screen.getByTestId('chronic-scale-card-AECT')).toBeTruthy();
    expect(screen.queryByTestId('chronic-scale-card-UAS7')).toBeNull();
    expect(screen.queryByTestId('chronic-scale-card-UCT')).toBeNull();

    await fireEvent.press(screen.getByTestId('subgroup-chip-csu'));
    expect(screen.getByTestId('chronic-subgroup-title').props.children).toBe(
      CHRONIC_SUBGROUPS.csu.title,
    );
    expect(screen.getByTestId('chronic-scale-card-UAS7')).toBeTruthy();
  });

  it('navigates to CreateMedicalRecord with templateId when provided', async () => {
    const { navigate } = await renderScreen({ templateId: 'tpl-chronic-01' });

    await fireEvent.press(screen.getByTestId('chronic-start-questionnaire-btn'));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('CreateMedicalRecord', {
      templateId: 'tpl-chronic-01',
    });
  });

  it('navigates to CreateMedicalRecord safely without params when templateId is missing', async () => {
    const { navigate } = await renderScreen(undefined);

    await fireEvent.press(screen.getByTestId('chronic-start-questionnaire-btn'));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('CreateMedicalRecord');
  });

  it('navigates safely to MedicalRecordHistory when "Để sau" button is pressed', async () => {
    const { navigate } = await renderScreen({ templateId: 'tpl-chronic-01' });

    expect(screen.getByText('Để sau')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('chronic-defer-btn'));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('MedicalRecordHistory');
  });
});
