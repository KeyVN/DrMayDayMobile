import React from 'react';
import { Linking } from 'react-native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  ClassifyStartScreen,
  type ClassifyStartScreenProps,
} from '../../../src/features/medical-record/screens/ClassifyStartScreen';
import {
  MedicalRecordHistoryScreen,
  type MedicalRecordHistoryScreenProps,
} from '../../../src/features/medical-record/screens/MedicalRecordHistoryScreen';
import { resetTriageMockStore } from '../../../src/features/triage/api/triageMock';
import { triageRepository } from '../../../src/features/triage/api/triageRepository';
import {
  RedAlertScreeningScreen,
  type RedAlertScreeningScreenProps,
} from '../../../src/features/triage/screens/RedAlertScreeningScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: false,
      },
    },
  });
}

function wrapWithProviders(
  ui: React.ReactElement,
  queryClient: QueryClient,
): React.ReactElement {
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('RedAlertScreeningScreen & Entry Points', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    resetTriageMockStore();
    clearMedicalCache();
    onlineManager.setOnline(true);
    queryClient = createTestQueryClient();
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(true);
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'PATIENT',
      user: { id: 'pat-12', role: 'PATIENT', fullName: 'Trần Minh Quân' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(async () => {
    await cleanup();
    queryClient.clear();
    clearMedicalCache();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  it('completes safe screening (0 symptoms), attaches patient, and navigates to ClassifyStart', async () => {
    const attachSpy = jest.spyOn(triageRepository, 'attachRedAlertPatient');
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as RedAlertScreeningScreenProps['navigation'];
    const route: RedAlertScreeningScreenProps['route'] = {
      key: 'RedAlertScreening-1',
      name: 'RedAlertScreening',
      params: { returnTo: 'ClassifyStart' },
    };

    await render(
      wrapWithProviders(
        <RedAlertScreeningScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('red-alert-symptom-has_breathing_difficulty'),
      ).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('red-alert-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-safe-result')).toBeTruthy();
    });

    expect(attachSpy).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('red-alert-continue-classify-btn'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ClassifyStart');
  });

  it('shows emergency danger alert when >=1 symptom selected, calls tel:115 and records emergency call', async () => {
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValueOnce(undefined);
    const recordCallSpy = jest.spyOn(triageRepository, 'recordEmergencyCall');

    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as RedAlertScreeningScreenProps['navigation'];
    const route: RedAlertScreeningScreenProps['route'] = {
      key: 'RedAlertScreening-2',
      name: 'RedAlertScreening',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <RedAlertScreeningScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('red-alert-symptom-has_breathing_difficulty'),
      ).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByTestId('red-alert-symptom-has_breathing_difficulty'),
    );
    await fireEvent.press(screen.getByTestId('red-alert-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-danger-result')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('red-alert-call-115-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-call-recorded-banner')).toBeTruthy();
    });

    expect(openUrlSpy).toHaveBeenCalledWith('tel:115');
    expect(recordCallSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        confirmed_emergency_call: true,
        emergency_call_button_pressed: true,
        emergency_phone_number: '115',
      }),
    );
  });

  it('navigates to RedAlertScreening from MedicalRecordHistoryScreen banner', async () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as MedicalRecordHistoryScreenProps['navigation'];
    const route: MedicalRecordHistoryScreenProps['route'] = {
      key: 'MedicalRecordHistory-1',
      name: 'MedicalRecordHistory',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <MedicalRecordHistoryScreen
          navigation={mockNavigation}
          route={route}
        />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('history-red-alert-banner')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('history-red-alert-banner'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RedAlertScreening', {
      returnTo: 'ClassifyStart',
    });
  });

  it('navigates to RedAlertScreening from ClassifyStartScreen banner', async () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as ClassifyStartScreenProps['navigation'];
    const route: ClassifyStartScreenProps['route'] = {
      key: 'ClassifyStart-1',
      name: 'ClassifyStart',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <ClassifyStartScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('classify-red-alert-banner')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('classify-red-alert-banner'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RedAlertScreening', {
      returnTo: 'ClassifyStart',
    });
  });
});
