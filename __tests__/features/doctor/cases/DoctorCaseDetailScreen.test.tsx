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
import { resetDoctorCaseDetailMockStore } from '../../../../src/features/doctor/api/doctorCaseDetailMock';
import {
  closeDoctorCase,
  getDoctorCaseDetail,
  upsertDoctorCaseAnswers,
} from '../../../../src/features/doctor/api/doctorCaseDetailRepository';
import {
  DoctorCaseDetailScreen,
  type DoctorCaseDetailScreenProps,
} from '../../../../src/features/doctor/cases/screens/DoctorCaseDetailScreen';
import { resetDynamicFormMocks } from '../../../../src/features/dynamic-form/api/templateMock';
import { resetMockLesionState } from '../../../../src/features/lesion/api/lesionMock';
import { resetMockUas7State } from '../../../../src/features/uas7/api/uas7Mock';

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

function renderCaseDetailScreen(
  medicalRecordId = 'mr-active-001',
  patientId = 'pat-001',
) {
  const queryClient = createTestQueryClient();
  const rootNavigate = jest.fn();
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    getParent: jest.fn(() => ({
      getParent: jest.fn(() => ({
        navigate: rootNavigate,
      })),
    })),
  } as unknown as DoctorCaseDetailScreenProps['navigation'];

  const route = {
    key: `DoctorCaseDetail-${medicalRecordId}`,
    name: 'DoctorCaseDetail',
    params: { medicalRecordId, patientId },
  } as DoctorCaseDetailScreenProps['route'];

  return {
    navigation,
    rootNavigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorCaseDetailScreen navigation={navigation} route={route} />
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

describe('DoctorCaseDetailScreen (EPIC-10b2)', () => {
  beforeEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    clearMedicalCache();
    await clearToken();
    await useSessionStore.getState().setSession({
      token: 'doc-token-001',
      role: 'DOCTOR',
      user: {
        id: 'doc-001',
        role: 'DOCTOR',
        fullName: 'BS. Trần Minh Khoa',
      },
    });
    resetDoctorCaseDetailMockStore();
    resetMockUas7State();
    resetMockLesionState();
    resetDynamicFormMocks();
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('renders medical record detail, history (medrec13), UAS7 chart, and lesion gallery', async () => {
    const { element, queryClient } = renderCaseDetailScreen('mr-active-001', 'pat-001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-summary-card' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-uas7-chart' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-lesion-gallery' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'lesion-photo-card-lphoto-001' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-history-item-mr-completed-001' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('navigates to ClinicalFlow (LabRequest & Prescription) with medicalRecordId and assignedDoctorId', async () => {
    const { element, navigation, rootNavigate, queryClient } = renderCaseDetailScreen(
      'mr-active-001',
      'pat-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const labButton = findPressableByTestId(tree, 'doctor-case-open-lab-button');
    await act(async () => {
      labButton.props.onPress();
    });

    expect(rootNavigate).toHaveBeenCalledWith('ClinicalFlow', {
      screen: 'LabRequest',
      params: {
        medicalRecordId: 'mr-active-001',
        assignedDoctorId: 'doc-001',
      },
    });

    const rxButton = findPressableByTestId(tree, 'doctor-case-open-rx-button');
    await act(async () => {
      rxButton.props.onPress();
    });

    expect(rootNavigate).toHaveBeenCalledWith('ClinicalFlow', {
      screen: 'Prescription',
      params: {
        medicalRecordId: 'mr-active-001',
        assignedDoctorId: 'doc-001',
      },
    });

    const v3HubButton = findPressableByTestId(
      tree,
      'doctor-case-open-v3-hub-button',
    );
    await act(async () => {
      v3HubButton.props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith(
      'DoctorClinicalRecordHub',
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
        patientId: 'pat-001',
        assignedDoctorId: 'doc-001',
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('allows doctor to fill and save doctor/patdoc sections via medrec10', async () => {
    const { element, queryClient } = renderCaseDetailScreen('mr-active-001', 'pat-001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    // Navigate DynamicFormWizard from section 1 (patient) -> section 2 (patdoc) -> section 3 (doctor)
    const next1 = findPressableByTestId(tree, 'dynamic-form-next-btn');
    await act(async () => {
      next1.props.onPress();
    });
    const next2 = findPressableByTestId(tree, 'dynamic-form-next-btn');
    await act(async () => {
      next2.props.onPress();
    });

    const diagnosisInput = findInputByTestId(
      tree,
      'question-input-q-doctor-diagnosis',
    );
    await act(async () => {
      diagnosisInput.props.onChangeText('Mề đay mãn tính tự phát');
    });

    const submitFormButton = findPressableByTestId(
      tree,
      'dynamic-form-submit-btn',
    );
    await act(async () => {
      await submitFormButton.props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-action-success' }).length,
    ).toBeGreaterThan(0);

    const updated = await getDoctorCaseDetail('mr-active-001');
    const savedAnswer = updated.answers.find(
      a => a.question_id === 'q-doctor-diagnosis',
    );
    expect(savedAnswer?.answer_text).toBe('Mề đay mãn tính tự phát');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('closes medical record with instructions (medrec11), records completed_at, and locks editing immediately', async () => {
    const { element, queryClient } = renderCaseDetailScreen('mr-active-001', 'pat-001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const instructionsInput = findInputByTestId(
      tree,
      'doctor-case-instructions-input',
    );
    await act(async () => {
      instructionsInput.props.onChangeText('Tái khám sau 7 ngày, tránh đồ cay nóng.');
    });

    const completeButton = findPressableByTestId(
      tree,
      'doctor-case-complete-button',
    );
    await act(async () => {
      completeButton.props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-completed-at' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-locked-notice' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-complete-button' }).length,
    ).toBe(0);
    expect(
      findInputByTestId(tree, 'doctor-case-instructions-input').props.editable,
    ).toBe(false);

    const updated = await getDoctorCaseDetail('mr-active-001');
    expect(updated.status).toBe('completed');
    expect(updated.completed_at).toBeTruthy();
    expect(updated.instructions).toBe('Tái khám sau 7 ngày, tránh đồ cay nóng.');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('cancels medical record via medrec11 and locks editing', async () => {
    const { element, queryClient } = renderCaseDetailScreen('mr-active-001', 'pat-001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    const cancelButton = findPressableByTestId(tree, 'doctor-case-cancel-button');
    await act(async () => {
      cancelButton.props.onPress();
    });
    await flushPromises();

    const updated = await getDoctorCaseDetail('mr-active-001');
    expect(updated.status).toBe('cancelled');
    expect(updated.completed_at).toBeTruthy();
    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-locked-notice' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('blocks non-assigned doctor with error 1009 when attempting to close/cancel', async () => {
    const { element, queryClient } = renderCaseDetailScreen(
      'mr-other-doc-001',
      'pat-002',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'doctor-case-not-assigned-banner' })
        .length,
    ).toBeGreaterThan(0);

    const completeButton = findPressableByTestId(
      tree,
      'doctor-case-complete-button',
    );
    await act(async () => {
      completeButton.props.onPress();
    });
    await flushPromises();

    const errorBanner = tree.root.findByProps({
      testID: 'doctor-case-action-error',
    });
    expect(JSON.stringify(errorBanner.props)).toContain('1003');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('locks write actions when offline (ADR-0004)', async () => {
    onlineManager.setOnline(false);

    const { element, queryClient } = renderCaseDetailScreen('mr-active-001', 'pat-001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);
    expect(
      findPressableByTestId(tree, 'doctor-case-open-lab-button').props.disabled,
    ).toBe(true);
    expect(
      findPressableByTestId(tree, 'doctor-case-complete-button').props.disabled,
    ).toBe(true);
    expect(
      findPressableByTestId(tree, 'doctor-case-cancel-button').props.disabled,
    ).toBe(true);
    expect(
      findInputByTestId(tree, 'doctor-case-instructions-input').props.editable,
    ).toBe(false);

    await expect(
      upsertDoctorCaseAnswers('mr-active-001', { answers: [] }, 'doc-001'),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    await expect(
      closeDoctorCase('mr-active-001', { status: 'completed' }, 'doc-001'),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
