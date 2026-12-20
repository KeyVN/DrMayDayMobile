import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../../src/core/theme/ThemeProvider';
import { resetDoctorPatientMockStore } from '../../../../src/features/doctor/api/doctorPatientMock';
import {
  DoctorPatientSearchScreen,
  type DoctorPatientSearchScreenProps,
} from '../../../../src/features/doctor/patients/screens/DoctorPatientSearchScreen';
import {
  DoctorPatientsListScreen,
  type DoctorPatientsListScreenProps,
} from '../../../../src/features/doctor/patients/screens/DoctorPatientsListScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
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

type DoctorPatientsListRouteProps = Extract<
  DoctorPatientsListScreenProps,
  { route: { name: 'DoctorPatientsList' } }
>;

function renderListScreen(
  navigationMock: Partial<DoctorPatientsListRouteProps['navigation']> = {},
  routeParams?: {
    appliedSearchFilters?: {
      keyword: string;
      gender: 'all' | 'male' | 'female' | 'other';
      minYear: string;
      maxYear: string;
    };
  },
) {
  const queryClient = createTestQueryClient();
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    dispatch: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    ...navigationMock,
  } as unknown as DoctorPatientsListRouteProps['navigation'];
  const route = {
    key: 'DoctorPatientsList-1',
    name: 'DoctorPatientsList',
    params: routeParams,
  } as DoctorPatientsListRouteProps['route'];

  return {
    navigation,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPatientsListScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

function renderSearchScreen(
  navigationMock: Partial<DoctorPatientSearchScreenProps['navigation']> = {},
) {
  const queryClient = createTestQueryClient();
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    ...navigationMock,
  } as unknown as DoctorPatientSearchScreenProps['navigation'];
  const route = {
    key: 'DoctorPatientSearch-1',
    name: 'DoctorPatientSearch',
    params: undefined,
  } as DoctorPatientSearchScreenProps['route'];

  return {
    navigation,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPatientSearchScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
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

describe('DoctorPatientSearchScreen', () => {
  beforeEach(() => {
    resetDoctorPatientMockStore();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('renders paginated patients with total_records and navigates across pages', async () => {
    const { element, queryClient } = renderListScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const summaryNode = tree.root.findByProps({
      testID: 'doctor-patient-pagination-summary',
    });
    expect(summaryNode.props.children).toContain('Tổng: 12 bệnh nhân');
    expect(summaryNode.props.children).toContain('Trang 1/3');
    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-item-pat-001' })
        .length,
    ).toBeGreaterThan(0);

    const nextButton = findPressableByTestId(tree, 'doctor-patient-next-page');
    await act(async () => {
      nextButton.props.onPress();
    });
    await flushPromises();

    const page2Summary = tree.root.findByProps({
      testID: 'doctor-patient-pagination-summary',
    });
    expect(page2Summary.props.children).toContain('Trang 2/3');
    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-item-pat-006' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('filters by exact birth year when only minYear is provided and blocks min > max', async () => {
    const { element, navigation, queryClient } = renderSearchScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    // Enter only min_year = 1990 (exact year convention)
    const minYearInput = findInputByTestId(tree, 'doctor-patient-min-year');
    await act(async () => {
      minYearInput.props.onChangeText('1990');
    });

    const applyButton = findPressableByTestId(
      tree,
      'doctor-patient-search-submit',
    );
    await act(async () => {
      applyButton.props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith(
      'DoctorPatientSearchResults',
      {
        filters: {
          keyword: '',
          gender: 'all',
          minYear: '1990',
          maxYear: '',
        },
      },
    );

    // Verify list screen filters correctly with exact birth year
    const { element: filteredElement, queryClient: filteredClient } =
      renderListScreen(
        {},
        {
          appliedSearchFilters: {
            keyword: '',
            gender: 'all',
            minYear: '1990',
            maxYear: '',
          },
        },
      );
    let filteredTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      filteredTree = ReactTestRenderer.create(filteredElement);
    });
    await flushPromises();
    const summary = filteredTree.root.findByProps({
      testID: 'doctor-patient-pagination-summary',
    });
    expect(summary.props.children).toContain('Tổng: 2 bệnh nhân');
    await act(async () => {
      filteredTree.unmount();
    });
    filteredClient.clear();

    // Now set max_year = 1980 (< min_year 1990) -> shows validation error and disables apply
    const maxYearInput = findInputByTestId(tree, 'doctor-patient-max-year');
    await act(async () => {
      maxYearInput.props.onChangeText('1980');
    });

    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-year-error' }).length,
    ).toBeGreaterThan(0);
    expect(
      findPressableByTestId(tree, 'doctor-patient-search-submit').props
        .disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('disables create patient button and shows OfflineBanner when offline (ADR-0004)', async () => {
    onlineManager.setOnline(false);

    const { element, queryClient } = renderListScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);

    const createButton = findPressableByTestId(
      tree,
      'doctor-patient-go-create',
    );
    expect(createButton.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('navigates to DoctorPatientRecords with patient details when tapping a patient card', async () => {
    const { element, navigation, queryClient } = renderListScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const patientCard = findPressableByTestId(
      tree,
      'doctor-patient-item-pat-001',
    );
    expect(patientCard.props.accessibilityRole).toBe('button');

    await act(async () => {
      patientCard.props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPatientRecords', {
      patientId: 'pat-001',
      patientName: 'Nguyễn Văn An',
      phone: '0901234501',
      gender: 'male',
      yearOfBirth: 1985,
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('shows empty state for non-matching filters and resets via Xóa bộ lọc', async () => {
    const { element, queryClient } = renderListScreen(
      {},
      {
        appliedSearchFilters: {
          keyword: 'khongtontai999',
          gender: 'all',
          minYear: '',
          maxYear: '',
        },
      },
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-patient-empty-box' }).length,
    ).toBeGreaterThan(0);

    // Tap Xóa bộ lọc
    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-empty-clear-filters',
      ).props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findByProps({ testID: 'doctor-patient-pagination-summary' })
        .props.children,
    ).toContain('Tổng: 12 bệnh nhân');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('renders compact patient fields (ID, fullName, phone, gender, yearOfBirth, BHYT tag) without address, age, or visit badge', async () => {
    const { element, queryClient } = renderListScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const card = tree.root.findByProps({
      testID: 'doctor-patient-item-pat-001',
      accessibilityRole: 'button',
    });
    const cardText = collectText(card);

    expect(cardText).toContain('PAT-001');
    expect(cardText).toContain('Nguyễn Văn An');
    expect(cardText).toContain('0901234501');
    expect(cardText).toContain('Nam');
    expect(cardText).toContain('1985');
    expect(cardText).toContain('BHYT: DN4012345678901 (31/12/2027)');

    expect(cardText).not.toContain('Địa chỉ');
    expect(cardText).not.toContain('tuổi');
    expect(cardText).not.toContain('Khám mới');
    expect(cardText).not.toContain('Tái khám');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('resets search criteria and navigates back to DoctorPatientsList when pressing Đặt lại', async () => {
    const { element, navigation, queryClient } = renderSearchScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });

    await act(async () => {
      findInputByTestId(
        tree,
        'doctor-patient-search-keyword',
      ).props.onChangeText('Nguyễn');
      findInputByTestId(tree, 'doctor-patient-min-year').props.onChangeText(
        '1990',
      );
    });

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-search-reset',
      ).props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith('DoctorPatientsList', {
      appliedSearchFilters: {
        keyword: '',
        gender: 'all',
        minYear: '',
        maxYear: '',
      },
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
