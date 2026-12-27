import React from 'react';
import { Linking, StyleSheet } from 'react-native';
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
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as mockConfig from '../../../src/core/config/mockConfig';
import type {
  AuthStackParamList,
  PatientRecordStackParamList,
} from '../../../src/core/navigation/routeTypes';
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
  clearPendingRedAlertSession,
  loadPendingRedAlertSession,
} from '../../../src/features/triage/storage/pendingRedAlertStore';
import { RedAlertScreeningScreen } from '../../../src/features/triage/screens/RedAlertScreeningScreen';
import { SLIDE_COLORS } from '../../../src/features/patient-screening/ui';

type PatientRedAlertProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'RedAlertScreening'
>;
type AuthRedAlertProps = NativeStackScreenProps<
  AuthStackParamList,
  'RedAlertScreening'
>;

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
    } as unknown as PatientRedAlertProps['navigation'];
    const route: PatientRedAlertProps['route'] = {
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

    // Confirm button is disabled until at least 1 symptom is selected (Slide 3 - 0.1)
    expect(
      screen.getByTestId('red-alert-submit-btn').props.accessibilityState
        ?.disabled,
    ).toBe(true);

    await fireEvent.press(screen.getByTestId('red-alert-no-symptom-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-safe-result')).toBeTruthy();
    });

    expect(attachSpy).toHaveBeenCalledTimes(1);

    await fireEvent.press(
      screen.getByTestId('red-alert-continue-classify-btn'),
    );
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
    } as unknown as PatientRedAlertProps['navigation'];
    const route: PatientRedAlertProps['route'] = {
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
      expect(screen.getByTestId('red-alert-modal-scrim')).toBeTruthy();
      expect(screen.getByText('NGUY CƠ PHẢN VỆ')).toBeTruthy();
    });

    // Slide 3 - 0.2: Blocking modal must have no close (×) button and ignore hardware back
    expect(screen.queryByText('×')).toBeNull();
    expect(screen.queryByLabelText(/đóng|close/i)).toBeNull();
    const modalInstance = screen.getByTestId('red-alert-danger-modal');
    expect(() => modalInstance.props.onRequestClose()).not.toThrow();
    expect(screen.getByTestId('red-alert-danger-result')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('red-alert-call-115-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-emergency-screen')).toBeTruthy();
      expect(screen.getByTestId('red-alert-call-recorded-banner')).toBeTruthy();
    });

    const emergencyRoot = screen.getByTestId('red-alert-emergency-screen');
    expect(StyleSheet.flatten(emergencyRoot.props.style).backgroundColor).toBe(
      SLIDE_COLORS.danger,
    );
    expect(screen.getByText('ĐANG GỌI')).toBeTruthy();
    expect(screen.getByTestId('red-alert-emergency-number').props.children).toBe(
      '115',
    );
    expect(screen.getByText('Gửi vị trí cho tổng đài')).toBeTruthy();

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

  it('saves pending session on pre-login safe screening and returns to Login', async () => {
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    const attachSpy = jest.spyOn(triageRepository, 'attachRedAlertPatient');
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as AuthRedAlertProps['navigation'];
    const route: AuthRedAlertProps['route'] = {
      key: 'RedAlertScreening-prelogin',
      name: 'RedAlertScreening',
      params: { returnTo: 'Login' },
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

    await fireEvent.press(screen.getByTestId('red-alert-no-symptom-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-safe-result')).toBeTruthy();
    });

    expect(attachSpy).not.toHaveBeenCalled();
    expect(loadPendingRedAlertSession()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    await fireEvent.press(
      screen.getByTestId('red-alert-continue-classify-btn'),
    );
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Login');
    clearPendingRedAlertSession();
  });

  it('navigates pre-login safe screening from Welcome flow (returnTo Signup) to Signup', async () => {
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as AuthRedAlertProps['navigation'];
    const route: AuthRedAlertProps['route'] = {
      key: 'RedAlertScreening-welcome',
      name: 'RedAlertScreening',
      params: { returnTo: 'Signup' },
    };

    await render(
      wrapWithProviders(
        <RedAlertScreeningScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-no-symptom-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('red-alert-no-symptom-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-safe-result')).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByTestId('red-alert-continue-classify-btn'),
    );
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Signup');
    clearPendingRedAlertSession();
  });

  it('shows 0.3 first-aid guidance after pressing Call 115 and opens safe emergency map URL', async () => {
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(undefined);
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as AuthRedAlertProps['navigation'];
    const route: AuthRedAlertProps['route'] = {
      key: 'RedAlertScreening-firstaid',
      name: 'RedAlertScreening',
      params: { returnTo: 'Login' },
    };

    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });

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
      expect(screen.getByTestId('red-alert-has-helper-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('red-alert-call-115-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-emergency-screen')).toBeTruthy();
      expect(screen.getByTestId('red-alert-first-aid-panel')).toBeTruthy();
    });

    expect(screen.getByText(/nằm đầu thấp, kê cao chân/i)).toBeTruthy();
    expect(screen.getByText(/không đứng lên đột ngột/i)).toBeTruthy();
    expect(screen.getAllByText(/Adrenalin/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/mặt ngoài giữa đùi/i)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('red-alert-open-map-btn'));

    await waitFor(() => {
      expect(openUrlSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'https://www.google.com/maps/search/?api=1&query=',
        ),
      );
      expect(screen.getByTestId('red-alert-location-notice')).toBeTruthy();
    });
  });

  it('opens 0.3 first-aid guidance when user confirms helper support and handles map/tel errors softly', async () => {
    jest
      .spyOn(Linking, 'openURL')
      .mockRejectedValue(new Error('No handler available'));
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as PatientRedAlertProps['navigation'];
    const route: PatientRedAlertProps['route'] = {
      key: 'RedAlertScreening-helper',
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
        screen.getByTestId(
          'red-alert-symptom-has_lip_tongue_or_throat_swelling',
        ),
      ).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByTestId('red-alert-symptom-has_lip_tongue_or_throat_swelling'),
    );
    await fireEvent.press(screen.getByTestId('red-alert-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-has-helper-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('red-alert-has-helper-btn'));

    await waitFor(() => {
      expect(
        screen.getByTestId('red-alert-helper-confirmed-banner'),
      ).toBeTruthy();
      expect(screen.getByTestId('red-alert-first-aid-panel')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('red-alert-open-map-btn'));

    await waitFor(() => {
      const banner = screen.getByTestId('red-alert-error-banner');
      expect(banner).toBeTruthy();
    });
  });

  it('still transitions to 0.3 emergency guidance and shows soft error when tel:115 fails', async () => {
    jest
      .spyOn(Linking, 'openURL')
      .mockRejectedValue(new Error('No dialer available'));
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as PatientRedAlertProps['navigation'];
    const route: PatientRedAlertProps['route'] = {
      key: 'RedAlertScreening-tel-fail',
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
      expect(screen.getByTestId('red-alert-call-115-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('red-alert-call-115-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('red-alert-emergency-screen')).toBeTruthy();
      expect(screen.getByTestId('red-alert-first-aid-panel')).toBeTruthy();
      expect(screen.getByTestId('red-alert-error-banner')).toBeTruthy();
    });
  });
});
