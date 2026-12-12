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
import { ClinicalStepNavBar } from '../../../src/features/doctor-clinical/components/ClinicalStepNavBar';
import { PatientStrip } from '../../../src/features/doctor-clinical/components/PatientStrip';
import { DoctorClinicalRecordHubScreen } from '../../../src/features/doctor-clinical/screens/DoctorClinicalRecordHubScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, networkMode: 'offlineFirst' },
      mutations: { retry: false, gcTime: 0, networkMode: 'online' },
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

function renderRecordHub(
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
    'DoctorClinicalRecordHub'
  >['navigation'];

  const route = {
    key: `DoctorClinicalRecordHub-${medicalRecordId}`,
    name: 'DoctorClinicalRecordHub',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorClinicalRecordHub'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorClinicalRecordHubScreen
              navigation={navigation}
              route={route}
            />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('PatientStrip, ClinicalStepNavBar & DoctorClinicalRecordHubScreen', () => {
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

  it('PatientStrip displays synced HH:mm and switches to offline local_draft warning', async () => {
    clinicalDraftStore.saveDraftSection('mr-001', 'wheal', { ok: true });
    clinicalDraftStore.markDraftSynced('mr-001');

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <ThemeProvider>
            <PatientStrip
              medicalRecordId="mr-001"
              patientName="Nguyễn Thị Mai"
              patientCode="BN-029184"
              age={35}
              genderLabel="Nữ"
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    const syncedText = collectText(
      tree.root.findByProps({ testID: 'patient-strip-autosave' }),
    );
    expect(syncedText).toContain('Đã lưu');

    await act(async () => {
      onlineManager.setOnline(false);
    });

    const offlineText = collectText(
      tree.root.findByProps({ testID: 'patient-strip-autosave' }),
    );
    expect(offlineText).toContain('Nháp cục bộ');

    await act(async () => {
      tree.unmount();
    });
  });

  it('ClinicalStepNavBar renders 11 clinical steps, marks active/done, and handles step selection', async () => {
    const onSelectStep = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <ThemeProvider>
            <ClinicalStepNavBar
              currentStep="DoctorLabs"
              completedSteps={['DoctorClinicalRecordHub', 'DoctorWheal']}
              onSelectStep={onSelectStep}
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    const activePill = findPressableByTestId(tree, 'clinical-step-DoctorLabs');
    expect(activePill.props.accessibilityState?.selected).toBe(true);

    const whealPill = findPressableByTestId(tree, 'clinical-step-DoctorWheal');
    expect(collectText(whealPill)).toContain('Sẩn phù');

    const followUpPill = findPressableByTestId(
      tree,
      'clinical-step-DoctorFollowUp',
    );
    await act(async () => {
      followUpPill.props.onPress();
    });
    expect(onSelectStep).toHaveBeenCalledWith(
      expect.objectContaining({ routeName: 'DoctorFollowUp' }),
    );

    await act(async () => {
      tree.unmount();
    });
  });

  it('saves Group 1 (serum sample) and Group 2 (onset weeks + manifestation) via examRepository and navigates to Wave 3 & legacy form', async () => {
    const updateExamSpy = jest.spyOn(examRepository, 'updateExam');
    const updateAdminSpy = jest.spyOn(
      examRepository,
      'updateMedicalRecordAdministrative',
    );
    const upsertDiagSpy = jest.spyOn(examRepository, 'upsertChronicDiagnosis');

    const { element, navigate, queryClient } = renderRecordHub(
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
      tree.root.findAllByProps({ testID: 'record-hub-patient-strip' }).length,
    ).toBeGreaterThan(0);

    // Group 1: Toggle serum_sample_collected -> No
    const serumNoBtn = findPressableByTestId(tree, 'record-hub-serum-no');
    await act(async () => {
      await serumNoBtn.props.onPress();
    });
    await flushPromises();

    expect(updateExamSpy).toHaveBeenCalledWith('1001', {
      serum_sample_collected: false,
    });

    // Group 2: Update onset_duration_weeks and save
    const onsetInput = findInputByTestId(tree, 'record-hub-onset-weeks-input');
    await act(async () => {
      onsetInput.props.onChangeText('12');
    });
    const saveOnsetBtn = findPressableByTestId(
      tree,
      'record-hub-save-onset-button',
    );
    await act(async () => {
      await saveOnsetBtn.props.onPress();
    });
    await flushPromises();

    expect(updateAdminSpy).toHaveBeenCalledWith('mr-001', {
      onset_duration_weeks: 12,
    });

    // Group 2: Select manifestation -> Cả hai
    const bothBtn = findPressableByTestId(tree, 'record-hub-manifest-both');
    await act(async () => {
      await bothBtn.props.onPress();
    });
    await flushPromises();

    expect(upsertDiagSpy).toHaveBeenCalledWith({
      record_id: 'mr-001',
      disease_course_manifestation: 'San phu + phu mach',
    });

    // Quick buttons for Wheal & Angioedema
    await act(async () => {
      findPressableByTestId(
        tree,
        'record-hub-open-wheal-button',
      ).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorWheal',
      expect.objectContaining({ medicalRecordId: 'mr-001', examId: '1001' }),
    );

    await act(async () => {
      findPressableByTestId(
        tree,
        'record-hub-open-angioedema-button',
      ).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorAngioedema',
      expect.objectContaining({ medicalRecordId: 'mr-001', examId: '1001' }),
    );

    // Group 3-9 checklist item (CIndU visible for MAN)
    await act(async () => {
      findPressableByTestId(
        tree,
        'record-hub-checklist-DoctorCinduTest',
      ).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorCinduTest',
      expect.objectContaining({ medicalRecordId: 'mr-001', examId: '1001' }),
    );

    // Legacy Dynamic Form button
    await act(async () => {
      findPressableByTestId(
        tree,
        'record-hub-open-legacy-form-button',
      ).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('DoctorCaseDetail', {
      medicalRecordId: 'mr-001',
      patientId: 'pat-1',
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('auto-initializes exam on mount for assigned in_progress record with no exams, reuses it on Group 1 save, and hides MAN-only items on CAP records', async () => {
    const createExamSpy = jest.spyOn(examRepository, 'createExam');
    const updateExamSpy = jest.spyOn(examRepository, 'updateExam');

    // mr-active-001 is in_progress, assigned to doc-001, and has no ExamRecord initially
    const { element, queryClient } = renderRecordHub(
      'mr-active-001',
      'pat-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();
    await flushPromises();

    expect(createExamSpy).toHaveBeenCalledTimes(1);
    expect(createExamSpy).toHaveBeenCalledWith({
      record_id: 'mr-active-001',
    });

    const createdExamResult = await createExamSpy.mock.results[0].value;
    expect(
      collectText(tree.root.findByProps({ testID: 'record-hub-summary-card' })),
    ).toContain(`#${createdExamResult.exam_id}`);

    const serumYesBtn = findPressableByTestId(tree, 'record-hub-serum-yes');
    await act(async () => {
      await serumYesBtn.props.onPress();
    });
    await flushPromises();

    // Tapping serum afterward must call updateExam and NOT a second createExam
    expect(createExamSpy).toHaveBeenCalledTimes(1);
    expect(updateExamSpy).toHaveBeenCalledWith(createdExamResult.exam_id, {
      serum_sample_collected: true,
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();

    // CAP record mr-002 hides CIndU checklist item
    const capRender = renderRecordHub('mr-002', 'pat-2', '1002');
    await act(async () => {
      tree = ReactTestRenderer.create(capRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({
        testID: 'record-hub-checklist-DoctorCinduTest',
      }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'record-hub-checklist-DoctorHistory' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    capRender.queryClient.clear();
  });

  it('awaits in-flight auto-create exam instead of firing duplicate POST /exams when serum is tapped immediately', async () => {
    let resolveCreateExam!: (
      exam: Awaited<ReturnType<typeof examRepository.createExam>>,
    ) => void;
    const deferredExamPromise = new Promise<
      Awaited<ReturnType<typeof examRepository.createExam>>
    >(resolve => {
      resolveCreateExam = resolve;
    });

    const originalCreateExam = examRepository.createExam;
    const createExamSpy = jest
      .spyOn(examRepository, 'createExam')
      .mockImplementationOnce(() => deferredExamPromise);
    const updateExamSpy = jest.spyOn(examRepository, 'updateExam');

    const { element, queryClient } = renderRecordHub(
      'mr-active-001',
      'pat-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(createExamSpy).toHaveBeenCalledTimes(1);
    expect(
      collectText(tree.root.findByProps({ testID: 'record-hub-summary-card' })),
    ).toContain('Đang khởi tạo phiên khám...');

    // Tap serum while auto-create is still pending
    const serumYesBtn = findPressableByTestId(tree, 'record-hub-serum-yes');
    await act(async () => {
      serumYesBtn.props.onPress();
    });

    // Resolve the deferred auto-create exam using real mock store so updateExam finds it
    const createdExam = await originalCreateExam({
      record_id: 'mr-active-001',
    });
    await act(async () => {
      resolveCreateExam(createdExam);
    });
    await flushPromises();
    await flushPromises();

    expect(createExamSpy).toHaveBeenCalledTimes(1);
    expect(updateExamSpy).toHaveBeenCalledWith(createdExam.exam_id, {
      serum_sample_collected: true,
    });

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('locks editing with 1009/1010 warnings and does not auto-create exam for pending, completed, other-doctor, or offline records', async () => {
    const createExamSpy = jest.spyOn(examRepository, 'createExam');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    // 1. Other doctor (1009)
    const otherDocRender = renderRecordHub('mr-other-doc-001', 'pat-002');
    await act(async () => {
      tree = ReactTestRenderer.create(otherDocRender.element);
    });
    await flushPromises();
    await flushPromises();

    const guard1009 = tree.root.findByProps({
      testID: 'record-hub-guard-1009',
    });
    expect(collectText(guard1009)).toContain('1009');
    expect(
      findPressableByTestId(tree, 'record-hub-serum-yes').props.disabled,
    ).toBe(true);
    expect(createExamSpy).not.toHaveBeenCalled();

    await act(async () => {
      tree.unmount();
    });
    otherDocRender.queryClient.clear();

    // 2. Completed record (1010)
    const completedRender = renderRecordHub('mr-completed-001', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(completedRender.element);
    });
    await flushPromises();
    await flushPromises();

    const guard1010 = tree.root.findByProps({
      testID: 'record-hub-guard-1010',
    });
    expect(collectText(guard1010)).toContain('1010');
    expect(
      findPressableByTestId(tree, 'record-hub-serum-yes').props.disabled,
    ).toBe(true);
    expect(createExamSpy).not.toHaveBeenCalled();

    await act(async () => {
      tree.unmount();
    });
    completedRender.queryClient.clear();

    // 3. Pending record (mr-102)
    const pendingRender = renderRecordHub('mr-102', 'pat-002');
    await act(async () => {
      tree = ReactTestRenderer.create(pendingRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'record-hub-claim-card' }).length,
    ).toBeGreaterThan(0);
    expect(createExamSpy).not.toHaveBeenCalled();

    // Claiming from Hub should refresh to in_progress and auto-initialize exam
    await act(async () => {
      findPressableByTestId(tree, 'record-hub-claim-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();
    await flushPromises();

    expect(createExamSpy).toHaveBeenCalledTimes(1);
    expect(createExamSpy).toHaveBeenCalledWith({ record_id: 'mr-102' });

    await act(async () => {
      tree.unmount();
    });
    pendingRender.queryClient.clear();

    // 4. Offline on in_progress assigned record (mr-active-001)
    createExamSpy.mockClear();
    onlineManager.setOnline(false);

    const offlineRender = renderRecordHub('mr-active-001', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(offlineRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(createExamSpy).not.toHaveBeenCalled();
    expect(
      collectText(tree.root.findByProps({ testID: 'record-hub-summary-card' })),
    ).toContain('Chưa có phiên khám');

    await act(async () => {
      tree.unmount();
    });
    offlineRender.queryClient.clear();
  });

  it('shows and hides wheal/angioedema CTAs and ClinicalStepNavBar pills across all 3 manifestation modes', async () => {
    const { element, queryClient } = renderRecordHub('mr-001', 'pat-1', '1001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // Mode 1: Chỉ sẩn phù -> hides Angioedema button & step pill
    await act(async () => {
      findPressableByTestId(tree, 'record-hub-manifest-wheal').props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'record-hub-open-wheal-button' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'clinical-step-DoctorWheal' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'record-hub-open-angioedema-button' })
        .length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'clinical-step-DoctorAngioedema' })
        .length,
    ).toBe(0);

    // Mode 2: Chỉ phù mạch -> hides Wheal button & step pill
    await act(async () => {
      findPressableByTestId(tree, 'record-hub-manifest-angio').props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'record-hub-open-wheal-button' })
        .length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'clinical-step-DoctorWheal' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'record-hub-open-angioedema-button' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'clinical-step-DoctorAngioedema' })
        .length,
    ).toBeGreaterThan(0);

    // Mode 3: Cả hai (San phu + phu mach) -> shows both buttons & step pills
    await act(async () => {
      findPressableByTestId(tree, 'record-hub-manifest-both').props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'record-hub-open-wheal-button' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'clinical-step-DoctorWheal' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'record-hub-open-angioedema-button' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'clinical-step-DoctorAngioedema' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('queues Hub writes in pendingOps when offline and auto-syncs via PatientStrip upon reconnecting', async () => {
    const updateExamSpy = jest.spyOn(examRepository, 'updateExam');
    const updateAdminSpy = jest.spyOn(
      examRepository,
      'updateMedicalRecordAdministrative',
    );
    const upsertDiagSpy = jest.spyOn(examRepository, 'upsertChronicDiagnosis');

    onlineManager.setOnline(false);

    const { element, queryClient } = renderRecordHub('mr-001', 'pat-1', '1001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // Perform all 3 Hub writes while offline
    await act(async () => {
      findPressableByTestId(tree, 'record-hub-serum-no').props.onPress();
    });
    await act(async () => {
      findInputByTestId(
        tree,
        'record-hub-onset-weeks-input',
      ).props.onChangeText('14');
    });
    await act(async () => {
      findPressableByTestId(
        tree,
        'record-hub-save-onset-button',
      ).props.onPress();
    });
    await act(async () => {
      findPressableByTestId(tree, 'record-hub-manifest-wheal').props.onPress();
    });
    await flushPromises();

    expect(updateExamSpy).not.toHaveBeenCalled();
    expect(updateAdminSpy).not.toHaveBeenCalled();
    expect(upsertDiagSpy).not.toHaveBeenCalled();

    const offlineDraft = clinicalDraftStore.getDraft('mr-001');
    expect(offlineDraft?.syncState).toBe('local_draft');
    expect(
      clinicalDraftStore.getPendingOps('mr-001').map(op => op.opKey),
    ).toEqual(['hub:serum', 'hub:onset', 'hub:manifestation']);

    // Reconnect -> PatientStrip auto-sync replays all 3 ops and marks draft synced
    await act(async () => {
      onlineManager.setOnline(true);
    });
    await flushPromises();
    await flushPromises();
    await flushPromises();

    expect(updateExamSpy).toHaveBeenCalledWith('1001', {
      serum_sample_collected: false,
    });
    expect(updateAdminSpy).toHaveBeenCalledWith('mr-001', {
      onset_duration_weeks: 14,
    });
    expect(upsertDiagSpy).toHaveBeenCalledWith({
      record_id: 'mr-001',
      disease_course_manifestation: 'Chi san phu',
    });

    const syncedDraft = clinicalDraftStore.getDraft('mr-001');
    expect(syncedDraft?.syncState).toBe('synced');
    expect(clinicalDraftStore.getPendingOps('mr-001')).toHaveLength(0);
    expect(
      collectText(tree.root.findByProps({ testID: 'patient-strip-autosave' })),
    ).toContain('Đã lưu');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('queues pendingOp with sync_error when an online Hub write fails and replays it on 1-tap PatientStrip retry', async () => {
    const updateAdminSpy = jest
      .spyOn(examRepository, 'updateMedicalRecordAdministrative')
      .mockRejectedValueOnce(new Error('Mất kết nối tạm thời'));

    const { element, queryClient } = renderRecordHub('mr-001', 'pat-1', '1001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findInputByTestId(
        tree,
        'record-hub-onset-weeks-input',
      ).props.onChangeText('10');
    });
    await act(async () => {
      findPressableByTestId(
        tree,
        'record-hub-save-onset-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(clinicalDraftStore.getDraft('mr-001')?.syncState).toBe('sync_error');
    expect(
      clinicalDraftStore.getPendingOps('mr-001').map(op => op.opKey),
    ).toEqual(['hub:onset']);

    // 1-tap retry via PatientStrip sync button
    await act(async () => {
      findPressableByTestId(tree, 'patient-strip-sync-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(updateAdminSpy).toHaveBeenCalledTimes(2);
    expect(updateAdminSpy).toHaveBeenLastCalledWith('mr-001', {
      onset_duration_weeks: 10,
    });
    expect(clinicalDraftStore.getDraft('mr-001')?.syncState).toBe('synced');
    expect(clinicalDraftStore.getPendingOps('mr-001')).toHaveLength(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
