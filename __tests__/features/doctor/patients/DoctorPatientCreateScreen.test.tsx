import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../../src/core/theme/ThemeProvider';
import { resetDoctorPatientMockStore } from '../../../../src/features/doctor/api/doctorPatientMock';
import { searchDoctorPatients } from '../../../../src/features/doctor/api/doctorPatientRepository';
import {
  DoctorPatientCreateScreen,
  type DoctorPatientCreateScreenProps,
} from '../../../../src/features/doctor/patients/screens/DoctorPatientCreateScreen';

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

function renderCreateScreen(
  navigationMock: Partial<DoctorPatientCreateScreenProps['navigation']> = {},
) {
  const queryClient = createTestQueryClient();
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    ...navigationMock,
  } as unknown as DoctorPatientCreateScreenProps['navigation'];
  const route = {
    key: 'DoctorPatientCreate-1',
    name: 'DoctorPatientCreate',
    params: undefined,
  } as DoctorPatientCreateScreenProps['route'];

  return {
    navigation,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPatientCreateScreen navigation={navigation} route={route} />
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
      node.props?.testID === testID && typeof node.props?.onPress === 'function',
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

describe('DoctorPatientCreateScreen', () => {
  beforeEach(() => {
    resetDoctorPatientMockStore();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('validates required demographic fields before submitting', async () => {
    const { element, navigation, queryClient } = renderCreateScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });

    const submitButton = findPressableByTestId(
      tree,
      'doctor-patient-create-submit',
    );
    await act(async () => {
      submitButton.props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'create-patient-full-name-error' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'create-patient-phone-error' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'create-patient-year-of-birth-error' })
        .length,
    ).toBeGreaterThan(0);
    expect(navigation.goBack).not.toHaveBeenCalled();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('creates a new patient with demographics & BHYT and navigates back', async () => {
    const { element, navigation, queryClient } = renderCreateScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });

    await act(async () => {
      findInputByTestId(tree, 'create-patient-full-name').props.onChangeText(
        'Trần Minh Khôi',
      );
      findInputByTestId(tree, 'create-patient-phone').props.onChangeText(
        '0987654321',
      );
      findPressableByTestId(tree, 'create-patient-gender-female').props.onPress();
      findInputByTestId(
        tree,
        'create-patient-year-of-birth',
      ).props.onChangeText('1994');
      findInputByTestId(tree, 'create-patient-career').props.onChangeText(
        'Kỹ sư phần mềm',
      );
      findInputByTestId(tree, 'create-patient-bhyt-number').props.onChangeText(
        'DN4018888888888',
      );
      findInputByTestId(
        tree,
        'create-patient-bhyt-validate',
      ).props.onChangeText('2028-12-31');
    });

    await act(async () => {
      findPressableByTestId(
        tree,
        'doctor-patient-create-submit',
      ).props.onPress();
    });
    await flushPromises();

    expect(navigation.goBack).toHaveBeenCalledTimes(1);

    const searchResult = await searchDoctorPatients({ keyword: '0987654321' });
    expect(searchResult.total_records).toBe(1);
    expect(searchResult.items[0].fullName).toBe('Trần Minh Khôi');
    expect(searchResult.items[0].gender).toBe('female');
    expect(searchResult.items[0].healthInsuranceNumber).toBe('DN4018888888888');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('disables submit button and renders OfflineBanner when offline (ADR-0004)', async () => {
    onlineManager.setOnline(false);

    const { element, queryClient } = renderCreateScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);

    const submitButton = findPressableByTestId(
      tree,
      'doctor-patient-create-submit',
    );
    expect(submitButton.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
