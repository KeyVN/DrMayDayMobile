import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import {
  ChronicUas7Day1Screen,
  type ChronicUas7Day1ScreenProps,
} from '../../../src/features/patient-screening/screens/ChronicUas7Day1Screen';
import { loadScreeningDraft } from '../../../src/features/patient-screening/storage/screeningDraftStore';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('ChronicUas7Day1Screen', () => {
  beforeEach(() => {
    const mmkv = require('react-native-mmkv') as {
      __resetMockMmkv?: () => void;
    };
    mmkv.__resetMockMmkv?.();
    clearMedicalCache();
    useSessionStore.setState({
      user: {
        id: 'pat-uas7-1',
        role: 'PATIENT',
        fullName: 'Nguyen Thi M',
        phone: '0912345678',
      },
    });
  });

  it('saves wheal & itch scores to screening draft and navigates to CreateMedicalRecord with showOverviewMap: true', async () => {
    const navigate = jest.fn();
    const navigation = {
      navigate,
      goBack: jest.fn(),
    } as unknown as ChronicUas7Day1ScreenProps['navigation'];
    const route = {
      key: 'ChronicUas7Day1-1',
      name: 'ChronicUas7Day1',
      params: { templateId: 'tmpl-chronic-01' },
    } as ChronicUas7Day1ScreenProps['route'];

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <ChronicUas7Day1Screen navigation={navigation} route={route} />
        </ThemeProvider>
      </SafeAreaProvider>,
    );

    expect(screen.getByText('UAS7 · NGÀY 1/7')).toBeTruthy();
    expect(screen.getByText('BA MẠN')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('chronic-uas7-wheal-2'));
    await fireEvent.press(screen.getByTestId('chronic-uas7-itch-2'));
    await fireEvent.press(screen.getByTestId('chronic-uas7-day1-save-btn'));

    const draft = loadScreeningDraft('pat-uas7-1');
    expect(draft?.uas7Day1?.whealScore).toBe(2);
    expect(draft?.uas7Day1?.itchScore).toBe(2);
    expect(navigate).toHaveBeenCalledWith('CreateMedicalRecord', {
      templateId: 'tmpl-chronic-01',
      showOverviewMap: true,
    });
  });

  it('skips directly to CreateMedicalRecord with showOverviewMap: true when pressing skip', async () => {
    const navigate = jest.fn();
    const navigation = {
      navigate,
      goBack: jest.fn(),
    } as unknown as ChronicUas7Day1ScreenProps['navigation'];
    const route = {
      key: 'ChronicUas7Day1-2',
      name: 'ChronicUas7Day1',
      params: undefined,
    } as ChronicUas7Day1ScreenProps['route'];

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <ChronicUas7Day1Screen navigation={navigation} route={route} />
        </ThemeProvider>
      </SafeAreaProvider>,
    );

    await fireEvent.press(screen.getByTestId('chronic-uas7-day1-skip-btn'));
    expect(navigate).toHaveBeenCalledWith('CreateMedicalRecord', {
      showOverviewMap: true,
    });
  });
});
