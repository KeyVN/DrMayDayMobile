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
import {
  resetDoctorCaseDetailMockStore,
  seedDoctorCaseDetailMockRecord,
} from '../../../src/features/doctor/api/doctorCaseDetailMock';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { promsLocalAdapter } from '../../../src/features/doctor-clinical/adapters/promsLocalAdapter';
import {
  resetDoctorClinicalMockStore,
  upsertExamPromsMock,
  upsertLabResultsMock,
  upsertStimulationTestSessionMock,
  createStimulationTestResultsMock,
} from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorDiagnosisScreen } from '../../../src/features/doctor-clinical/screens/DoctorDiagnosisScreen';
import {
  resetMockUas7State,
  setMockUas7History,
} from '../../../src/features/uas7/api/uas7Mock';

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

function renderDiagnosisScreen(
  medicalRecordId = 'mr-001',
  patientId = 'pat-1',
  examId = '1001',
  assignedDoctorId?: string,
) {
  const queryClient = createTestQueryClient();
  const navigate = jest.fn();
  const navigation = {
    navigate,
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
  } as unknown as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorDiagnosis'
  >['navigation'];

  const route = {
    key: `DoctorDiagnosis-${medicalRecordId}`,
    name: 'DoctorDiagnosis',
    params: { medicalRecordId, patientId, examId, assignedDoctorId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorDiagnosis'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorDiagnosisScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorDiagnosisScreen', () => {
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
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('renders decision-support summary card with UAS7/UCT, ASST, Anti-TPO, CIndU and disclaimer AlertBox', async () => {
    setMockUas7History([
      {
        id: 'uas-1',
        medical_record_id: 'mr-001',
        score_date: '2026-09-23',
        hss7: '2',
        iss7: '2',
        daily_total: '4',
      },
      {
        id: 'uas-2',
        medical_record_id: 'mr-001',
        score_date: '2026-09-24',
        hss7: '3',
        iss7: '2',
        daily_total: '5',
      },
      {
        id: 'uas-3',
        medical_record_id: 'mr-001',
        score_date: '2026-09-25',
        hss7: '2',
        iss7: '3',
        daily_total: '5',
      },
      {
        id: 'uas-4',
        medical_record_id: 'mr-001',
        score_date: '2026-09-26',
        hss7: '3',
        iss7: '2',
        daily_total: '5',
      },
    ]);
    promsLocalAdapter.saveScores({
      medicalRecordId: 'mr-001',
      examId: '1001',
      uct: 7,
    });
    upsertLabResultsMock({
      record_id: 'mr-001',
      phien_kham_id: '1001',
      test_huyet_thanh_tu_than: 'Duong tinh',
      asst_duong_kinh_mm: 6,
      anti_tpo: 68,
    });
    upsertStimulationTestSessionMock('mr-001', '1001', {
      antihistamine_discontinued: true,
      antihistamine_discontinuation_days: 3,
    });
    createStimulationTestResultsMock('mr-001', '1001', {
      items: [
        { test_type_id: '1', result: 'Duong tinh' },
        { test_type_id: '2', result: 'Duong tinh' },
      ],
    });

    const { element, queryClient } = renderDiagnosisScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();
      await flushPromises();

      const fullText = collectText(tree.root);
      expect(fullText).toContain('Tóm tắt dữ liệu hỗ trợ quyết định');
      expect(fullText).toContain('UAS7 / UCT');
      expect(fullText).toContain('19 / 7');
      expect(fullText).toContain('ASST');
      expect(fullText).toContain('Dương tính');
      expect(fullText).toContain('Anti-TPO');
      expect(fullText).toContain('68 IU/mL');
      expect(fullText).toContain('Da vẽ nổi (Dermographism)');
      expect(fullText).toContain(
        'Hệ thống chỉ tóm tắt dữ liệu. Chẩn đoán cuối cùng do bác sĩ xác nhận.',
      );

      const stepDiag = tree.root.findByProps({
        testID: 'clinical-step-DoctorDiagnosis',
      });
      expect(stepDiag.props.accessibilityState.selected).toBe(true);
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      queryClient.clear();
    }
  });

  it('hydrates UCT from backend getExamProms in decision-support summary and caches locally', async () => {
    upsertExamPromsMock('1001', {
      uct_score: 11,
      aect_score: 12,
    });
    const getPromsSpy = jest.spyOn(examRepository, 'getExamProms');

    const { element, queryClient } = renderDiagnosisScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();
      await flushPromises();

      expect(getPromsSpy).toHaveBeenCalledWith('1001');
      expect(
        collectText(
          tree.root.findByProps({ testID: 'diagnosis-summary-card' }),
        ),
      ).toContain('/ 11');
      expect(promsLocalAdapter.getScores('mr-001', '1001')).toEqual(
        expect.objectContaining({
          uct: 11,
          aect: 12,
          source: 'backend',
        }),
      );
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      queryClient.clear();
    }
  });

  it('saves MAN chronic diagnosis with CSU subtype and CIndU flags, hides subtype for CIndU-only, and navigates to DoctorTreatment', async () => {
    const upsertSpy = jest.spyOn(examRepository, 'upsertChronicDiagnosis');
    const { element, navigate, queryClient } = renderDiagnosisScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();
      await flushPromises();

      // Select CIndU-only -> CSU subtype selector should hide
      await act(async () => {
        findPressableByTestId(tree, 'diagnosis-primary-CIndU').props.onPress();
      });
      expect(
        tree.root.findAllByProps({ testID: 'diagnosis-csu-subtype-section' }),
      ).toHaveLength(0);

      // Select CSU + CIndU -> CSU subtype selector appears
      await act(async () => {
        findPressableByTestId(
          tree,
          'diagnosis-primary-CSU + CIndU',
        ).props.onPress();
      });
      expect(
        tree.root.findAllByProps({ testID: 'diagnosis-csu-subtype-section' })
          .length,
      ).toBeGreaterThan(0);

      await act(async () => {
        findPressableByTestId(
          tree,
          'diagnosis-subtype-Chong lap Type I + Type IIb',
        ).props.onPress();
        findPressableByTestId(
          tree,
          'diagnosis-cindu-dermographism',
        ).props.onPress();
        findPressableByTestId(
          tree,
          'diagnosis-cindu-cold_urticaria',
        ).props.onPress();
        findPressableByTestId(
          tree,
          'diagnosis-cindu-other_inducible_urticaria',
        ).props.onPress();
      });

      await act(async () => {
        findInputByTestId(
          tree,
          'diagnosis-other-cindu-input',
        ).props.onChangeText('Áp lực muộn vùng thắt lưng');
      });

      await act(async () => {
        findPressableByTestId(tree, 'diagnosis-save-button').props.onPress();
      });
      await flushPromises();

      expect(upsertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          record_id: 'mr-001',
          primary_diagnosis: 'CSU + CIndU',
          csu_subtype: 'Chong lap Type I + Type IIb',
          dermographism: true,
          cold_urticaria: true,
          other_inducible_urticaria: true,
          other_inducible_urticaria_details: 'Áp lực muộn vùng thắt lưng',
        }),
      );

      const savedDraft = clinicalDraftStore.getDraft('mr-001');
      expect(savedDraft?.syncState).toBe('synced');
      expect(savedDraft?.sections.diagnosis).toEqual(
        expect.objectContaining({
          record_id: 'mr-001',
          primary_diagnosis: 'CSU + CIndU',
          csu_subtype: 'Chong lap Type I + Type IIb',
        }),
      );

      await act(async () => {
        findPressableByTestId(
          tree,
          'diagnosis-next-treatment-button',
        ).props.onPress();
      });
      expect(navigate).toHaveBeenCalledWith(
        'DoctorTreatment',
        expect.objectContaining({
          medicalRecordId: 'mr-001',
          examId: '1001',
        }),
      );
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      queryClient.clear();
    }
  });

  it('renders CAP acute diagnosis branch and saves via upsertAcuteDiagnosis', async () => {
    seedDoctorCaseDetailMockRecord({
      id: 'mr-002',
      patient_id: 'pat-2',
      patient_name: 'Trần Quốc Long',
      template_id: 'tmpl-urticaria-v1',
      template_name: 'Bệnh án Mày đay cấp tính',
      assigned_doctor_id: 'doc-001',
      assigned_doctor_name: 'BS. Trần Minh Khoa',
      status: 'in_progress',
      instructions: null,
      created_at: '2026-11-24T08:30:00Z',
      updated_at: '2026-11-24T08:30:00Z',
      completed_at: null,
      answers: [],
    });

    const acuteSpy = jest
      .spyOn(examRepository, 'upsertAcuteDiagnosis')
      .mockResolvedValue({
        record_id: 'mr-002',
        record_type: 'CAP',
        diagnosed_anaphylaxis: true,
        hospitalized: true,
        suspected_trigger_this_episode: true,
        suspected_trigger_group: 'Thuốc',
        suspected_trigger_name: 'Amoxicillin',
        previous_reaction: false,
      });

    const { element, queryClient } = renderDiagnosisScreen(
      'mr-002',
      'pat-2',
      '1002',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();
      await flushPromises();

      await act(async () => {
        findPressableByTestId(
          tree,
          'diagnosis-cap-flag-diagnosed_anaphylaxis',
        ).props.onPress();
        findPressableByTestId(
          tree,
          'diagnosis-cap-hospitalized-yes',
        ).props.onPress();
        findPressableByTestId(
          tree,
          'diagnosis-cap-trigger-yes',
        ).props.onPress();
        findPressableByTestId(
          tree,
          'diagnosis-cap-trigger-group-Thuốc',
        ).props.onPress();
        findInputByTestId(
          tree,
          'diagnosis-cap-trigger-name-input',
        ).props.onChangeText('Amoxicillin');
      });

      await act(async () => {
        findPressableByTestId(tree, 'diagnosis-save-button').props.onPress();
      });
      await flushPromises();

      expect(acuteSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          record_id: 'mr-002',
          diagnosed_anaphylaxis: true,
          hospitalized: true,
          suspected_trigger_this_episode: true,
          suspected_trigger_group: 'Thuốc',
          suspected_trigger_name: 'Amoxicillin',
        }),
      );

      const savedDraft = clinicalDraftStore.getDraft('mr-002');
      expect(savedDraft?.sections.diagnosis).toEqual(
        expect.objectContaining({
          record_id: 'mr-002',
          diagnosed_anaphylaxis: true,
          suspected_trigger_name: 'Amoxicillin',
        }),
      );
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      queryClient.clear();
    }
  });

  it('keeps local_draft and skips API write when offline', async () => {
    onlineManager.setOnline(false);
    const upsertSpy = jest.spyOn(examRepository, 'upsertChronicDiagnosis');

    const { element, queryClient } = renderDiagnosisScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();

      await act(async () => {
        findPressableByTestId(tree, 'diagnosis-primary-CSU').props.onPress();
      });
      await act(async () => {
        findPressableByTestId(
          tree,
          'diagnosis-subtype-CSU Type I',
        ).props.onPress();
      });
      await act(async () => {
        findPressableByTestId(tree, 'diagnosis-save-button').props.onPress();
      });
      await flushPromises();

      expect(upsertSpy).not.toHaveBeenCalled();
      const draft = clinicalDraftStore.getDraft('mr-001');
      expect(draft?.syncState).toBe('local_draft');
      expect(draft?.sections.diagnosis).toEqual(
        expect.objectContaining({
          primary_diagnosis: 'CSU',
          csu_subtype: 'CSU Type I',
        }),
      );
      expect(
        clinicalDraftStore
          .getPendingOps('mr-001')
          .some(
            op =>
              op.opKey === 'diagnosis:main' &&
              op.type === 'upsert_chronic_diagnosis' &&
              op.payload.primary_diagnosis === 'CSU',
          ),
      ).toBe(true);
      expect(collectText(tree.root)).toContain('ngoại tuyến');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      queryClient.clear();
    }
  });

  it('locks editing when record is completed (1010) or belongs to another doctor (1009)', async () => {
    const { element } = renderDiagnosisScreen(
      'mr-completed-001',
      'pat-001',
      undefined,
      'doc-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    expect(collectText(tree.root)).toContain('Hồ sơ đã khóa (1010)');
    expect(
      findPressableByTestId(tree, 'diagnosis-save-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });

    const otherDoc = renderDiagnosisScreen(
      'mr-other-doc-001',
      'pat-002',
      undefined,
      'doc-999',
    );
    let tree2!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree2 = ReactTestRenderer.create(otherDoc.element);
    });
    await flushPromises();

    expect(collectText(tree2.root)).toContain(
      'Không có quyền chỉnh sửa (1009)',
    );
    expect(
      findPressableByTestId(tree2, 'diagnosis-save-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree2.unmount();
    });
  });
});
