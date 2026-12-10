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
import * as clinicalCatalogRepository from '../../../src/features/doctor-clinical/api/clinicalCatalogRepository';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorWhealScreen } from '../../../src/features/doctor-clinical/screens/DoctorWhealScreen';
import { resetMockLesionState } from '../../../src/features/lesion/api/lesionMock';
import * as lesionRepository from '../../../src/features/lesion/api/lesionRepository';
import { resetMockUas7State } from '../../../src/features/uas7/api/uas7Mock';
import * as uas7Repository from '../../../src/features/uas7/api/uas7Repository';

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

function renderWhealScreen(params?: {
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
    'DoctorWheal'
  >['navigation'];

  const route = {
    key: `DoctorWheal-${medicalRecordId}`,
    name: 'DoctorWheal',
    params: { medicalRecordId, patientId, examId, assignedDoctorId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorWheal'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorWhealScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorWhealScreen', () => {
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

  it('renders PatientStrip, ClinicalStepNavBar, prefills patient answer with SourceBadge, and shows 4 MetricTiles (UAS7, ISS7, HSS7, Ảnh)', async () => {
    seedDoctorCaseDetailMockRecord({
      id: 'mr-active-001',
      patient_id: 'pat-001',
      patient_name: 'Nguyễn Thị Mai',
      template_id: 'tmpl-urticaria-v1',
      template_name: 'Phiếu khám Mề đay mạn tính',
      assigned_doctor_id: 'doc-001',
      assigned_doctor_name: 'BS. Trần Minh Khoa',
      status: 'in_progress',
      instructions: null,
      created_at: '2026-09-29T08:00:00Z',
      answers: [
        {
          id: 'ans-w1',
          question_id: 'q-has-rash',
          answer_value: 'yes',
          answer_text: 'Có',
        },
        {
          id: 'ans-w2',
          question_id: 'q-wheal-description',
          answer_value: 'San phu rai rac than minh',
          answer_text:
            'Sẩn phù rải rác thân mình và tay, ngứa nhiều, tồn tại dưới 24 giờ.',
        },
      ],
    });

    const uas7Spy = jest.spyOn(uas7Repository, 'getUas7History');
    const lesionSpy = jest.spyOn(lesionRepository, 'listLesionEpisodes');

    const { element, queryClient } = renderWhealScreen({
      medicalRecordId: 'mr-active-001',
      patientId: 'pat-001',
    });
    createdQueryClients.push(queryClient);
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = trackTree(ReactTestRenderer.create(element));
    });
    await flushPromises();
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'wheal-patient-strip' }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ testID: 'wheal-step-nav' }).length,
    ).toBeGreaterThan(0);

    const sourceBadge = tree.root.findByProps({
      testID: 'wheal-no-med-source-badge',
    });
    expect(collectText(sourceBadge)).toContain('BN nhập');

    const noMedInput = findInputByTestId(tree, 'wheal-no-med-input');
    expect(noMedInput.props.value).toContain('Sẩn phù rải rác thân mình');

    expect(uas7Spy).toHaveBeenCalled();
    expect(lesionSpy).toHaveBeenCalled();

    // Seed mock UAS7 has 6 days: hss7 = 2+2+1+1+2+1 = 9, iss7 = 2+1+2+1+2+2 = 10, total = 19
    expect(
      collectText(tree.root.findByProps({ testID: 'wheal-metric-uas7' })),
    ).toContain('19');
    expect(
      collectText(tree.root.findByProps({ testID: 'wheal-metric-iss7' })),
    ).toContain('10');
    expect(
      collectText(tree.root.findByProps({ testID: 'wheal-metric-hss7' })),
    ).toContain('9');
    expect(
      collectText(tree.root.findByProps({ testID: 'wheal-metric-photos' })),
    ).toContain('2');

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('saves MAN chronic findings, lesion-details, and draft key "wheal", then navigates to DoctorAngioedema', async () => {
    const upsertChronicSpy = jest.spyOn(
      examRepository,
      'upsertChronicExamFindings',
    );
    const addLesionBulkSpy = jest.spyOn(
      examRepository,
      'addLesionDetailsBulk',
    );

    const { element, navigate, queryClient } = renderWhealScreen({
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

    // Pattern -> Cả hai (equivalent)
    await act(async () => {
      findPressableByTestId(tree, 'wheal-pattern-equivalent').props.onPress();
    });

    // Multi-select triggers: Cọ xát & Lạnh
    await act(async () => {
      findPressableByTestId(tree, 'wheal-trigger-chip-co-xat').props.onPress();
      findPressableByTestId(tree, 'wheal-trigger-chip-lanh').props.onPress();
    });

    // Currently has wheals -> Có
    await act(async () => {
      findPressableByTestId(tree, 'wheal-current-yes').props.onPress();
    });

    // Descriptions
    await act(async () => {
      findInputByTestId(tree, 'wheal-no-med-input').props.onChangeText(
        'Sẩn phù đỏ hồng toàn thân',
      );
      findInputByTestId(tree, 'wheal-with-med-input').props.onChangeText(
        'Giảm sẩn sau dùng cetirizine',
      );
    });

    // Select wheal characteristic from catalog
    await act(async () => {
      findPressableByTestId(
        tree,
        'wheal-characteristic-chip-1',
      ).props.onPress();
    });

    // Multi-select exacerbating factors: NSAIDs & Nóng
    await act(async () => {
      findPressableByTestId(
        tree,
        'wheal-exacerbating-chip-nsaids',
      ).props.onPress();
      findPressableByTestId(
        tree,
        'wheal-exacerbating-chip-nong',
      ).props.onPress();
    });

    // Save
    await act(async () => {
      await findPressableByTestId(tree, 'wheal-save-button').props.onPress();
    });
    await flushPromises();

    expect(upsertChronicSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exam_id: '1001',
        currently_has_wheals: true,
        equivalent_urticaria_pattern: true,
        spontaneous_urticaria_predominant: false,
        inducible_urticaria_predominant: false,
        wheal_occurrence_context: 'Cọ xát, Lạnh',
        wheal_exacerbating_factors: 'NSAIDs, Nóng',
      }),
    );

    expect(addLesionBulkSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exam_id: '1001',
        items: expect.arrayContaining([
          expect.objectContaining({
            wheal_characteristic_id: '1',
            medication_status: 'Khong dung thuoc',
          }),
        ]),
      }),
    );

    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.sections?.wheal).toEqual(
      expect.objectContaining({
        triggers: ['Cọ xát', 'Lạnh'],
        wheal_exacerbating_factors: 'NSAIDs, Nóng',
      }),
    );

    // Navigate to DoctorAngioedema with DoctorClinicalRouteParams intact
    await act(async () => {
      findPressableByTestId(tree, 'wheal-next-button').props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorAngioedema',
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

  it('branches CAP records to upsertAcuteExamFindings and navigates to DoctorHistory', async () => {
    const upsertAcuteSpy = jest.spyOn(
      examRepository,
      'upsertAcuteExamFindings',
    );
    const upsertChronicSpy = jest.spyOn(
      examRepository,
      'upsertChronicExamFindings',
    );

    const { element, navigate, queryClient } = renderWhealScreen({
      medicalRecordId: 'mr-002',
      patientId: 'pat-2',
      examId: '1002',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findPressableByTestId(tree, 'wheal-current-yes').props.onPress();
      findInputByTestId(tree, 'wheal-no-med-input').props.onChangeText(
        'Mảng sẩn phù cấp tính lan nhanh',
      );
    });

    await act(async () => {
      await findPressableByTestId(tree, 'wheal-save-button').props.onPress();
    });
    await flushPromises();

    expect(upsertChronicSpy).not.toHaveBeenCalled();
    expect(upsertAcuteSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exam_id: '1002',
        has_wheals: true,
        skin_symptoms: expect.stringContaining('Mảng sẩn phù cấp tính lan nhanh'),
      }),
    );

    await act(async () => {
      findPressableByTestId(tree, 'wheal-next-button').props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorHistory',
      expect.objectContaining({
        medicalRecordId: 'mr-002',
        examId: '1002',
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('keeps local_draft offline without calling write APIs and handles catalog error safely', async () => {
    jest
      .spyOn(clinicalCatalogRepository, 'getWhealCharacteristics')
      .mockRejectedValue(new Error('Catalog unavailable'));
    const upsertChronicSpy = jest.spyOn(
      examRepository,
      'upsertChronicExamFindings',
    );

    await act(async () => {
      onlineManager.setOnline(false);
    });

    const { element, queryClient } = renderWhealScreen({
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
      tree.root.findAllByProps({ testID: 'wheal-catalog-fallback' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findPressableByTestId(tree, 'wheal-trigger-chip-nong').props.onPress();
    });
    await act(async () => {
      await findPressableByTestId(tree, 'wheal-save-button').props.onPress();
    });
    await flushPromises();

    expect(upsertChronicSpy).not.toHaveBeenCalled();
    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.syncState).toBe('local_draft');
    expect(draft?.sections?.wheal).toEqual(
      expect.objectContaining({
        triggers: ['Nóng'],
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('locks editing when assigned to another doctor (1009) or completed (1010)', async () => {
    const otherDocRender = renderWhealScreen({
      medicalRecordId: 'mr-other-doc-001',
      patientId: 'pat-002',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(otherDocRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'wheal-guard-1009' })),
    ).toContain('1009');
    expect(findPressableByTestId(tree, 'wheal-save-button').props.disabled).toBe(
      true,
    );

    await act(async () => {
      tree.unmount();
    });
    otherDocRender.queryClient.clear();

    const completedRender = renderWhealScreen({
      medicalRecordId: 'mr-completed-001',
      patientId: 'pat-001',
    });
    await act(async () => {
      tree = ReactTestRenderer.create(completedRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'wheal-guard-1010' })),
    ).toContain('1010');
    expect(findPressableByTestId(tree, 'wheal-save-button').props.disabled).toBe(
      true,
    );

    await act(async () => {
      tree.unmount();
    });
    completedRender.queryClient.clear();
  });
});
