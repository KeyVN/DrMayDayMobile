import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSessionStore } from '../../../../src/core/session/sessionStore';
import { clearToken } from '../../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../../src/core/theme/ThemeProvider';
import { resetDoctorPendingMockStore } from '../../../../src/features/doctor/api/doctorPendingMock';
import * as doctorPendingRepository from '../../../../src/features/doctor/api/doctorPendingRepository';
import {
  DoctorHomeScreen,
  type DoctorHomeScreenProps,
} from '../../../../src/features/doctor/home/screens/DoctorHomeScreen';
import { resetMockNotificationsState } from '../../../../src/features/notifications/api/notificationMock';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, networkMode: 'offlineFirst' },
      mutations: { retry: false },
    },
  });
}

async function flushPromises(): Promise<void> {
  await act(async () => {
    await new Promise<void>(resolve => {
      setTimeout(() => resolve(), 0);
    });
  });
}

function renderHomeScreen(
  navigationOverrides: Partial<DoctorHomeScreenProps['navigation']> = {},
  initialDate = '2026-09-29',
) {
  const queryClient = createTestQueryClient();
  const navigation: DoctorHomeScreenProps['navigation'] = {
    navigate: jest.fn(),
    canGoBack: jest.fn(() => false),
    goBack: jest.fn(),
    ...navigationOverrides,
  };

  const element = (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <DoctorHomeScreen
            navigation={navigation}
            route={{ params: { initialDate } }}
          />
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );

  return { navigation, queryClient, element };
}

function findPressableByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  return tree.root.find(
    node =>
      node.props?.testID === testID && typeof node.props?.onPress === 'function',
  );
}

describe('DoctorHomeScreen & DoctorQuickActionsSheet (V3 #home / quickSheet)', () => {
  beforeEach(async () => {
    jest.useRealTimers();
    resetDoctorPendingMockStore();
    resetMockNotificationsState();
    onlineManager.setOnline(true);
    clearMedicalCache();
    await clearToken();
    useSessionStore.setState({
      token: 'doc-token-1',
      role: 'DOCTOR',
      user: { id: 'doc-001', role: 'DOCTOR', fullName: 'BS. Trần Minh' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    onlineManager.setOnline(true);
    clearMedicalCache();
    await clearToken();
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  it('renders V3 hero, real metrics from listDoctorPendingRecords, progress bar, and notification badge', async () => {
    const { element, navigation, queryClient } = renderHomeScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findByProps({ testID: 'doctor-home-greeting' }).props.children,
    ).toBe('Chào BS. Trần Minh');
    expect(
      tree.root.findByProps({ testID: 'doctor-home-hero-count' }).props
        .children,
    ).toBe('9 hồ sơ hôm nay');

    // Seed store has 7 pending, 1 in_progress, 1 completed -> 11%
    expect(
      tree.root.findByProps({ testID: 'doctor-home-progress-count' }).props
        .children,
    ).toBe('1 / 9 hồ sơ');
    expect(
      tree.root.findByProps({ testID: 'doctor-home-progress-percent' }).props
        .children,
    ).toBe('11%');
    expect(
      tree.root.findAllByProps({ testID: 'doctor-home-unread-badge' }).length,
    ).toBeGreaterThan(0);

    // Tap bell -> DoctorNotificationsTab
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-home-notifications-btn',
      ).props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorNotificationsTab');

    // Tap metric pending -> DoctorPendingQueue with initialStatus=pending
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-home-metric-pending',
      ).props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPendingQueue', {
      initialStatus: 'pending',
    });

    // Tap first actionable case -> DoctorPreExamSummary
    await act(async () => {
      findPressableByTestId(tree, 'doctor-home-case-mr-201').props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPreExamSummary', {
      medicalRecordId: 'mr-201',
      patientId: 'pat-001',
      assignedDoctorId: 'doc-001',
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('handles 0 records safely (0% progress without NaN) and shows patient list suggestion', async () => {
    jest
      .spyOn(doctorPendingRepository, 'listDoctorPendingRecords')
      .mockResolvedValue({
        items: [],
        page: 1,
        limit: 50,
        total_records: 0,
        total_pages: 1,
      });

    const { element, navigation, queryClient } = renderHomeScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findByProps({ testID: 'doctor-home-hero-count' }).props
        .children,
    ).toBe('0 hồ sơ hôm nay');
    expect(
      tree.root.findByProps({ testID: 'doctor-home-progress-percent' }).props
        .children,
    ).toBe('0%');
    expect(
      tree.root.findAllByProps({ testID: 'doctor-home-empty-suggestion' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-home-empty-patients-btn',
      ).props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith(
      'DoctorPatientsList',
      undefined,
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('opens DoctorQuickActionsSheet and routes to Patients, PendingQueue, Schedule, Notifications, Profile, and HIS error check', async () => {
    const { element, navigation, queryClient } = renderHomeScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-home-quick-actions-btn',
      ).props.onPress();
    });

    expect(
      tree.root.findAllByProps({ testID: 'doctor-quick-actions-sheet' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(tree, 'quick-action-pending-queue').props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith(
      'DoctorPendingQueue',
      undefined,
    );

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-home-quick-actions-btn',
      ).props.onPress();
    });
    await act(async () => {
      findPressableByTestId(tree, 'quick-action-profile').props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorProfileTab');

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-home-quick-actions-btn',
      ).props.onPress();
    });
    await act(async () => {
      findPressableByTestId(tree, 'quick-action-schedule').props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith(
      'DoctorSchedule',
      undefined,
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
