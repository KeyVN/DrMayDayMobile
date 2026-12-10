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
import { resetClinicalMockStore } from '../../../src/features/clinical/api/clinicalMock';
import { resetDoctorCaseDetailMockStore } from '../../../src/features/doctor/api/doctorCaseDetailMock';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import * as clinicalCatalogRepository from '../../../src/features/doctor-clinical/api/clinicalCatalogRepository';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import { DoctorLabsScreen } from '../../../src/features/doctor-clinical/screens/DoctorLabsScreen';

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

function renderLabsScreen(
  medicalRecordId = 'mr-001',
  patientId = 'pat-1',
  examId?: string,
) {
  const queryClient = createTestQueryClient();
  const navigate = jest.fn();
  const rootNavigate = jest.fn();
  const navigation = {
    navigate,
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    getParent: () => ({
      getParent: () => ({
        navigate: rootNavigate,
      }),
    }),
  } as unknown as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorLabs'
  >['navigation'];

  const route = {
    key: `DoctorLabs-${medicalRecordId}`,
    name: 'DoctorLabs',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorLabs'
  >['route'];

  return {
    navigate,
    rootNavigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorLabsScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorLabsScreen & DoctorLabEntrySheet', () => {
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
    resetClinicalMockStore();
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('renders separated HIS vs Doctor-entered sections for MAN, highlights elevated Anti-TPO, and navigates to CIndU and ClinicalFlow', async () => {
    await clinicalCatalogRepository.upsertLabResults({
      record_id: 'mr-001',
      phien_kham_id: '1001',
      wbc: 7.2,
      eo: 0.31,
      crp: 2.1,
      tsh: 1.92,
      anti_tpo: 68,
      ige_toan_phan: 180,
      ft3: 4.5,
      ft4: 16.2,
      mau_lang_1h: 12,
      mau_lang_2h: 24,
      sieu_am_tuyen_giap: 'Bình thường',
      test_huyet_thanh_tu_than: 'Duong tinh',
      asst_duong_kinh_mm: 6,
      bat_ket_qua: 'Chua lam',
      ige_khang_tpo_ket_qua: 'Am tinh',
      ige_khang_il24_ket_qua: 'Chua lam',
      ana_hep2: 'Am tinh',
    });

    const { element, navigate, rootNavigate, queryClient } = renderLabsScreen(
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

    const hisCard = tree.root.findByProps({ testID: 'labs-his-card' });
    const hisText = collectText(hisCard);
    expect(hisText).toContain('7.2 G/L');
    expect(hisText).toContain('0.31 G/L');
    expect(hisText).toContain('2.1 mg/L');
    expect(hisText).toContain('1.92');
    expect(hisText).toContain('68 IU/mL ↑');
    expect(hisText).toContain('180 IU/mL');
    expect(hisText).toContain('Bình thường');

    const doctorCard = tree.root.findByProps({ testID: 'labs-doctor-card' });
    const doctorText = collectText(doctorCard);
    expect(doctorText).toContain('Dương tính');
    expect(doctorText).toContain('6 mm');
    expect(doctorText).toContain('Chưa thực hiện');
    expect(doctorText).toContain('Âm tính');

    const distinctionBox = tree.root.findByProps({
      testID: 'labs-anti-tpo-distinction-alert',
    });
    expect(collectText(distinctionBox)).toContain('Anti-TPO');
    expect(collectText(distinctionBox)).toContain('IgE kháng TPO');

    const requestsCard = tree.root.findByProps({
      testID: 'labs-legacy-requests-card',
    });
    expect(collectText(requestsCard)).toContain('Định lượng IgE toàn phần');

    await act(async () => {
      findPressableByTestId(
        tree,
        'labs-open-lab-request-button',
      ).props.onPress();
    });
    expect(rootNavigate).toHaveBeenCalledWith(
      'ClinicalFlow',
      expect.objectContaining({
        screen: 'LabRequest',
        params: expect.objectContaining({ medicalRecordId: 'mr-001' }),
      }),
    );

    const nextButton = findPressableByTestId(tree, 'labs-next-step-button');
    expect(collectText(nextButton)).toContain('Tiếp: Test CIndU');
    await act(async () => {
      nextButton.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorCinduTest',
      expect.objectContaining({ medicalRecordId: 'mr-001', examId: '1001' }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('displays CAP-specific hematology & tryptase metrics and skips CIndU when advancing to Diagnosis', async () => {
    await clinicalCatalogRepository.upsertLabResults({
      record_id: 'mr-002',
      phien_kham_id: '1002',
      wbc: 11.4,
      lym: 2.0,
      neu: 8.0,
      plt: 250,
      tryptase_cap: 14.5,
      tryptase_nen: 4.2,
    });

    const { element, navigate, queryClient } = renderLabsScreen(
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

    const hisText = collectText(
      tree.root.findByProps({ testID: 'labs-his-card' }),
    );
    expect(hisText).toContain('LYM');
    expect(hisText).toContain('NEU');
    expect(hisText).toContain('PLT');
    expect(hisText).toContain('14.5');
    expect(hisText).toContain('4.2');
    expect(hisText).toContain('NLR');
    expect(hisText).toContain('PLR');

    const nextButton = findPressableByTestId(tree, 'labs-next-step-button');
    expect(collectText(nextButton)).toContain('Tiếp: Chẩn đoán');
    await act(async () => {
      nextButton.props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorDiagnosis',
      expect.objectContaining({ medicalRecordId: 'mr-002', examId: '1002' }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('validates ASST diameter rule inside DoctorLabEntrySheet, calls upsertLabResults, and saves labs draft', async () => {
    const upsertSpy = jest.spyOn(clinicalCatalogRepository, 'upsertLabResults');
    const { element, queryClient } = renderLabsScreen(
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
      findPressableByTestId(tree, 'labs-open-entry-sheet-button').props.onPress();
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'lab-entry-sheet' }).length,
    ).toBeGreaterThan(0);

    // Select ASST Dương tính
    await act(async () => {
      findPressableByTestId(tree, 'lab-entry-asst-Duong tinh').props.onPress();
    });

    // Invalid diameter -> validation error
    await act(async () => {
      findInputByTestId(tree, 'lab-entry-asst-diameter-input').props.onChangeText(
        '-3',
      );
    });
    await act(async () => {
      findPressableByTestId(tree, 'lab-entry-save-button').props.onPress();
    });
    expect(upsertSpy).not.toHaveBeenCalled();
    expect(
      collectText(tree.root.findByProps({ testID: 'lab-entry-asst-diameter-input-error' })),
    ).toContain('Đường kính');

    // Valid inputs across doctor-entered fields
    await act(async () => {
      findInputByTestId(tree, 'lab-entry-asst-diameter-input').props.onChangeText(
        '7',
      );
      findPressableByTestId(tree, 'lab-entry-bat-Duong tinh').props.onPress();
      findPressableByTestId(
        tree,
        'lab-entry-ige-tpo-Duong tinh',
      ).props.onPress();
      findPressableByTestId(tree, 'lab-entry-ige-il24-Am tinh').props.onPress();
      findPressableByTestId(tree, 'lab-entry-ana-Duong tinh').props.onPress();
      findInputByTestId(tree, 'lab-entry-other-test-input').props.onChangeText(
        'D-dimer',
      );
      findInputByTestId(tree, 'lab-entry-other-note-input').props.onChangeText(
        'Theo dõi thêm',
      );
    });

    await act(async () => {
      await findPressableByTestId(tree, 'lab-entry-save-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        record_id: 'mr-001',
        phien_kham_id: '1001',
        test_huyet_thanh_tu_than: 'Duong tinh',
        asst_duong_kinh_mm: 7,
        bat_ket_qua: 'Duong tinh',
        ige_khang_tpo_ket_qua: 'Duong tinh',
        ige_khang_il24_ket_qua: 'Am tinh',
        ana_hep2: 'Duong tinh',
        xet_nghiem_khac: 'D-dimer',
        can_lam_sang_khac_ghi_chu: 'Theo dõi thêm',
      }),
    );

    const savedDraft = clinicalDraftStore.getDraft('mr-001');
    expect(savedDraft?.sections?.labs).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('handles offline local_draft saving, missing examId alert, and 1009/1010 edit locks', async () => {
    const upsertSpy = jest.spyOn(clinicalCatalogRepository, 'upsertLabResults');
    onlineManager.setOnline(false);

    const offlineRender = renderLabsScreen('mr-001', 'pat-1', '1001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(offlineRender.element);
    });
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'offline-banner' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(tree, 'labs-open-entry-sheet-button').props.onPress();
    });
    await act(async () => {
      findPressableByTestId(tree, 'lab-entry-asst-Am tinh').props.onPress();
      findPressableByTestId(tree, 'lab-entry-save-button').props.onPress();
    });
    await flushPromises();

    expect(upsertSpy).not.toHaveBeenCalled();
    const offlineDraft = clinicalDraftStore.getDraft('mr-001');
    expect(offlineDraft?.syncState).toBe('local_draft');
    expect(offlineDraft?.sections?.labs).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    offlineRender.queryClient.clear();

    // Missing examId warning on mr-active-001
    onlineManager.setOnline(true);
    const noExamRender = renderLabsScreen('mr-active-001', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(noExamRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'labs-missing-exam-alert' })),
    ).toContain('phiên khám');

    await act(async () => {
      tree.unmount();
    });
    noExamRender.queryClient.clear();

    // 1009 other doctor lock
    const guard1009Render = renderLabsScreen('mr-other-doc-001', 'pat-002');
    await act(async () => {
      tree = ReactTestRenderer.create(guard1009Render.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'labs-guard-1009' })),
    ).toContain('1009');
    expect(
      findPressableByTestId(tree, 'labs-open-entry-sheet-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    guard1009Render.queryClient.clear();

    // 1010 completed record lock
    const guard1010Render = renderLabsScreen('mr-completed-001', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(guard1010Render.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'labs-guard-1010' })),
    ).toContain('1010');
    expect(
      findPressableByTestId(tree, 'labs-open-entry-sheet-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    guard1010Render.queryClient.clear();
  });
});
