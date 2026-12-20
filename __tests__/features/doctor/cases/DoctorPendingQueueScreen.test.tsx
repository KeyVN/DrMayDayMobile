import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '../../../../src/core/api/apiClient';
import { useSessionStore } from '../../../../src/core/session/sessionStore';
import { clearToken } from '../../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../../src/core/theme/ThemeProvider';
import {
  MOCK_CONFLICT_MEDICAL_RECORD_ID,
  resetDoctorPendingMockStore,
} from '../../../../src/features/doctor/api/doctorPendingMock';
import {
  claimDoctorMedicalRecord,
  getDoctorMedicalRecordSummary,
  listDoctorPendingRecords,
} from '../../../../src/features/doctor/api/doctorPendingRepository';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../../../../src/features/doctor-clinical/api/examRepository';
import {
  DoctorPendingQueueScreen,
  type DoctorPendingQueueScreenProps,
} from '../../../../src/features/doctor/cases/screens/DoctorPendingQueueScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, networkMode: 'offlineFirst' },
      mutations: { retry: false, networkMode: 'online' },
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

function renderPendingQueueScreen(
  navigationMock: Partial<DoctorPendingQueueScreenProps['navigation']> = {},
  routeParams: DoctorPendingQueueScreenProps['route']['params'] = undefined,
) {
  const queryClient = createTestQueryClient();
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    ...navigationMock,
  } as unknown as DoctorPendingQueueScreenProps['navigation'];
  const buildElement = (
    params: DoctorPendingQueueScreenProps['route']['params'] = routeParams,
  ) => {
    const route = {
      key: 'DoctorPendingQueue-1',
      name: 'DoctorPendingQueue',
      params,
    } as DoctorPendingQueueScreenProps['route'];
    return (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPendingQueueScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    );
  };

  return {
    navigation,
    queryClient,
    buildElement,
    element: buildElement(routeParams),
  };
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

function findInputByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  return tree.root.find(
    node =>
      node.props?.testID === testID &&
      typeof node.props?.onChangeText === 'function',
  );
}

describe('doctorPendingRepository & DoctorPendingQueueScreen (EPIC-10b1)', () => {
  beforeEach(async () => {
    jest.useRealTimers();
    resetDoctorPendingMockStore();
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
    jest.useRealTimers();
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

  it('filters medrec04 by status, patient_id, page, limit and fetches medrec06 summary', async () => {
    const page1 = await listDoctorPendingRecords({
      status: 'pending',
      page: 1,
      limit: 5,
    });
    expect(page1.page).toBe(1);
    expect(page1.limit).toBe(5);
    expect(page1.total_records).toBe(7);
    expect(page1.total_pages).toBe(2);
    expect(page1.items).toHaveLength(5);

    const byPatient = await listDoctorPendingRecords({
      status: 'pending',
      patient_id: 'pat-002',
    });
    expect(byPatient.total_records).toBe(1);
    expect(byPatient.items[0].id).toBe('mr-102');

    const summary = await getDoctorMedicalRecordSummary('mr-201');
    expect(summary.id).toBe('mr-201');
    expect(summary.assigned_doctor_name).toBe('BS. Trần Minh');
    expect(summary.instructions).toContain('UAS7');
  });

  it('blocks claimDoctorMedicalRecord when offline (ADR-0004) and rejects duplicate claim with 1010', async () => {
    onlineManager.setOnline(false);
    await expect(claimDoctorMedicalRecord('mr-101')).rejects.toThrow(ApiError);
    await expect(claimDoctorMedicalRecord('mr-101')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });

    onlineManager.setOnline(true);
    const claimed = await claimDoctorMedicalRecord('mr-101');
    expect(claimed.status).toBe('in_progress');
    expect(claimed.assigned_doctor_id).toBe('doc-001');

    // Claiming already-claimed record throws 1005 (legacy 1010)
    await expect(claimDoctorMedicalRecord('mr-101')).rejects.toMatchObject({
      code: '1005',
    });

    // Claiming conflict record throws 1005 (legacy 1010)
    await expect(
      claimDoctorMedicalRecord(MOCK_CONFLICT_MEDICAL_RECORD_ID),
    ).rejects.toMatchObject({
      code: '1005',
    });
  });

  it('renders pending queue, filters by status/patient_id/limit, and paginates', async () => {
    const { element, queryClient } = renderPendingQueueScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const summaryNode = tree.root.findByProps({
      testID: 'doctor-pending-pagination-summary',
    });
    expect(summaryNode.props.children).toContain('Tổng: 7 hồ sơ');
    expect(summaryNode.props.children).toContain('Trang 1/2');
    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-item-mr-101' }).length,
    ).toBeGreaterThan(0);

    // Go to page 2
    const nextButton = findPressableByTestId(tree, 'doctor-pending-next-page');
    await act(async () => {
      nextButton.props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findByProps({ testID: 'doctor-pending-pagination-summary' })
        .props.children,
    ).toContain('Trang 2/2');
    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-item-mr-106' }).length,
    ).toBeGreaterThan(0);

    // Filter by status=in_progress and limit=10
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-status-in_progress',
      ).props.onPress();
      findPressableByTestId(tree, 'doctor-pending-limit-10').props.onPress();
    });
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-filter-submit',
      ).props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-item-mr-201' }).length,
    ).toBeGreaterThan(0);

    // Filter by patient_id
    await act(async () => {
      findPressableByTestId(tree, 'doctor-pending-status-all').props.onPress();
      findInputByTestId(
        tree,
        'doctor-pending-filter-patient-id',
      ).props.onChangeText('pat-002');
    });
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-filter-submit',
      ).props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findByProps({ testID: 'doctor-pending-pagination-summary' })
        .props.children,
    ).toContain('Tổng: 2 hồ sơ');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('loads medrec06 summary card and claims pending record then navigates to DoctorPreExamSummary', async () => {
    const { element, navigation, queryClient } = renderPendingQueueScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    // View medrec06 summary
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-summary-btn-mr-101',
      ).props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-summary-card-mr-101' })
        .length,
    ).toBeGreaterThan(0);

    // Claim medrec07 and verify cache invalidations + navigation to DoctorPreExamSummary
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-claim-btn-mr-101',
      ).props.onPress();
    });
    await flushPromises();

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['doctor', 'pending-queue'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord('mr-101'),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['doctor', 'schedule'],
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPreExamSummary', {
      medicalRecordId: 'mr-101',
      patientId: 'pat-001',
      assignedDoctorId: 'doc-001',
    });

    // Switch to in_progress and open non-pending record -> navigates to DoctorPreExamSummary
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-status-in_progress',
      ).props.onPress();
    });
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-filter-submit',
      ).props.onPress();
    });
    await flushPromises();

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-detail-btn-mr-201',
      ).props.onPress();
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

  it('displays clear error banner on duplicate claim code 1010', async () => {
    const { element, navigation, queryClient } = renderPendingQueueScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    // Navigate to page 2 where mr-conflict-1010 is located
    await act(async () => {
      findPressableByTestId(tree, 'doctor-pending-next-page').props.onPress();
    });
    await flushPromises();

    await act(async () => {
      findPressableByTestId(
        tree,
        `doctor-pending-claim-btn-${MOCK_CONFLICT_MEDICAL_RECORD_ID}`,
      ).props.onPress();
    });
    await flushPromises();

    const bannerNodes = tree.root.findAllByProps({
      testID: 'doctor-pending-error-banner',
    });
    expect(bannerNodes.length).toBeGreaterThan(0);
    expect(navigation.navigate).not.toHaveBeenCalled();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('blocks claim action and shows OfflineBanner when offline (ADR-0004)', async () => {
    onlineManager.setOnline(false);

    const { element, queryClient } = renderPendingQueueScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);

    const claimBtn = findPressableByTestId(
      tree,
      'doctor-pending-claim-btn-mr-101',
    );
    expect(claimBtn.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('applies initialPatientId and initialStatus=all from route params, syncs updates, and supports clearing patient filter', async () => {
    const { buildElement, element, queryClient } = renderPendingQueueScreen(
      {},
      {
        initialPatientId: 'pat-001',
        initialPatientName: 'Nguyễn Văn An',
        initialStatus: 'all',
      },
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      findPressableByTestId(tree, 'doctor-pending-status-all').props
        .accessibilityState,
    ).toEqual({ selected: true });
    expect(
      tree.root.findAllByProps({
        testID: 'doctor-pending-patient-filter-banner',
      }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-item-mr-101' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-item-mr-201' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findByProps({ testID: 'doctor-pending-pagination-summary' })
        .props.children,
    ).toContain('Tổng: 2 hồ sơ');

    // Re-navigating to mounted tab/screen with another patient updates filters
    await act(async () => {
      tree.update(
        buildElement({
          initialPatientId: 'pat-002',
          initialPatientName: 'Trần Thị Bình',
          initialStatus: 'all',
        }),
      );
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-item-mr-102' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-pending-item-mr-301' }).length,
    ).toBeGreaterThan(0);

    // Clear patient filter resets to default pending queue
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-pending-clear-patient-filter',
      ).props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({
        testID: 'doctor-pending-patient-filter-banner',
      }).length,
    ).toBe(0);
    expect(
      findPressableByTestId(tree, 'doctor-pending-status-pending').props
        .accessibilityState,
    ).toEqual({ selected: true });
    expect(
      tree.root.findByProps({ testID: 'doctor-pending-pagination-summary' })
        .props.children,
    ).toContain('Tổng: 7 hồ sơ');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
