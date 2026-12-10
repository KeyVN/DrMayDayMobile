import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DoctorWorkspaceStackParamList } from '../../../src/core/navigation/routeTypes';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearToken } from '../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetDoctorCaseDetailMockStore } from '../../../src/features/doctor/api/doctorCaseDetailMock';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorPhysicalExamScreen } from '../../../src/features/doctor-clinical/screens/DoctorPhysicalExamScreen';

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

function collectText(node: ReactTestRenderer.ReactTestInstance): string {
  return node
    .findAll(
      n =>
        typeof n.props?.children === 'string' ||
        typeof n.props?.children === 'number',
    )
    .map(n => String(n.props.children))
    .join(' ');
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

function renderPhysicalExamScreen(
  medicalRecordId = 'mr-001',
  patientId = 'pat-1',
  examId?: string,
) {
  const queryClient = createTestQueryClient();
  const navigate = jest.fn();
  const navigation = {
    navigate,
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
  } as unknown as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorPhysicalExam'
  >['navigation'];

  const route = {
    key: `DoctorPhysicalExam-${medicalRecordId}`,
    name: 'DoctorPhysicalExam',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorPhysicalExam'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPhysicalExamScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorPhysicalExamScreen', () => {
  beforeEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    clearMedicalCache();
    await clearToken();
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv();
    await useSessionStore.getState().setSession({
      token: 'doc-token-001',
      role: 'DOCTOR',
      user: {
        id: 'doc-001',
        role: 'DOCTOR',
        fullName: 'BS. Trần Minh Khoa',
      },
    });
    resetDoctorPendingMockStore();
    resetDoctorCaseDetailMockStore();
    resetDoctorClinicalMockStore();
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('validates vital signs, shows abnormal vital AlertBox, saves via addVitalSigns & updateExam, and renders history list', async () => {
    const addVitalSignsSpy = jest.spyOn(examRepository, 'addVitalSigns');
    const updateExamSpy = jest.spyOn(examRepository, 'updateExam');

    const { element, queryClient } = renderPhysicalExamScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'exam-patient-strip' }).length,
    ).toBeGreaterThan(0);
    expect(
      findPressableByTestId(tree, 'clinical-step-DoctorPhysicalExam').props
        .accessibilityState?.selected,
    ).toBe(true);

    // Invalid out-of-range temperature blocks submit
    await act(async () => {
      findInputByTestId(tree, 'exam-temp-input').props.onChangeText('52');
    });
    await act(async () => {
      await findPressableByTestId(tree, 'exam-save-vitals-button').props.onPress();
    });
    expect(addVitalSignsSpy).not.toHaveBeenCalled();

    // Enter abnormal vitals (fever >= 38, hypotension < 90/60, SpO2 < 94)
    await act(async () => {
      findPressableByTestId(tree, 'exam-vitals-expand-toggle').props.onPress();
    });
    await act(async () => {
      findInputByTestId(tree, 'exam-hr-input').props.onChangeText('112');
      findInputByTestId(tree, 'exam-temp-input').props.onChangeText('38.5');
      findInputByTestId(tree, 'exam-sbp-input').props.onChangeText('85');
      findInputByTestId(tree, 'exam-dbp-input').props.onChangeText('55');
      findInputByTestId(tree, 'exam-rr-input').props.onChangeText('24');
      findInputByTestId(tree, 'exam-spo2-input').props.onChangeText('92');
      findPressableByTestId(tree, 'exam-consciousness-alert').props.onPress();
    });

    const abnormalAlert = tree.root.findByProps({
      testID: 'exam-vitals-abnormal-alert',
    });
    const alertText = collectText(abnormalAlert);
    expect(alertText).toContain('38');
    expect(alertText).toContain('90/60');
    expect(alertText).toContain('94');

    await act(async () => {
      await findPressableByTestId(tree, 'exam-save-vitals-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(addVitalSignsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exam_id: '1001',
        heart_rate: 112,
        temperature: 38.5,
        systolic_blood_pressure: 85,
        diastolic_blood_pressure: 55,
        respiratory_rate: 24,
        oxygen_saturation: 92,
        consciousness_level: 'Tỉnh táo',
      }),
    );
    expect(updateExamSpy).toHaveBeenCalledWith('1001', {
      has_fever: true,
      fever_temperature_c: 38.5,
    });

    // Vital history list renders newly saved measurement
    const historyCard = tree.root.findByProps({
      testID: 'exam-vitals-history-card',
    });
    expect(collectText(historyCard)).toContain('112');
    expect(collectText(historyCard)).toContain('38.5');

    // Draft physicalExam saved
    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.sections?.physicalExam).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('saves MAN skin & organ findings via upsertChronicExamFindings', async () => {
    const upsertChronicSpy = jest.spyOn(
      examRepository,
      'upsertChronicExamFindings',
    );
    const upsertAcuteSpy = jest.spyOn(
      examRepository,
      'upsertAcuteExamFindings',
    );

    const { element, queryClient } = renderPhysicalExamScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findInputByTestId(tree, 'exam-man-skin-input').props.onChangeText(
        'Sẩn phù rải rác cẳng tay, Dermographism dương tính.',
      );
      findPressableByTestId(tree, 'exam-man-organ-yes').props.onPress();
    });
    await act(async () => {
      findInputByTestId(tree, 'exam-man-organ-details-input').props.onChangeText(
        'Không ghi nhận khó thở, tụt huyết áp',
      );
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'exam-save-findings-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(upsertChronicSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exam_id: '1001',
        other_organ_abnormalities: true,
        other_organ_abnormality_details: 'Không ghi nhận khó thở, tụt huyết áp',
      }),
    );
    expect(upsertAcuteSpy).not.toHaveBeenCalled();

    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.sections?.physicalExam).toEqual(
      expect.objectContaining({
        skinDescription: 'Sẩn phù rải rác cẳng tay, Dermographism dương tính.',
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('branches to CAP acute exam findings, saves via upsertAcuteExamFindings, and navigates to DoctorLabs', async () => {
    const upsertAcuteSpy = jest.spyOn(
      examRepository,
      'upsertAcuteExamFindings',
    );
    const upsertChronicSpy = jest.spyOn(
      examRepository,
      'upsertChronicExamFindings',
    );

    const { element, navigate, queryClient } = renderPhysicalExamScreen(
      'mr-002',
      'pat-2',
      '1002',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // Negative vomiting count validation
    await act(async () => {
      findInputByTestId(tree, 'exam-cap-vomiting-input').props.onChangeText(
        '-1',
      );
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'exam-save-findings-button',
      ).props.onPress();
    });
    expect(upsertAcuteSpy).not.toHaveBeenCalled();

    // Valid CAP symptoms
    await act(async () => {
      findInputByTestId(tree, 'exam-cap-skin-input').props.onChangeText(
        'Mảng sẩn phù lan tỏa thân mình',
      );
      findInputByTestId(tree, 'exam-cap-resp-input').props.onChangeText(
        'Khò khè nhẹ',
      );
      findPressableByTestId(tree, 'exam-cap-resp-worse').props.onPress();
      findInputByTestId(tree, 'exam-cap-cardio-input').props.onChangeText(
        'Nhịp tim nhanh',
      );
      findInputByTestId(tree, 'exam-cap-gi-input').props.onChangeText(
        'Đau bụng, buồn nôn',
      );
      findInputByTestId(tree, 'exam-cap-vomiting-input').props.onChangeText(
        '2',
      );
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'exam-save-findings-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(upsertAcuteSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exam_id: '1002',
        skin_symptoms: 'Mảng sẩn phù lan tỏa thân mình',
        respiratory_symptoms: 'Khò khè nhẹ',
        respiratory_symptoms_vs_usual: 'Nặng hơn',
        cardiovascular_symptoms: 'Nhịp tim nhanh',
        gastrointestinal_symptoms: 'Đau bụng, buồn nôn',
        vomiting_count: 2,
      }),
    );
    expect(upsertChronicSpy).not.toHaveBeenCalled();

    // Navigate to DoctorLabs
    await act(async () => {
      await findPressableByTestId(
        tree,
        'exam-next-labs-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(navigate).toHaveBeenCalledWith(
      'DoctorLabs',
      expect.objectContaining({
        medicalRecordId: 'mr-002',
        patientId: 'pat-2',
        examId: '1002',
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('keeps local_draft offline without API writes and enforces 1009/1010 locks', async () => {
    const addVitalSignsSpy = jest.spyOn(examRepository, 'addVitalSigns');
    onlineManager.setOnline(false);

    const offlineRender = renderPhysicalExamScreen('mr-001', 'pat-1', '1001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(offlineRender.element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findInputByTestId(tree, 'exam-hr-input').props.onChangeText('78');
    });
    await act(async () => {
      await findPressableByTestId(tree, 'exam-save-vitals-button').props.onPress();
    });
    await flushPromises();

    expect(addVitalSignsSpy).not.toHaveBeenCalled();
    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.syncState).toBe('local_draft');
    expect(draft?.sections?.physicalExam).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    offlineRender.queryClient.clear();

    onlineManager.setOnline(true);
    const otherDocRender = renderPhysicalExamScreen(
      'mr-other-doc-001',
      'pat-002',
    );
    await act(async () => {
      tree = ReactTestRenderer.create(otherDocRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'exam-guard-1009' })),
    ).toContain('1009');
    expect(
      findPressableByTestId(tree, 'exam-save-vitals-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    otherDocRender.queryClient.clear();

    const completedRender = renderPhysicalExamScreen(
      'mr-completed-001',
      'pat-001',
    );
    await act(async () => {
      tree = ReactTestRenderer.create(completedRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'exam-guard-1010' })),
    ).toContain('1010');
    expect(
      findPressableByTestId(tree, 'exam-save-findings-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    completedRender.queryClient.clear();
  });
});
