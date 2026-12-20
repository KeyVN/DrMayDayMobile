import React from 'react';
import { Text } from 'react-native';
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
import * as doctorPatientRepository from '../../../../src/features/doctor/api/doctorPatientRepository';
import {
  MOCK_CONFLICT_MEDICAL_RECORD_ID,
  resetDoctorPendingMockStore,
  upsertDoctorPendingRecordMock,
} from '../../../../src/features/doctor/api/doctorPendingMock';
import * as doctorPendingRepository from '../../../../src/features/doctor/api/doctorPendingRepository';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../../../../src/features/doctor-clinical/api/examRepository';
import {
  DoctorPatientRecordsScreen,
  type DoctorPatientRecordsScreenProps,
} from '../../../../src/features/doctor/patients/screens/DoctorPatientRecordsScreen';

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

function renderPatientRecordsScreen(
  routeParams: DoctorPatientRecordsScreenProps['route']['params'] = {
    patientId: 'pat-001',
    patientName: 'Nguyễn Văn An',
    phone: '0901234501',
    gender: 'male',
    yearOfBirth: 1985,
  },
  navigationMock: Partial<DoctorPatientRecordsScreenProps['navigation']> = {},
) {
  const queryClient = createTestQueryClient();
  const navigation = {
    navigate: jest.fn(),
    replace: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    ...navigationMock,
  } as unknown as DoctorPatientRecordsScreenProps['navigation'];
  const buildElement = (
    params: DoctorPatientRecordsScreenProps['route']['params'] = routeParams,
  ) => {
    const route = {
      key: 'DoctorPatientRecords-1',
      name: 'DoctorPatientRecords',
      params,
    } as DoctorPatientRecordsScreenProps['route'];
    return (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPatientRecordsScreen navigation={navigation} route={route} />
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

function collectText(node: ReactTestRenderer.ReactTestInstance): string {
  return node
    .findAllByType(Text)
    .map(textNode => {
      const children = textNode.props.children;
      return Array.isArray(children)
        ? children.join('')
        : String(children ?? '');
    })
    .join(' ');
}

describe('DoctorPatientRecordsScreen', () => {
  beforeEach(async () => {
    jest.useRealTimers();
    jest.restoreAllMocks();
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
    jest.restoreAllMocks();
    onlineManager.setOnline(true);
    clearMedicalCache();
    await clearToken();
  });

  it('renders patient header card, filters records strictly by patient_id, and supports 1-tap instant status chips', async () => {
    const listSpy = jest
      .spyOn(doctorPendingRepository, 'listDoctorPendingRecords')
      .mockImplementation(async params => {
        const base = [
          {
            id: 'mr-101',
            patient_id: 'pat-001',
            patient_name: 'Nguyễn Văn An',
            template_id: 'tpl-1',
            template_name: 'Phiếu khám Mề đay cấp tính',
            assigned_doctor_id: null,
            assigned_doctor_name: null,
            status: 'pending' as const,
            instructions: null,
            created_at: '2026-03-01T08:00:00Z',
          },
          {
            id: 'mr-201',
            patient_id: 'pat-001',
            patient_name: 'Nguyễn Văn An',
            template_id: 'tpl-2',
            template_name: 'Phiếu theo dõi Mề đay mạn tính',
            assigned_doctor_id: 'doc-001',
            assigned_doctor_name: 'BS. Trần Minh',
            status: 'in_progress' as const,
            instructions: null,
            created_at: '2026-02-28T14:00:00Z',
          },
          {
            // Backend substring match simulation for another patient -> must be stripped client-side
            id: 'mr-other-999',
            patient_id: 'pat-0010',
            patient_name: 'Nguyễn Văn An Khác',
            template_id: 'tpl-1',
            template_name: 'Phiếu khác',
            assigned_doctor_id: null,
            assigned_doctor_name: null,
            status: 'pending' as const,
            instructions: null,
            created_at: '2026-03-02T08:00:00Z',
          },
        ];
        const filtered = params?.status
          ? base.filter(item => item.status === params.status)
          : base;
        return {
          items: filtered,
          page: params?.page ?? 1,
          limit: params?.limit ?? 10,
          total_records: filtered.length,
          total_pages: 1,
        };
      });

    const { element, queryClient } = renderPatientRecordsScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const headerCard = tree.root.findByProps({
      testID: 'doctor-patient-records-header-card',
    });
    const headerText = collectText(headerCard);
    expect(headerText).toContain('Nguyễn Văn An');
    expect(headerText).toContain('PAT-001');
    expect(headerText).toContain('Nam');
    expect(headerText).toContain('1985');
    expect(headerText).toContain('0901234501');

    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-record-item-mr-101' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-record-item-mr-201' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({
        testID: 'doctor-patient-record-item-mr-other-999',
      }).length,
    ).toBe(0);

    // No pagination when totalPages === 1
    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-records-pagination' })
        .length,
    ).toBe(0);

    // Instant 1-tap filter to completed -> active check keeps create button disabled
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-records-filter-completed',
      ).props.onPress();
    });
    await flushPromises();

    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        patient_id: 'pat-001',
        status: 'completed',
        page: 1,
        limit: 10,
      }),
    );

    const createBtn = findPressableByTestId(
      tree,
      'doctor-patient-create-record-btn',
    );
    expect(createBtn.props.disabled).toBe(true);
    expect(
      tree.root.findAllByProps({
        testID: 'doctor-patient-create-disabled-note',
      }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('enables + Tạo bệnh án mới when patient has only completed/cancelled records or none and navigates to DoctorCreateMedicalRecord', async () => {
    upsertDoctorPendingRecordMock({
      id: 'mr-pat8-done',
      patient_id: 'pat-008',
      patient_name: 'Bùi Thị Hường',
      template_id: 'tpl-urticaria-01',
      template_name: 'Phiếu khám Mề đay cấp tính',
      assigned_doctor_id: 'doc-001',
      assigned_doctor_name: 'BS. Trần Minh',
      status: 'completed',
      instructions: 'Đã ổn định.',
      created_at: '2026-02-20T08:00:00Z',
    });

    const { element, navigation, queryClient } = renderPatientRecordsScreen({
      patientId: 'pat-008',
      patientName: 'Bùi Thị Hường',
      phone: '0901234508',
      gender: 'female',
      yearOfBirth: 1994,
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({
        testID: 'doctor-patient-create-disabled-note',
      }).length,
    ).toBe(0);

    const createBtn = findPressableByTestId(
      tree,
      'doctor-patient-create-record-btn',
    );
    expect(createBtn.props.disabled).toBe(false);

    await act(async () => {
      createBtn.props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith(
      'DoctorCreateMedicalRecord',
      {
        patientId: 'pat-008',
        patientName: 'Bùi Thị Hường',
      },
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('shows empty guidance on tab all and renders noticeMessage when provided', async () => {
    const { element, queryClient } = renderPatientRecordsScreen({
      patientId: 'pat-009',
      patientName: 'Đỗ Minh Khánh',
      noticeMessage: 'Đã tạo bệnh án nhưng cần tiếp nhận thủ công.',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({
        testID: 'doctor-patient-records-notice-banner',
      }).length,
    ).toBeGreaterThan(0);

    const emptyNode = tree.root.findByProps({
      testID: 'doctor-patient-records-state-empty',
    });
    expect(collectText(emptyNode)).toContain('+ Tạo bệnh án mới');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('expands/collapses inline summary (medrec06), claims pending record (medrec07), and opens detail for non-pending records', async () => {
    const { element, navigation, queryClient } = renderPatientRecordsScreen({
      patientId: 'pat-002',
      patientName: 'Trần Thị Bình',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    // Expand summary for mr-301 (completed)
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-record-summary-btn-mr-301',
      ).props.onPress();
    });
    await flushPromises();

    const summaryCard = tree.root.findByProps({
      testID: 'doctor-patient-record-summary-mr-301',
    });
    expect(collectText(summaryCard)).toContain(
      'Uống thuốc kháng histamin theo đơn trong 7 ngày.',
    );

    // Collapse summary on second press
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-record-summary-btn-mr-301',
      ).props.onPress();
    });
    expect(
      tree.root.findAllByProps({
        testID: 'doctor-patient-record-summary-mr-301',
      }).length,
    ).toBe(0);

    // Non-pending record opens DoctorPreExamSummary directly
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-record-detail-btn-mr-301',
      ).props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPreExamSummary', {
      medicalRecordId: 'mr-301',
      patientId: 'pat-002',
      assignedDoctorId: 'doc-001',
    });

    // Pending record claims via medrec07, invalidates caches, and navigates to DoctorPreExamSummary
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-record-claim-btn-mr-102',
      ).props.onPress();
    });
    await flushPromises();

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord('mr-102'),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['doctor', 'schedule'],
    });
    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPreExamSummary', {
      medicalRecordId: 'mr-102',
      patientId: 'pat-002',
      assignedDoctorId: 'doc-001',
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('displays ErrorBanner on 1010 claim conflict and disables actions when offline', async () => {
    const { element, queryClient } = renderPatientRecordsScreen({
      patientId: 'pat-007',
      patientName: 'Đặng Bảo Hân',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    await act(async () => {
      findPressableByTestId(
        tree,
        `doctor-patient-record-claim-btn-${MOCK_CONFLICT_MEDICAL_RECORD_ID}`,
      ).props.onPress();
    });
    await flushPromises();

    const errorBanner = tree.root.findByProps({
      testID: 'doctor-patient-records-error-banner',
    });
    expect(collectText(errorBanner)).toContain('Không thể tiếp nhận ca');
    expect(collectText(errorBanner)).toMatch(/1005|1010/);

    // Go offline -> create & claim disabled
    await act(async () => {
      onlineManager.setOnline(false);
    });
    await flushPromises();

    expect(
      findPressableByTestId(tree, 'doctor-patient-create-record-btn').props
        .disabled,
    ).toBe(true);
    expect(
      findPressableByTestId(
        tree,
        `doctor-patient-record-claim-btn-${MOCK_CONFLICT_MEDICAL_RECORD_ID}`,
      ).props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('renders pagination bar only when totalPages > 1 and navigates pages', async () => {
    jest
      .spyOn(doctorPendingRepository, 'listDoctorPendingRecords')
      .mockImplementation(async params => {
        const page = params?.page ?? 1;
        return {
          items: [
            {
              id: `mr-page-${page}`,
              patient_id: 'pat-011',
              patient_name: 'Patient 11',
              template_id: 'tpl-1',
              template_name: 'Phiếu khám',
              assigned_doctor_id: 'doc-001',
              assigned_doctor_name: 'BS. Trần Minh',
              status: 'completed',
              instructions: null,
              created_at: '2026-03-01T08:00:00Z',
            },
          ],
          page,
          limit: 10,
          total_records: 12,
          total_pages: 2,
        };
      });

    const { element, queryClient } = renderPatientRecordsScreen({
      patientId: 'pat-011',
      patientName: 'Patient 11',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findByProps({
        testID: 'doctor-patient-records-pagination-label',
      }).props.children,
    ).toBe('Trang 1/2');

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-records-next-page',
      ).props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findByProps({
        testID: 'doctor-patient-records-pagination-label',
      }).props.children,
    ).toBe('Trang 2/2');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('hides pagination when page 1 becomes empty after strict client filtering, shows active-check error banner, and resets filter on patientId change', async () => {
    const listSpy = jest
      .spyOn(doctorPendingRepository, 'listDoctorPendingRecords')
      .mockImplementation(async params => {
        if (params?.patient_id === 'pat-011' && params?.limit === 50) {
          throw new Error('Active check network error');
        }
        if (params?.patient_id === 'pat-011') {
          return {
            items: [
              {
                id: 'mr-mismatch',
                patient_id: 'pat-0110',
                patient_name: 'Mismatch',
                template_id: 'tpl-1',
                template_name: 'Phiếu khác',
                assigned_doctor_id: null,
                assigned_doctor_name: null,
                status: 'pending',
                instructions: null,
                created_at: '2026-03-01T08:00:00Z',
              },
            ],
            page: 1,
            limit: 10,
            total_records: 15,
            total_pages: 2,
          };
        }
        return {
          items: [],
          page: 1,
          limit: params?.limit ?? 10,
          total_records: 0,
          total_pages: 1,
        };
      });

    const { element, buildElement, queryClient } = renderPatientRecordsScreen({
      patientId: 'pat-011',
      patientName: 'Patient 11',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    // Active-check error banner renders
    expect(
      tree.root.findAllByProps({
        testID: 'doctor-patient-active-check-error-banner',
      }).length,
    ).toBeGreaterThan(0);

    // Pagination hidden because page 1 filtered to 0 items
    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-records-pagination' })
        .length,
    ).toBe(0);

    // Switch filter chip to 'completed', then switch route to pat-012 -> filter resets to 'all'
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-records-filter-completed',
      ).props.onPress();
    });
    await flushPromises();

    await act(async () => {
      tree.update(
        buildElement({
          patientId: 'pat-012',
          patientName: 'Patient 12',
        }),
      );
    });
    await flushPromises();

    expect(
      findPressableByTestId(tree, 'doctor-patient-records-filter-all').props
        .selected,
    ).toBe(true);
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        patient_id: 'pat-012',
        status: undefined,
        page: 1,
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('displays BHYT card number, expiration status (valid/expired), and empty fallback', async () => {
    const detailSpy = jest.spyOn(
      doctorPatientRepository,
      'getDoctorPatientDetail',
    );
    detailSpy.mockResolvedValueOnce({
      patientId: 'pat-001',
      fullName: 'Nguyễn Văn An',
      dateOfBirth: null,
      yearOfBirth: 1985,
      gender: 'male',
      phone: '0901234501',
      hisCode: 'HIS-PAT-001',
      avatarUrl: null,
      provinceCity: 'Hà Nội',
      wardCommune: null,
      streetAddress: null,
      occupation: null,
      ethnicity: null,
      healthInsuranceNumber: 'DN4012345678901',
      healthInsuranceValidUntil: '2027-12-31',
      emergencyContactNameAndAddress: null,
      emergencyContactPhoneNumber: null,
      currentRecord: null,
    });

    const validRender = renderPatientRecordsScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(validRender.element);
    });
    await flushPromises();

    const validCard = collectText(
      tree.root.findByProps({ testID: 'doctor-patient-records-bhyt-card' }),
    );
    expect(validCard).toContain('DN4012345678901');
    expect(validCard).toContain('31/12/2027');
    expect(validCard).toContain('Còn hạn');
    await act(async () => {
      tree.unmount();
    });
    validRender.queryClient.clear();

    detailSpy.mockResolvedValueOnce({
      patientId: 'pat-002',
      fullName: 'Trần Thị Bình',
      dateOfBirth: null,
      yearOfBirth: 1990,
      gender: 'female',
      phone: '0901234502',
      hisCode: 'HIS-PAT-002',
      avatarUrl: null,
      provinceCity: null,
      wardCommune: null,
      streetAddress: null,
      occupation: null,
      ethnicity: null,
      healthInsuranceNumber: 'HC4792345678902',
      healthInsuranceValidUntil: '2020-01-15',
      emergencyContactNameAndAddress: null,
      emergencyContactPhoneNumber: null,
      currentRecord: null,
    });

    const expiredRender = renderPatientRecordsScreen({
      patientId: 'pat-002',
      patientName: 'Trần Thị Bình',
    });
    await act(async () => {
      tree = ReactTestRenderer.create(expiredRender.element);
    });
    await flushPromises();

    const expiredCard = collectText(
      tree.root.findByProps({ testID: 'doctor-patient-records-bhyt-card' }),
    );
    expect(expiredCard).toContain('HC4792345678902');
    expect(expiredCard).toContain('15/01/2020');
    expect(expiredCard).toContain('Hết hạn');
    await act(async () => {
      tree.unmount();
    });
    expiredRender.queryClient.clear();

    detailSpy.mockResolvedValueOnce({
      patientId: 'pat-003',
      fullName: 'Lê Minh Cường',
      dateOfBirth: null,
      yearOfBirth: 1990,
      gender: 'male',
      phone: '0901234503',
      hisCode: null,
      avatarUrl: null,
      provinceCity: null,
      wardCommune: null,
      streetAddress: null,
      occupation: null,
      ethnicity: null,
      healthInsuranceNumber: null,
      healthInsuranceValidUntil: null,
      emergencyContactNameAndAddress: null,
      emergencyContactPhoneNumber: null,
      currentRecord: null,
    });

    const emptyRender = renderPatientRecordsScreen({
      patientId: 'pat-003',
      patientName: 'Lê Minh Cường',
    });
    await act(async () => {
      tree = ReactTestRenderer.create(emptyRender.element);
    });
    await flushPromises();

    const emptyCard = collectText(
      tree.root.findByProps({ testID: 'doctor-patient-records-bhyt-card' }),
    );
    expect(emptyCard).toContain('Chưa có BHYT');
    expect(emptyCard).not.toContain('null');
    expect(emptyCard).not.toContain('undefined');
    await act(async () => {
      tree.unmount();
    });
    emptyRender.queryClient.clear();
  });
});
