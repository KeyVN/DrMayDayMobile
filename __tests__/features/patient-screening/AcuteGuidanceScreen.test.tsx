import React from 'react';
import { StyleSheet } from 'react-native';
import { onlineManager } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { ACUTE_GUIDANCE_CONTENT } from '../../../src/features/patient-screening/content/acuteGuidanceContent';
import {
  AcuteGuidanceScreen,
  type AcuteGuidanceScreenProps,
} from '../../../src/features/patient-screening/screens/AcuteGuidanceScreen';
import { SLIDE_COLORS } from '../../../src/features/patient-screening/ui';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createMockNavigation(): AcuteGuidanceScreenProps['navigation'] {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as AcuteGuidanceScreenProps['navigation'];
}

async function renderScreen(
  params?: AcuteGuidanceScreenProps['route']['params'],
) {
  const navigation = createMockNavigation();
  const route: AcuteGuidanceScreenProps['route'] = {
    key: 'AcuteGuidance-1',
    name: 'AcuteGuidance',
    params,
  };

  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <AcuteGuidanceScreen navigation={navigation} route={route} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

  return { navigation, route };
}

describe('AcuteGuidanceScreen (Slide 7 A.0)', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
  });

  afterEach(async () => {
    await cleanup();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  it('renders Slide 7 Teal hero, 3 flat white milestone cards, warm sand disclaimer, and actions', async () => {
    await renderScreen();

    const rootStyle = StyleSheet.flatten(
      screen.getByTestId('acute-guidance-screen').props.style,
    );
    expect(rootStyle.backgroundColor).toBe('#FFFFFF');

    expect(screen.getByText(ACUTE_GUIDANCE_CONTENT.heroEyebrow)).toBeTruthy();
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.conclusionTitle),
    ).toBeTruthy();
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.conclusionSummary),
    ).toBeTruthy();

    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.milestonesTitle),
    ).toBeTruthy();
    expect(ACUTE_GUIDANCE_CONTENT.milestones).toHaveLength(3);
    ACUTE_GUIDANCE_CONTENT.milestones.forEach(milestone => {
      expect(
        screen.getByTestId(`acute-guidance-milestone-${milestone.id}`),
      ).toBeTruthy();
      expect(screen.getByText(milestone.title)).toBeTruthy();
    });

    const disclaimerStyle = StyleSheet.flatten(
      screen.getByTestId('acute-guidance-disclaimer').props.style,
    );
    expect(disclaimerStyle.backgroundColor).toBe(SLIDE_COLORS.sand);
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.disclaimerMessage),
    ).toBeTruthy();

    const continueStyle = StyleSheet.flatten(
      screen.getByTestId('acute-guidance-continue-btn').props.style,
    );
    expect(continueStyle.backgroundColor).toBe(SLIDE_COLORS.teal);
    expect(continueStyle.minHeight).toBeGreaterThanOrEqual(52);
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.primaryCtaLabel),
    ).toBeTruthy();
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.secondaryCtaLabel),
    ).toBeTruthy();
    expect(screen.queryByTestId('acute-guidance-high-risk-notice')).toBeNull();
  });

  it('renders high-risk reminder callout and updated hero eyebrow when hasHighRiskNotice is true', async () => {
    await renderScreen({ hasHighRiskNotice: true, templateId: 'tpl-acute-1' });

    expect(screen.getByTestId('acute-guidance-high-risk-notice')).toBeTruthy();
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.highRiskBannerTitle),
    ).toBeTruthy();
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.highRiskBannerMessage),
    ).toBeTruthy();
    expect(screen.getByText('NHÁNH A · CẦN LƯU Ý NGUY CƠ CAO')).toBeTruthy();
  });

  it('navigates to CreateMedicalRecord with templateId when primary CTA is pressed', async () => {
    const { navigation } = await renderScreen({ templateId: 'tpl-acute-01' });

    await fireEvent.press(screen.getByTestId('acute-guidance-continue-btn'));

    expect(navigation.navigate).toHaveBeenCalledWith('CreateMedicalRecord', {
      templateId: 'tpl-acute-01',
      showOverviewMap: true,
    });
  });

  it('navigates to CreateMedicalRecord without templateId when param is missing or blank', async () => {
    const { navigation } = await renderScreen({ templateId: '   ' });

    await fireEvent.press(screen.getByTestId('acute-guidance-continue-btn'));

    expect(navigation.navigate).toHaveBeenCalledWith('CreateMedicalRecord', {
      showOverviewMap: true,
    });
  });

  it('navigates to MedicalRecordHistory when secondary CTA ("Để sau") is pressed', async () => {
    const { navigation } = await renderScreen();

    await fireEvent.press(screen.getByTestId('acute-guidance-defer-btn'));

    expect(navigation.navigate).toHaveBeenCalledWith('MedicalRecordHistory');
  });

  it('opens RedAlertScreening when pressing the red-flag milestone card', async () => {
    const { navigation } = await renderScreen();

    await fireEvent.press(
      screen.getByTestId('acute-guidance-red-alert-shortcut'),
    );

    expect(navigation.navigate).toHaveBeenCalledWith('RedAlertScreening', {
      returnTo: 'MedicalRecordHistory',
    });
  });

  it('renders full static guidance even when offline', async () => {
    onlineManager.setOnline(false);
    const { navigation } = await renderScreen();

    expect(screen.getByTestId('acute-guidance-offline-banner')).toBeTruthy();
    expect(
      screen.getByText(ACUTE_GUIDANCE_CONTENT.conclusionTitle),
    ).toBeTruthy();
    expect(screen.getByTestId('acute-guidance-milestones-card')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('acute-guidance-defer-btn'));
    expect(navigation.navigate).toHaveBeenCalledWith('MedicalRecordHistory');
  });
});
