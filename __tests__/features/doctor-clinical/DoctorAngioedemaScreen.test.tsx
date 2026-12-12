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
import * as doctorCaseDetailRepository from '../../../src/features/doctor/api/doctorCaseDetailRepository';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { promsLocalAdapter } from '../../../src/features/doctor-clinical/adapters/promsLocalAdapter';
import {
  getExamPromsMock,
  resetDoctorClinicalMockStore,
  upsertExamPromsMock,
} from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorAngioedemaScreen } from '../../../src/features/doctor-clinical/screens/DoctorAngioedemaScreen';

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

function renderAngioedemaScreen(params?: {
  medicalRecordId?: string;
  patientId?: string;
  examId?: string;
  assignedDoctorId?: string;
}) {
  const medicalRecordId = params?.medicalRecordId ?? 'mr-001';
  const patientId = params?.patientId ?? 'pat-1';
  const examId = params?.examId;
  const assignedDoctorId = params?.assignedDoctorId;

  const queryClient = createTestQueryClient();
  const navigate = jest.fn();
  const navigation = {
    navigate,
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
  } as unknown as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorAngioedema'
  >['navigation'];

  const route = {
    key: `DoctorAngioedema-${medicalRecordId}`,
    name: 'DoctorAngioedema',
    params: { medicalRecordId, patientId, examId, assignedDoctorId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorAngioedema'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorAngioedemaScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorAngioedemaScreen', () => {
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

  const mountedTrees: ReactTestRenderer.ReactTestRenderer[] = [];
  const createdQueryClients: QueryClient[] = [];

  function trackTree(tree: ReactTestRenderer.ReactTestRenderer) {
    mountedTrees.push(tree);
    return tree;
  }

  afterEach(async () => {
    jest.useRealTimers();
    while (mountedTrees.length > 0) {
      const t = mountedTrees.pop()!;
      await act(async () => {
        t.unmount();
      });
    }
    while (createdQueryClients.length > 0) {
      createdQueryClients.pop()!.clear();
    }
    await act(async () => {
      onlineManager.setOnline(true);
    });
    jest.restoreAllMocks();
    await act(async () => {
      await useSessionStore.getState().clearSessionAndSensitiveCache();
    });
    clearMedicalCache();
    await clearToken();
  });

  it('triggers airway emergency AlertBox immediately when selecting tongue or laryngeal swelling', async () => {
    const { element, queryClient } = renderAngioedemaScreen({
      medicalRecordId: 'mr-001',
      patientId: 'pat-1',
      examId: '1001',
    });
    createdQueryClients.push(queryClient);
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = trackTree(ReactTestRenderer.create(element));
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'angioedema-airway-emergency-alert' })
        .length,
    ).toBe(0);

    // Select tongue
    await act(async () => {
      findPressableByTestId(tree, 'angioedema-site-tongue').props.onPress();
    });

    const emergencyAlert = tree.root.findByProps({
      testID: 'angioedema-airway-emergency-alert',
    });
    expect(collectText(emergencyAlert)).toContain('đường thở');

    // Deselect tongue, select laryngeal
    await act(async () => {
      findPressableByTestId(tree, 'angioedema-site-tongue').props.onPress();
      findPressableByTestId(tree, 'angioedema-site-laryngeal').props.onPress();
    });
    expect(
      tree.root.findAllByProps({ testID: 'angioedema-airway-emergency-alert' })
        .length,
    ).toBeGreaterThan(0);

    // Deselect laryngeal -> disappears
    await act(async () => {
      findPressableByTestId(tree, 'angioedema-site-laryngeal').props.onPress();
    });
    expect(
      tree.root.findAllByProps({ testID: 'angioedema-airway-emergency-alert' })
        .length,
    ).toBe(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('hydrates AECT from backend getExamProms, saves angioedema sites, AAS7, partial AECT via upsertExamProms preserving other PROMS, and navigates to DoctorHistory', async () => {
    upsertExamPromsMock('1001', {
      uct_score: 10,
      aect_score: 6,
      dlqi_score: 8,
      cu_q2ol_score: 42,
    });
    const getPromsSpy = jest.spyOn(examRepository, 'getExamProms');
    const upsertChronicSpy = jest.spyOn(
      examRepository,
      'upsertChronicExamFindings',
    );
    const upsertPromsSpy = jest.spyOn(examRepository, 'upsertExamProms');
    const saveScoresSpy = jest.spyOn(promsLocalAdapter, 'saveScores');

    const { element, navigate, queryClient } = renderAngioedemaScreen({
      medicalRecordId: 'mr-001',
      patientId: 'pat-1',
      examId: '1001',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(getPromsSpy).toHaveBeenCalledWith('1001');
    expect(findInputByTestId(tree, 'angioedema-aect-input').props.value).toBe(
      '6',
    );

    await act(async () => {
      findPressableByTestId(tree, 'angioedema-current-yes').props.onPress();
      findPressableByTestId(tree, 'angioedema-episode-yes').props.onPress();
      findPressableByTestId(tree, 'angioedema-last-week-yes').props.onPress();
      findPressableByTestId(tree, 'angioedema-site-lip').props.onPress();
      findPressableByTestId(tree, 'angioedema-site-eyelid').props.onPress();
      findPressableByTestId(tree, 'angioedema-site-other').props.onPress();
    });

    await act(async () => {
      findInputByTestId(tree, 'angioedema-other-site-input').props.onChangeText(
        'Vùng má trái',
      );
      findPressableByTestId(tree, 'angioedema-side-bilateral').props.onPress();
      findInputByTestId(
        tree,
        'angioedema-episode-count-input',
      ).props.onChangeText('4');
      findInputByTestId(
        tree,
        'angioedema-hospitalization-count-input',
      ).props.onChangeText('1');
      findInputByTestId(
        tree,
        'angioedema-duration-no-med-input',
      ).props.onChangeText('12–18 giờ');
      findInputByTestId(
        tree,
        'angioedema-duration-with-med-input',
      ).props.onChangeText('4–6 giờ');
      findPressableByTestId(tree, 'angioedema-onset-angio').props.onPress();
      findInputByTestId(tree, 'angioedema-interval-input').props.onChangeText(
        '2',
      );
      findInputByTestId(tree, 'angioedema-aas7-input').props.onChangeText('8');
      findInputByTestId(tree, 'angioedema-aect-input').props.onChangeText('9');
    });

    await act(async () => {
      await findPressableByTestId(
        tree,
        'angioedema-save-button',
      ).props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(upsertChronicSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exam_id: '1001',
        currently_has_angioedema: true,
        angioedema_during_episode: true,
        angioedema_within_last_week: true,
        lip_swelling: true,
        eyelid_swelling: true,
        swelling_at_other_sites: true,
        other_swelling_site_details: 'Vùng má trái',
        angioedema_side: 'Hai bên',
        angioedema_episode_count: 4,
        severe_angioedema_hospitalization_count: 1,
        angioedema_duration_without_medication: '12–18 giờ',
        angioedema_duration_with_medication: '4–6 giờ',
        onset_order_relative_to_wheals: 'Phù mạch',
        occurrence_interval: '2',
        aas7_score: 8,
      }),
    );

    expect(upsertPromsSpy).toHaveBeenCalledWith('1001', { aect_score: 9 });
    expect(getExamPromsMock('1001')).toEqual(
      expect.objectContaining({
        uct_score: 10,
        aect_score: 9,
        dlqi_score: 8,
        cu_q2ol_score: 42,
      }),
    );
    expect(saveScoresSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        medicalRecordId: 'mr-001',
        examId: '1001',
        aect: 9,
      }),
    );
    expect(promsLocalAdapter.getScores('mr-001', '1001')).toEqual(
      expect.objectContaining({
        uct: 10,
        aect: 9,
        dlqi: 8,
        cuQ2ol: 42,
        source: 'backend',
      }),
    );
    expect(clinicalDraftStore.getPendingOps('mr-001')).toHaveLength(0);

    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.sections?.angioedema).toBeTruthy();

    await act(async () => {
      findPressableByTestId(tree, 'angioedema-next-button').props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorHistory',
      expect.objectContaining({
        medicalRecordId: 'mr-001',
        patientId: 'pat-1',
        examId: '1001',
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('validates AECT range (0..16), supports offline local_draft & pendingOps without API writes, and enforces 1009/1010 guards', async () => {
    const upsertChronicSpy = jest.spyOn(
      examRepository,
      'upsertChronicExamFindings',
    );
    const upsertPromsSpy = jest.spyOn(examRepository, 'upsertExamProms');

    const { element, queryClient } = renderAngioedemaScreen({
      medicalRecordId: 'mr-001',
      patientId: 'pat-1',
      examId: '1001',
    });
    createdQueryClients.push(queryClient);
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = trackTree(ReactTestRenderer.create(element));
    });
    await flushPromises();
    await flushPromises();

    // Invalid AECT > 16
    await act(async () => {
      findInputByTestId(tree, 'angioedema-aect-input').props.onChangeText('20');
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'angioedema-save-button',
      ).props.onPress();
    });
    expect(upsertChronicSpy).not.toHaveBeenCalled();
    expect(upsertPromsSpy).not.toHaveBeenCalled();

    // Fix AECT and go offline -> saves local_draft & queues pendingOps without API call
    await act(async () => {
      onlineManager.setOnline(false);
    });
    await act(async () => {
      findInputByTestId(tree, 'angioedema-aect-input').props.onChangeText('12');
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'angioedema-save-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(upsertChronicSpy).not.toHaveBeenCalled();
    expect(upsertPromsSpy).not.toHaveBeenCalled();
    expect(clinicalDraftStore.getDraft('mr-001')?.syncState).toBe(
      'local_draft',
    );
    expect(promsLocalAdapter.getScores('mr-001', '1001')?.aect).toBe(12);
    const pendingOps = clinicalDraftStore.getPendingOps('mr-001');
    expect(
      pendingOps.some(
        op =>
          op.opKey === 'angioedema:findings' &&
          op.type === 'upsert_chronic_findings',
      ),
    ).toBe(true);
    expect(
      pendingOps.some(
        op =>
          op.opKey === 'proms:aect' &&
          op.type === 'upsert_proms' &&
          op.payload.aect_score === 12,
      ),
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();

    // 1009 guard
    await act(async () => {
      onlineManager.setOnline(true);
    });
    const otherDocRender = renderAngioedemaScreen({
      medicalRecordId: 'mr-other-doc-001',
      patientId: 'pat-002',
    });
    await act(async () => {
      tree = ReactTestRenderer.create(otherDocRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'angioedema-guard-1009' })),
    ).toContain('1009');
    expect(
      findPressableByTestId(tree, 'angioedema-save-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    otherDocRender.queryClient.clear();

    // 1010 guard
    const completedRender = renderAngioedemaScreen({
      medicalRecordId: 'mr-completed-001',
      patientId: 'pat-001',
    });
    await act(async () => {
      tree = ReactTestRenderer.create(completedRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'angioedema-guard-1010' })),
    ).toContain('1010');
    expect(
      findPressableByTestId(tree, 'angioedema-save-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    completedRender.queryClient.clear();

    // Pending guard
    jest
      .spyOn(doctorCaseDetailRepository, 'getDoctorCaseDetail')
      .mockResolvedValueOnce({
        id: 'mr-pending-angio',
        patient_id: 'pat-001',
        patient_name: 'BN Chờ Tiếp Nhận',
        template_id: 'tmpl-man',
        template_name: 'Mề đay mạn tính',
        status: 'pending',
        created_at: '2026-09-29T08:00:00Z',
        answers: [],
      });
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValueOnce([]);
    const pendingRender = renderAngioedemaScreen({
      medicalRecordId: 'mr-pending-angio',
      patientId: 'pat-001',
    });
    await act(async () => {
      tree = ReactTestRenderer.create(pendingRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(
        tree.root.findByProps({ testID: 'angioedema-guard-pending' }),
      ),
    ).toContain('chờ tiếp nhận');
    expect(
      findPressableByTestId(tree, 'angioedema-save-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    pendingRender.queryClient.clear();
  });
});
