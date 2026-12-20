import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearToken } from '../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import type { DoctorWorkspaceStackParamList } from '../../../src/core/navigation/routeTypes';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { resetDoctorCaseDetailMockStore } from '../../../src/features/doctor/api/doctorCaseDetailMock';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import {
  resetDoctorClinicalMockStore,
  upsertExamPromsMock,
} from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { hisSourceAdapter } from '../../../src/features/doctor-clinical/adapters/hisSourceAdapter';
import { promsLocalAdapter } from '../../../src/features/doctor-clinical/adapters/promsLocalAdapter';
import { DoctorPreExamSummaryScreen } from '../../../src/features/doctor-clinical/screens/DoctorPreExamSummaryScreen';
import { DoctorDataSourceScreen } from '../../../src/features/doctor-clinical/screens/DoctorDataSourceScreen';
import { resetMockLesionState } from '../../../src/features/lesion/api/lesionMock';
import { resetMockUas7State } from '../../../src/features/uas7/api/uas7Mock';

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

function renderPreExamSummary(
  medicalRecordId = 'mr-active-001',
  patientId = 'pat-001',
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
    'DoctorPreExamSummary'
  >['navigation'];

  const route = {
    key: `DoctorPreExamSummary-${medicalRecordId}`,
    name: 'DoctorPreExamSummary',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorPreExamSummary'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPreExamSummaryScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

function renderDataSource(
  medicalRecordId = 'mr-active-001',
  patientId = 'pat-001',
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
    'DoctorDataSource'
  >['navigation'];

  const route = {
    key: `DoctorDataSource-${medicalRecordId}`,
    name: 'DoctorDataSource',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorDataSource'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorDataSourceScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorPreExamSummaryScreen & DoctorDataSourceScreen', () => {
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
    resetMockUas7State();
    resetMockLesionState();
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('renders red allergy banner when allergy/anaphylaxis history exists, 4 stat tiles, summary, and navigates to #source / #record', async () => {
    clinicalDraftStore.saveDraftSection('mr-active-001', 'allergyContext', {
      previous_medication_reaction: true,
      suspected_medication: 'NSAIDs',
      medication_history_details: 'Phản ứng nổi mày đay sau NSAIDs',
    });
    promsLocalAdapter.saveScores({
      medicalRecordId: 'mr-active-001',
      uct: 7,
    });

    const { element, navigate, queryClient } = renderPreExamSummary(
      'mr-active-001',
      'pat-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    const alertNode = tree.root.findByProps({
      testID: 'pre-exam-allergy-alert',
    });
    expect(collectText(alertNode)).toContain('NSAIDs');

    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-metric-uas7' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-metric-uct' }).length,
    ).toBeGreaterThan(0);
    expect(
      collectText(tree.root.findByProps({ testID: 'pre-exam-metric-uct' })),
    ).toContain('7 / 16');
    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-metric-angioedema' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-metric-adherence' }).length,
    ).toBeGreaterThan(0);

    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-summary-card' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-progress-card' }).length,
    ).toBeGreaterThan(0);

    const openSourceBtn = findPressableByTestId(
      tree,
      'pre-exam-open-source-button',
    );
    await act(async () => {
      openSourceBtn.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorDataSource',
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
        patientId: 'pat-001',
      }),
    );

    const openRecordBtn = findPressableByTestId(
      tree,
      'pre-exam-open-record-button',
    );
    await act(async () => {
      openRecordBtn.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorClinicalRecordHub',
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
        patientId: 'pat-001',
      }),
    );

    const bhytSummaryText = collectText(
      tree.root.findByProps({ testID: 'pre-exam-bhyt-summary' }),
    );
    expect(bhytSummaryText).toContain('DN4012345678901');
    expect(bhytSummaryText).toContain('31/12/2027');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('hydrates UCT metric from backend getExamProms and caches into promsLocalAdapter', async () => {
    upsertExamPromsMock('1001', {
      uct_score: 13,
      aect_score: 11,
    });
    const getPromsSpy = jest.spyOn(examRepository, 'getExamProms');

    const { element, queryClient } = renderPreExamSummary(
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
    expect(
      collectText(tree.root.findByProps({ testID: 'pre-exam-metric-uct' })),
    ).toContain('13 / 16');
    expect(promsLocalAdapter.getScores('mr-001', '1001')).toEqual(
      expect.objectContaining({
        uct: 13,
        aect: 11,
        source: 'backend',
      }),
    );
    const missingBhytText = collectText(
      tree.root.findByProps({ testID: 'pre-exam-bhyt-summary' }),
    );
    expect(missingBhytText).toContain('Chưa có BHYT');
    expect(missingBhytText).not.toContain('null');
    expect(missingBhytText).not.toContain('undefined');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('omits allergy alert when no allergy history exists and supports claiming a pending record', async () => {
    const { element, queryClient } = renderPreExamSummary('mr-101', 'pat-001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-allergy-alert' }).length,
    ).toBe(0);

    const claimButton = findPressableByTestId(tree, 'pre-exam-claim-button');
    await act(async () => {
      await claimButton.props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'pre-exam-claim-button' }).length,
    ).toBe(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('renders DoctorDataSourceScreen with HIS, BN nhập, Hệ thống cards, sync status, and UX prefill callout', async () => {
    hisSourceAdapter.markLinked('mr-active-001', 'HIS-2026-991', 'pat-001');

    const { element, navigate, queryClient } = renderDataSource(
      'mr-active-001',
      'pat-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'data-source-his-card' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'data-source-patient-card' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'data-source-system-card' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'data-source-ux-alert' }).length,
    ).toBeGreaterThan(0);

    const hisCardText = collectText(
      tree.root.findByProps({ testID: 'data-source-his-card' }),
    );
    expect(hisCardText).toContain('HIS-2026-991');

    const openRecordBtn = findPressableByTestId(
      tree,
      'data-source-open-record-button',
    );
    await act(async () => {
      openRecordBtn.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorClinicalRecordHub',
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
        patientId: 'pat-001',
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
