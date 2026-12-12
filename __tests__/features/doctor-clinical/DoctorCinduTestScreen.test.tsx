import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PROMS_SCORE_BOUNDS } from '../../../src/contracts/doctorClinicalV3.contract';
import type { DoctorWorkspaceStackParamList } from '../../../src/core/navigation/routeTypes';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearToken } from '../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetDoctorCaseDetailMockStore } from '../../../src/features/doctor/api/doctorCaseDetailMock';
import * as doctorCaseDetailRepository from '../../../src/features/doctor/api/doctorCaseDetailRepository';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { promsLocalAdapter } from '../../../src/features/doctor-clinical/adapters/promsLocalAdapter';
import * as clinicalCatalogRepository from '../../../src/features/doctor-clinical/api/clinicalCatalogRepository';
import {
  resetDoctorClinicalMockStore,
  upsertExamPromsMock,
} from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorCinduTestScreen } from '../../../src/features/doctor-clinical/screens/DoctorCinduTestScreen';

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

function renderCinduScreen(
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
    'DoctorCinduTest'
  >['navigation'];

  const route = {
    key: `DoctorCinduTest-${medicalRecordId}`,
    name: 'DoctorCinduTest',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorCinduTest'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorCinduTestScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorCinduTestScreen & DoctorStimulationTestSheet', () => {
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

  it('renders only selected tests (not all 7), saves drug discontinuation session, and shows CAP info guard', async () => {
    const upsertSessionSpy = jest.spyOn(
      clinicalCatalogRepository,
      'upsertStimulationTestSession',
    );

    const { element, queryClient } = renderCinduScreen(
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

    // Empty selected list does not render all 7 test cards
    expect(
      tree.root.findAllByProps({ testID: 'cindu-empty-tests-card' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAll(n =>
        String(n.props?.testID ?? '').startsWith('cindu-result-card-'),
      ).length,
    ).toBe(0);

    // Save discontinuation conditions
    await act(async () => {
      findPressableByTestId(tree, 'cindu-antihistamine-yes').props.onPress();
      findPressableByTestId(tree, 'cindu-corticosteroid-yes').props.onPress();
    });
    await act(async () => {
      findInputByTestId(
        tree,
        'cindu-antihistamine-days-input',
      ).props.onChangeText('3');
      findInputByTestId(
        tree,
        'cindu-corticosteroid-days-input',
      ).props.onChangeText('7');
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'cindu-save-session-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(upsertSessionSpy).toHaveBeenCalledWith('mr-001', '1001', {
      antihistamine_discontinued: true,
      antihistamine_discontinuation_days: 3,
      corticosteroid_discontinued: true,
      corticosteroid_discontinuation_days: 7,
    });
    expect(clinicalDraftStore.getDraft('mr-001')?.sections?.cindu).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();

    // CAP record guard
    const capRender = renderCinduScreen('mr-002', 'pat-2', '1002');
    await act(async () => {
      tree = ReactTestRenderer.create(capRender.element);
    });
    await flushPromises();
    await flushPromises();

    const capAlert = tree.root.findByProps({ testID: 'cindu-cap-info-alert' });
    expect(collectText(capAlert)).toContain('mạn tính');
    await act(async () => {
      findPressableByTestId(
        tree,
        'cindu-cap-go-diagnosis-button',
      ).props.onPress();
    });
    expect(capRender.navigate).toHaveBeenCalledWith(
      'DoctorDiagnosis',
      expect.objectContaining({ medicalRecordId: 'mr-002', examId: '1002' }),
    );

    await act(async () => {
      tree.unmount();
    });
    capRender.queryClient.clear();
  });

  it('loads 7 test types in DoctorStimulationTestSheet, sets default units, validates NRS 0-10, and supports create/edit/delete', async () => {
    const createSpy = jest.spyOn(
      clinicalCatalogRepository,
      'createStimulationTestResults',
    );
    const updateSpy = jest.spyOn(
      clinicalCatalogRepository,
      'updateStimulationTestResult',
    );
    const deleteSpy = jest.spyOn(
      clinicalCatalogRepository,
      'deleteStimulationTestResult',
    );

    const { element, queryClient } = renderCinduScreen(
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
      findPressableByTestId(tree, 'cindu-add-test-button').props.onPress();
    });
    await flushPromises();

    const typeButtons = tree.root.findAll(
      n =>
        String(n.props?.testID ?? '').startsWith('stimulation-sheet-type-') &&
        typeof n.props?.onPress === 'function',
    );
    expect(typeButtons).toHaveLength(7);

    // Select Cold test -> default unit °C, then Dermographism -> default unit mm
    await act(async () => {
      findPressableByTestId(tree, 'stimulation-sheet-type-2').props.onPress();
    });
    expect(
      findInputByTestId(tree, 'stimulation-sheet-unit-input').props.value,
    ).toBe('°C');

    await act(async () => {
      findPressableByTestId(tree, 'stimulation-sheet-type-1').props.onPress();
    });
    expect(
      findInputByTestId(tree, 'stimulation-sheet-unit-input').props.value,
    ).toBe('mm');

    // Out-of-bounds NRS score -> blocks submit
    await act(async () => {
      findInputByTestId(
        tree,
        'stimulation-sheet-itch-nrs-input',
      ).props.onChangeText('12');
    });
    await act(async () => {
      findPressableByTestId(
        tree,
        'stimulation-sheet-save-button',
      ).props.onPress();
    });
    expect(createSpy).not.toHaveBeenCalled();
    expect(
      collectText(
        tree.root.findByProps({
          testID: 'stimulation-sheet-itch-nrs-input-error',
        }),
      ),
    ).toContain('0');

    // Valid values -> create
    await act(async () => {
      findPressableByTestId(
        tree,
        'stimulation-sheet-result-Duong tinh',
      ).props.onPress();
      findInputByTestId(
        tree,
        'stimulation-sheet-threshold-input',
      ).props.onChangeText('3');
      findInputByTestId(
        tree,
        'stimulation-sheet-itch-nrs-input',
      ).props.onChangeText('6');
      findInputByTestId(
        tree,
        'stimulation-sheet-pain-nrs-input',
      ).props.onChangeText('1');
      findInputByTestId(
        tree,
        'stimulation-sheet-burning-nrs-input',
      ).props.onChangeText('2');
    });

    await act(async () => {
      await findPressableByTestId(
        tree,
        'stimulation-sheet-save-button',
      ).props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith('mr-001', '1001', {
      items: [
        expect.objectContaining({
          test_type_id: '1',
          result: 'Duong tinh',
          numeric_threshold: 3,
          unit: 'mm',
          itch_nrs_score: 6,
          pain_nrs_score: 1,
          burning_nrs_score: 2,
        }),
      ],
    });

    // Only 1 selected test card rendered
    const resultCards = tree.root.findAll(
      n =>
        String(n.props?.testID ?? '').startsWith('cindu-result-card-') &&
        typeof n.type === 'string',
    );
    expect(resultCards).toHaveLength(1);
    const resultCardText = collectText(resultCards[0]);
    expect(resultCardText).toContain('Da vẽ nổi');
    expect(resultCardText).toContain('3 mm');
    expect(resultCardText).toContain('Dương tính');

    // Edit existing test
    const editBtn = tree.root.find(
      n =>
        String(n.props?.testID ?? '').startsWith('cindu-edit-result-') &&
        typeof n.props?.onPress === 'function',
    );
    await act(async () => {
      editBtn.props.onPress();
    });
    await act(async () => {
      findInputByTestId(
        tree,
        'stimulation-sheet-threshold-input',
      ).props.onChangeText('4');
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'stimulation-sheet-save-button',
      ).props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ numeric_threshold: 4 }),
    );

    // Delete existing test
    const deleteBtn = tree.root.find(
      n =>
        String(n.props?.testID ?? '').startsWith('cindu-delete-result-') &&
        typeof n.props?.onPress === 'function',
    );
    await act(async () => {
      await deleteBtn.props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(deleteSpy).toHaveBeenCalled();
    expect(
      tree.root.findAll(
        n =>
          String(n.props?.testID ?? '').startsWith('cindu-result-card-') &&
          typeof n.type === 'string',
      ),
    ).toHaveLength(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('validates 4 PROMS bounds (UCT, AECT, DLQI, CU-Q2oL), syncs with backend getExamProms/upsertExamProms, and updates cindu draft', async () => {
    upsertExamPromsMock('1001', {
      uct_score: 12,
      aect_score: 14,
      dlqi_score: 6,
      cu_q2ol_score: 35,
    });
    const getPromsSpy = jest.spyOn(examRepository, 'getExamProms');
    const upsertPromsSpy = jest.spyOn(examRepository, 'upsertExamProms');
    const savePromsSpy = jest.spyOn(promsLocalAdapter, 'saveScores');
    const { element, navigate, queryClient } = renderCinduScreen(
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

    expect(getPromsSpy).toHaveBeenCalledWith('1001');
    const initialPromsCardText = collectText(
      tree.root.findByProps({ testID: 'cindu-proms-card' }),
    );
    expect(initialPromsCardText).toContain('12 / 16');
    expect(initialPromsCardText).toContain('14 / 16');
    expect(initialPromsCardText).toContain('6 / 30');
    expect(initialPromsCardText).toContain('35 / 100');
    savePromsSpy.mockClear();

    await act(async () => {
      findPressableByTestId(tree, 'cindu-proms-edit-toggle').props.onPress();
    });

    // Out of bounds values
    await act(async () => {
      findInputByTestId(tree, 'cindu-proms-uct-input').props.onChangeText(
        String(PROMS_SCORE_BOUNDS.UCT.max + 1),
      );
      findInputByTestId(tree, 'cindu-proms-aect-input').props.onChangeText(
        '-1',
      );
      findInputByTestId(tree, 'cindu-proms-dlqi-input').props.onChangeText(
        String(PROMS_SCORE_BOUNDS.DLQI.max + 1),
      );
      findInputByTestId(tree, 'cindu-proms-cuq2ol-input').props.onChangeText(
        String(PROMS_SCORE_BOUNDS['CU-Q2oL'].max + 1),
      );
    });
    await act(async () => {
      findPressableByTestId(tree, 'cindu-proms-save-button').props.onPress();
    });

    expect(savePromsSpy).not.toHaveBeenCalled();
    expect(upsertPromsSpy).not.toHaveBeenCalled();
    expect(
      collectText(
        tree.root.findByProps({ testID: 'cindu-proms-uct-input-error' }),
      ),
    ).toContain('0–16');
    expect(
      collectText(
        tree.root.findByProps({ testID: 'cindu-proms-dlqi-input-error' }),
      ),
    ).toContain('0–30');
    expect(
      collectText(
        tree.root.findByProps({ testID: 'cindu-proms-cuq2ol-input-error' }),
      ),
    ).toContain('0–100');

    // Valid values
    await act(async () => {
      findInputByTestId(tree, 'cindu-proms-uct-input').props.onChangeText('7');
      findInputByTestId(tree, 'cindu-proms-aect-input').props.onChangeText('9');
      findInputByTestId(tree, 'cindu-proms-dlqi-input').props.onChangeText(
        '11',
      );
      findInputByTestId(tree, 'cindu-proms-cuq2ol-input').props.onChangeText(
        '54',
      );
    });
    await act(async () => {
      findPressableByTestId(tree, 'cindu-proms-save-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(savePromsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        medicalRecordId: 'mr-001',
        examId: '1001',
        uct: 7,
        aect: 9,
        dlqi: 11,
        cuQ2ol: 54,
        source: 'local_adapter',
      }),
    );
    expect(upsertPromsSpy).toHaveBeenCalledWith('1001', {
      uct_score: 7,
      aect_score: 9,
      dlqi_score: 11,
      cu_q2ol_score: 54,
    });
    expect(promsLocalAdapter.getScores('mr-001', '1001')?.source).toBe(
      'backend',
    );
    expect(clinicalDraftStore.getPendingOps('mr-001')).toHaveLength(0);

    const promsCardText = collectText(
      tree.root.findByProps({ testID: 'cindu-proms-card' }),
    );
    expect(promsCardText).toContain('7 / 16');
    expect(promsCardText).toContain('9 / 16');
    expect(promsCardText).toContain('11 / 30');
    expect(promsCardText).toContain('54 / 100');

    await act(async () => {
      findPressableByTestId(
        tree,
        'cindu-next-diagnosis-button',
      ).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorDiagnosis',
      expect.objectContaining({ medicalRecordId: 'mr-001', examId: '1001' }),
    );
    expect(clinicalDraftStore.getDraft('mr-001')?.sections?.cindu).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('blocks API mutations offline while queueing pendingOps for session & PROMS, and enforces missing examId + 1009/1010 locks', async () => {
    const upsertSessionSpy = jest.spyOn(
      clinicalCatalogRepository,
      'upsertStimulationTestSession',
    );
    const upsertPromsSpy = jest.spyOn(examRepository, 'upsertExamProms');
    onlineManager.setOnline(false);

    const offlineRender = renderCinduScreen('mr-001', 'pat-1', '1001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(offlineRender.element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(tree, 'cindu-antihistamine-yes').props.onPress();
      findPressableByTestId(tree, 'cindu-save-session-button').props.onPress();
    });
    expect(upsertSessionSpy).not.toHaveBeenCalled();
    expect(clinicalDraftStore.getDraft('mr-001')?.syncState).toBe(
      'local_draft',
    );
    expect(
      clinicalDraftStore
        .getPendingOps('mr-001')
        .some(
          op =>
            op.opKey === 'cindu:session' &&
            op.type === 'upsert_stimulation_session',
        ),
    ).toBe(true);

    // Save PROMS offline -> local cache + pending op 'proms:all'
    await act(async () => {
      findPressableByTestId(tree, 'cindu-proms-edit-toggle').props.onPress();
    });
    await act(async () => {
      findInputByTestId(tree, 'cindu-proms-uct-input').props.onChangeText('8');
      findInputByTestId(tree, 'cindu-proms-aect-input').props.onChangeText(
        '10',
      );
      findInputByTestId(tree, 'cindu-proms-dlqi-input').props.onChangeText('5');
      findInputByTestId(tree, 'cindu-proms-cuq2ol-input').props.onChangeText(
        '40',
      );
    });
    await act(async () => {
      findPressableByTestId(tree, 'cindu-proms-save-button').props.onPress();
    });
    await flushPromises();

    expect(upsertPromsSpy).not.toHaveBeenCalled();
    expect(promsLocalAdapter.getScores('mr-001', '1001')).toEqual(
      expect.objectContaining({
        uct: 8,
        aect: 10,
        dlqi: 5,
        cuQ2ol: 40,
        source: 'local_adapter',
      }),
    );
    expect(
      clinicalDraftStore
        .getPendingOps('mr-001')
        .some(
          op =>
            op.opKey === 'proms:all' &&
            op.type === 'upsert_proms' &&
            op.payload.uct_score === 8,
        ),
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    offlineRender.queryClient.clear();

    // Missing examId on mr-active-001
    onlineManager.setOnline(true);
    const noExamRender = renderCinduScreen('mr-active-001', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(noExamRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(
        tree.root.findByProps({ testID: 'cindu-missing-exam-alert' }),
      ),
    ).toContain('phiên khám');

    await act(async () => {
      tree.unmount();
    });
    noExamRender.queryClient.clear();

    // 1009 lock
    const guard1009Render = renderCinduScreen('mr-other-doc-001', 'pat-002');
    await act(async () => {
      tree = ReactTestRenderer.create(guard1009Render.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'cindu-guard-1009' })),
    ).toContain('1009');
    expect(
      findPressableByTestId(tree, 'cindu-add-test-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    guard1009Render.queryClient.clear();

    // 1010 lock
    const guard1010Render = renderCinduScreen('mr-completed-001', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(guard1010Render.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'cindu-guard-1010' })),
    ).toContain('1010');
    expect(
      findPressableByTestId(tree, 'cindu-add-test-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    guard1010Render.queryClient.clear();

    // Pending guard
    jest
      .spyOn(doctorCaseDetailRepository, 'getDoctorCaseDetail')
      .mockResolvedValueOnce({
        id: 'mr-pending-cindu',
        patient_id: 'pat-001',
        patient_name: 'BN Chờ Tiếp Nhận',
        template_id: 'tmpl-man',
        template_name: 'Mề đay mạn tính',
        status: 'pending',
        created_at: '2026-09-29T08:00:00Z',
        answers: [],
      });
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValueOnce([]);
    const pendingRender = renderCinduScreen('mr-pending-cindu', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(pendingRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'cindu-guard-pending' })),
    ).toContain('chờ tiếp nhận');
    expect(
      findPressableByTestId(tree, 'cindu-add-test-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    pendingRender.queryClient.clear();
  });
});
