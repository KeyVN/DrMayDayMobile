import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { apiClient } from '../../../../src/core/api/apiClient';
import * as mockConfig from '../../../../src/core/config/mockConfig';
import { clearMedicalCache } from '../../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../../src/core/theme/ThemeProvider';
import { hisSourceAdapter } from '../../../../src/features/doctor-clinical/adapters/hisSourceAdapter';
import {
  createExamMock,
  resetDoctorClinicalMockStore,
} from '../../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../../src/features/doctor-clinical/api/examRepository';
import { resetDoctorPendingMockStore } from '../../../../src/features/doctor/api/doctorPendingMock';
import * as doctorScheduleRepository from '../../../../src/features/doctor/api/doctorScheduleRepository';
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

  it('calls getDoctorSchedule once without N+1 examRepository calls, switches filters (today -> follow_up -> all), and opens DoctorPreExamSummary', async () => {
    const seededFollowUpExam = createExamMock({
      record_id: 'mr-201',
      visit_number: 2,
      exam_date: '2026-03-01',
      follow_up_date: '2026-03-08',
      visit_summary: 'Tái khám #2 · CSU + CIndU',
    });

    const getScheduleSpy = jest.spyOn(
      doctorScheduleRepository,
      'getDoctorSchedule',
    );
    const getExamsSpy = jest.spyOn(examRepository, 'getExamsByRecord');

    const { element, navigation, queryClient } = renderScheduleScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(getScheduleSpy).toHaveBeenCalledTimes(1);
    expect(getScheduleSpy).toHaveBeenCalledWith({
      filter: 'today',
      date: '2026-03-01',
    });
    expect(getExamsSpy).not.toHaveBeenCalled();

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
    await flushPromises();

    expect(getScheduleSpy).toHaveBeenCalledWith({
      filter: 'follow_up',
      date: '2026-03-01',
    });
    expect(getExamsSpy).not.toHaveBeenCalled();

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
      examId: seededFollowUpExam.exam_id,
    });

    // Filter to all
    await act(async () => {
      findPressableByTestId(tree, 'doctor-schedule-filter-all').props.onPress();
    });
    await flushPromises();

    expect(getScheduleSpy).toHaveBeenCalledWith({
      filter: 'all',
      date: '2026-03-01',
    });
    expect(getExamsSpy).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-item-mr-101' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-item-mr-201' })
        .length,
    ).toBeGreaterThan(0);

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
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-timeline' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('renders #error HIS sync failure view with localized Vietnamese message when server returns raw English 500 error and recovers on Retry', async () => {
    const scheduleSpy = jest
      .spyOn(doctorScheduleRepository, 'getDoctorSchedule')
      .mockRejectedValueOnce(new Error('An unexpected error occurred'));

    const { element, navigation, queryClient } = renderScheduleScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-schedule-his-error' }).length,
    ).toBeGreaterThan(0);
    const alertNodes = tree.root.findAllByProps({
      testID: 'doctor-schedule-his-alert',
    });
    expect(alertNodes.length).toBeGreaterThan(0);
    const renderedAlertText = JSON.stringify(alertNodes[0].props);
    expect(renderedAlertText).not.toContain('An unexpected error occurred');
    expect(renderedAlertText).toContain('Hệ thống HIS đang gặp sự cố tạm thời');

    // Retry restores normal timeline
    scheduleSpy.mockRestore();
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

  it('parses live backend snake_case /api/v1/doctor/schedule response into camelCase items with source=backend', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        message: 'OK',
        data: {
          reference_date: '2026-03-01',
          filter: 'follow_up',
          total: 1,
          items: [
            {
              id: 'sched-99',
              medical_record_id: 201,
              exam_id: 5001,
              patient_id: 88,
              patient_name: 'Nguyễn Thị Hoa',
              visit_type: 'follow_up',
              visit_number: 3,
              scheduled_date: '2026-03-08',
              scheduled_time: '09:30',
              status: 'in_progress',
              diagnosis_summary: 'CSU + CIndU',
            },
          ],
        },
      },
    } as never);

    const response = await doctorScheduleRepository.getDoctorSchedule({
      filter: 'follow_up',
      date: '2026-03-01',
    });

    expect(getSpy).toHaveBeenCalledWith('/api/v1/doctor/schedule', {
      params: { filter: 'follow_up', date: '2026-03-01' },
    });
    expect(response).toEqual({
      reference_date: '2026-03-01',
      filter: 'follow_up',
      total: 1,
      items: [
        {
          id: 'sched-99',
          medicalRecordId: '201',
          examId: '5001',
          patientId: '88',
          patientName: 'Nguyễn Thị Hoa',
          visitType: 'follow_up',
          visitNumber: 3,
          scheduledDate: '2026-03-08',
          scheduledTime: '09:30',
          status: 'in_progress',
          diagnosisSummary: 'CSU + CIndU',
          source: 'backend',
        },
      ],
    });
  });
});
