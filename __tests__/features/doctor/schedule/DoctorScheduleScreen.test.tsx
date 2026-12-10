import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { clearMedicalCache } from '../../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../../src/core/theme/ThemeProvider';
import { hisSourceAdapter } from '../../../../src/features/doctor-clinical/adapters/hisSourceAdapter';
import { resetDoctorClinicalMockStore } from '../../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../../src/features/doctor-clinical/api/examRepository';
import { resetDoctorPendingMockStore } from '../../../../src/features/doctor/api/doctorPendingMock';
import * as doctorPendingRepository from '../../../../src/features/doctor/api/doctorPendingRepository';
import {
  DoctorScheduleScreen,
  SCHEDULE_HIS_SYNC_KEY,
  type DoctorScheduleScreenProps,
} from '../../../../src/features/doctor/schedule/screens/DoctorScheduleScreen';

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

function renderScheduleScreen(
  routeParams: DoctorScheduleScreenProps['route'] = {
    params: { initialDate: '2026-03-01', filter: 'today' },
  },
  navigationOverrides: Partial<DoctorScheduleScreenProps['navigation']> = {},
) {
  const queryClient = createTestQueryClient();
  const navigation: DoctorScheduleScreenProps['navigation'] = {
    navigate: jest.fn(),
    canGoBack: jest.fn(() => true),
    goBack: jest.fn(),
    ...navigationOverrides,
  };

  const element = (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <DoctorScheduleScreen navigation={navigation} route={routeParams} />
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
      node.props?.testID === testID &&
      typeof node.props?.onPress === 'function',
  );
}

describe('DoctorScheduleScreen (V3 #schedule & #error)', () => {
  beforeEach(() => {
    jest.useRealTimers();
    resetDoctorPendingMockStore();
    resetDoctorClinicalMockStore();
    hisSourceAdapter.clearSyncState(SCHEDULE_HIS_SYNC_KEY);
    onlineManager.setOnline(true);
    clearMedicalCache();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    hisSourceAdapter.clearSyncState(SCHEDULE_HIS_SYNC_KEY);
    onlineManager.setOnline(true);
    clearMedicalCache();
  });

  it('renders schedule timeline for today, switches to follow_up with ExamController follow_up_date, and opens case summary', async () => {
    jest
      .spyOn(examRepository, 'getExamsByRecord')
      .mockImplementation(async recordId => {
        if (recordId === 'mr-201') {
          return [
            {
              exam_id: 'ex-201',
              record_id: 'mr-201',
              record_type: 'MAN',
              visit_number: 2,
              exam_date: '2026-03-01',
              follow_up_date: '2026-03-08',
              visit_summary: 'Tái khám #2 · CSU + CIndU',
            },
          ];
        }
        return [];
      });

    const { element, navigation, queryClient } = renderScheduleScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-timeline' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-item-mr-101' })
        .length,
    ).toBeGreaterThan(0);

    // Filter to follow_up
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-schedule-filter-follow_up',
      ).props.onPress();
    });

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-item-mr-201' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-schedule-item-mr-201',
      ).props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPreExamSummary', {
      medicalRecordId: 'mr-201',
      patientId: 'pat-001',
      examId: 'ex-201',
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('shows empty state when selected date has no appointments and allows switching to all', async () => {
    const { element, queryClient } = renderScheduleScreen({
      params: { initialDate: '2026-12-31', filter: 'today' },
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-state-empty' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-schedule-show-all-btn',
      ).props.onPress();
    });

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-timeline' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('renders #error HIS sync failure view with AlertBox and recovers on Retry', async () => {
    const listSpy = jest
      .spyOn(doctorPendingRepository, 'listDoctorPendingRecords')
      .mockRejectedValueOnce(new Error('HIS timeout'));

    const { element, navigation, queryClient } = renderScheduleScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-his-error' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-his-alert' }).length,
    ).toBeGreaterThan(0);

    // Retry restores normal timeline
    listSpy.mockRestore();
    await act(async () => {
      findPressableByTestId(tree, 'doctor-schedule-retry-btn').props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-his-error' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-timeline' }).length,
    ).toBeGreaterThan(0);

    // Manual HIS check button opens #error and Go Home navigates back to DoctorHome
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-schedule-his-check-btn',
      ).props.onPress();
    });
    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-his-error' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-schedule-go-home-btn',
      ).props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorHome');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('opens HIS sync error view immediately when showHisError route param is true', async () => {
    const { element, queryClient } = renderScheduleScreen({
      params: {
        initialDate: '2026-03-01',
        filter: 'today',
        showHisError: true,
      },
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-his-error' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
