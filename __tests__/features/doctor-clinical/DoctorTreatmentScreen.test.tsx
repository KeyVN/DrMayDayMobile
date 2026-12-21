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
  resetClinicalMockStore,
  setMockRecordAssignedDoctor,
} from '../../../src/features/clinical/api/clinicalMock';
import * as clinicalRepository from '../../../src/features/clinical/api/clinicalRepository';
import {
  resetDoctorCaseDetailMockStore,
  seedDoctorCaseDetailMockRecord,
} from '../../../src/features/doctor/api/doctorCaseDetailMock';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import * as clinicalCatalogRepository from '../../../src/features/doctor-clinical/api/clinicalCatalogRepository';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import { DoctorTreatmentScreen } from '../../../src/features/doctor-clinical/screens/DoctorTreatmentScreen';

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

function renderTreatmentScreen(
  medicalRecordId = 'mr-001',
  patientId = 'pat-1',
  examId = '1001',
  assignedDoctorId?: string,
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
    'DoctorTreatment'
  >['navigation'];

  const route = {
    key: `DoctorTreatment-${medicalRecordId}`,
    name: 'DoctorTreatment',
    params: { medicalRecordId, patientId, examId, assignedDoctorId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorTreatment'
  >['route'];

  return {
    navigate,
    rootNavigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorTreatmentScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorTreatmentScreen, DoctorDrugOrderSheet & DoctorStopMedicationSheet', () => {
  jest.setTimeout(15000);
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
    setMockRecordAssignedDoctor('mr-001', 'doc-001');
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('renders prescriptions, treatment group chips, opens DoctorDrugOrderSheet with autocomplete, creates prescription, and navigates to Prescription & DoctorPhotos', async () => {
    const createRxSpy = jest.spyOn(clinicalRepository, 'createPrescription');
    const { element, navigate, rootNavigate, queryClient } =
      renderTreatmentScreen('mr-001', 'pat-1', '1001', 'doc-001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();
      await flushPromises();

      const initialText = collectText(tree.root);
      expect(initialText).toContain('Kháng Histamine H1 thế hệ 2');
      expect(initialText).toContain('Cetirizine 10mg');
      expect(initialText).toContain('Sinh học/đích');
      expect(initialText).toContain('Ức chế miễn dịch');
      expect(initialText).toContain('Corticosteroid');

      // Select Sinh hoc/dich chip and open drug order sheet
      await act(async () => {
        findPressableByTestId(
          tree,
          'treatment-group-chip-Sinh hoc/dich',
        ).props.onPress();
      });
      await act(async () => {
        findPressableByTestId(
          tree,
          'treatment-add-drug-button',
        ).props.onPress();
      });
      await flushPromises();

      // Search Omalizumab and pick autocomplete suggestion
      await act(async () => {
        findInputByTestId(tree, 'drug-order-name-input').props.onChangeText(
          'Omal',
        );
      });
      await act(async () => {
        findPressableByTestId(
          tree,
          'drug-order-suggestion-MED-OMAL150',
        ).props.onPress();
      });
      await act(async () => {
        findInputByTestId(tree, 'drug-order-dosage-input').props.onChangeText(
          '300 mg',
        );
        findInputByTestId(
          tree,
          'drug-order-frequency-input',
        ).props.onChangeText('Mỗi 4 tuần');
        findInputByTestId(tree, 'drug-order-duration-input').props.onChangeText(
          '12 tuần',
        );
      });

      await act(async () => {
        findPressableByTestId(tree, 'drug-order-submit-button').props.onPress();
      });
      await flushPromises();

      expect(createRxSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          medical_record_id: 'mr-001',
          items: [
            expect.objectContaining({
              medicine_name: 'Omalizumab 150mg',
              dosage: '300 mg',
              frequency: 'Mỗi 4 tuần',
              duration: '12 tuần',
            }),
          ],
        }),
        expect.objectContaining({
          assignedDoctorId: 'doc-001',
          examId: '1001',
        }),
      );

      expect(collectText(tree.root)).toContain('Omalizumab 150mg');
      const draft = clinicalDraftStore.getDraft('mr-001');
      expect(draft?.sections.treatment).toBeTruthy();

      // Secondary button opens ClinicalFlow -> Prescription
      await act(async () => {
        findPressableByTestId(
          tree,
          'treatment-open-legacy-prescription-button',
        ).props.onPress();
      });
      expect(rootNavigate).toHaveBeenCalledWith('ClinicalFlow', {
        screen: 'Prescription',
        params: expect.objectContaining({
          medicalRecordId: 'mr-001',
          assignedDoctorId: 'doc-001',
        }),
      });

      // Primary CTA navigates to DoctorPhotos
      await act(async () => {
        findPressableByTestId(
          tree,
          'treatment-next-photos-button',
        ).props.onPress();
      });
      expect(navigate).toHaveBeenCalledWith(
        'DoctorPhotos',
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

  it('saves stop-medication instructions via upsertStopMedicationInstructions and shows is_local_draft AlertBox fallback', async () => {
    const upsertStopSpy = jest.spyOn(
      clinicalCatalogRepository,
      'upsertStopMedicationInstructions',
    );
    const { element, queryClient } = renderTreatmentScreen(
      'mr-001',
      'pat-1',
      '1001',
      'doc-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();
      await flushPromises();

      // Toggle stop medication -> Yes
      await act(async () => {
        findPressableByTestId(tree, 'treatment-stop-med-yes').props.onPress();
      });
      await act(async () => {
        findPressableByTestId(
          tree,
          'treatment-add-stop-med-button',
        ).props.onPress();
      });

      await act(async () => {
        findInputByTestId(tree, 'stop-med-name-input').props.onChangeText(
          'Cetirizine',
        );
        findInputByTestId(tree, 'stop-med-date-input').props.onChangeText(
          '2026-10-10',
        );
        findInputByTestId(tree, 'stop-med-days-input').props.onChangeText('3');
        findPressableByTestId(
          tree,
          'stop-med-purpose-Test kich thich',
        ).props.onPress();
      });

      await act(async () => {
        findPressableByTestId(tree, 'stop-med-submit-button').props.onPress();
      });
      await flushPromises();

      expect(upsertStopSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          don_thuoc_id: 'rx-v3-1',
          instructions: expect.arrayContaining([
            expect.objectContaining({
              thuoc_can_ngung: 'Cetirizine',
              ngung_tu_ngay: '2026-10-10',
              thoi_gian_ngung_ngay: 3,
              muc_dich: 'Test kich thich',
            }),
          ]),
        }),
        { medicalRecordId: 'mr-001' },
      );

      expect(collectText(tree.root)).toContain('Cetirizine');

      // Now simulate offline/transient fallback returning is_local_draft: true
      upsertStopSpy.mockResolvedValueOnce({
        don_thuoc_id: 'rx-v3-1',
        ngung_thuoc_lan_sau: true,
        instructions: [
          {
            thuoc_can_ngung: 'Cetirizine',
            ngung_tu_ngay: '2026-10-10',
            thoi_gian_ngung_ngay: 3,
            muc_dich: 'Test kich thich',
          },
          {
            thuoc_can_ngung: 'Prednisolone',
            ngung_tu_ngay: '2026-10-06',
            thoi_gian_ngung_ngay: 7,
            muc_dich: 'Khac',
            muc_dich_khac_ghi_ro: 'Trước test da',
          },
        ],
        is_local_draft: true,
        draft_saved_at: '2026-10-01T10:00:00.000Z',
      });

      await act(async () => {
        findPressableByTestId(
          tree,
          'treatment-add-stop-med-button',
        ).props.onPress();
      });
      await act(async () => {
        findInputByTestId(tree, 'stop-med-name-input').props.onChangeText(
          'Prednisolone',
        );
        findInputByTestId(tree, 'stop-med-date-input').props.onChangeText(
          '2026-10-06',
        );
        findInputByTestId(tree, 'stop-med-days-input').props.onChangeText('7');
        findPressableByTestId(tree, 'stop-med-purpose-Khac').props.onPress();
      });
      await act(async () => {
        findInputByTestId(
          tree,
          'stop-med-other-purpose-input',
        ).props.onChangeText('Trước test da');
      });
      await act(async () => {
        findPressableByTestId(tree, 'stop-med-submit-button').props.onPress();
      });
      await flushPromises();

      expect(
        tree.root.findAllByProps({ testID: 'treatment-stop-local-draft-alert' })
          .length,
      ).toBeGreaterThan(0);
      expect(collectText(tree.root)).toContain('nháp cục bộ');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      queryClient.clear();
    }
  });

  it('saves stop-medication instructions to clinicalDraftStore without calling API with empty don_thuoc_id when no prescription exists', async () => {
    seedDoctorCaseDetailMockRecord({
      id: 'mr-no-rx',
      patient_id: 'pat-9',
      patient_name: 'Phạm Thu Hà',
      template_id: 'tmpl-urticaria-v1',
      template_name: 'Phiếu khám Mề đay mãn tính',
      assigned_doctor_id: 'doc-001',
      assigned_doctor_name: 'BS. Trần Minh Khoa',
      status: 'in_progress',
      instructions: null,
      created_at: '2026-11-24T08:30:00Z',
      updated_at: '2026-11-24T08:30:00Z',
      completed_at: null,
      answers: [],
    });

    const upsertStopSpy = jest.spyOn(
      clinicalCatalogRepository,
      'upsertStopMedicationInstructions',
    );
    const { element, queryClient } = renderTreatmentScreen(
      'mr-no-rx',
      'pat-9',
      undefined,
      'doc-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await flushPromises();
      await flushPromises();

      await act(async () => {
        findPressableByTestId(tree, 'treatment-stop-med-yes').props.onPress();
      });
      expect(
        tree.root.findAllByProps({
          testID: 'treatment-missing-prescription-alert',
        }).length,
      ).toBeGreaterThan(0);

      await act(async () => {
        findPressableByTestId(
          tree,
          'treatment-add-stop-med-button',
        ).props.onPress();
      });
      await act(async () => {
        findInputByTestId(tree, 'stop-med-name-input').props.onChangeText(
          'Loratadine',
        );
        findInputByTestId(tree, 'stop-med-days-input').props.onChangeText('5');
      });
      await act(async () => {
        findPressableByTestId(tree, 'stop-med-submit-button').props.onPress();
      });
      await flushPromises();

      expect(upsertStopSpy).not.toHaveBeenCalled();
      const draft = clinicalDraftStore.getDraft('mr-no-rx');
      expect(draft?.syncState).toBe('local_draft');
      expect(draft?.sections.stop_instructions).toEqual(
        expect.objectContaining({
          don_thuoc_id: null,
          instructions: [
            expect.objectContaining({
              thuoc_can_ngung: 'Loratadine',
              thoi_gian_ngung_ngay: 5,
            }),
          ],
        }),
      );
      expect(collectText(tree.root)).toContain('Loratadine');
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      queryClient.clear();
    }
  });

  it('blocks drug creation when offline or when record is locked (1010) / other doctor (1009)', async () => {
    onlineManager.setOnline(false);
    const createRxSpy = jest.spyOn(clinicalRepository, 'createPrescription');

    const offlineRender = renderTreatmentScreen(
      'mr-001',
      'pat-1',
      '1001',
      'doc-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree = ReactTestRenderer.create(offlineRender.element);
      });
      await flushPromises();

      expect(
        findPressableByTestId(tree, 'treatment-add-drug-button').props.disabled,
      ).toBe(true);
      expect(createRxSpy).not.toHaveBeenCalled();
    } finally {
      await act(async () => {
        tree?.unmount();
      });
      offlineRender.queryClient.clear();
    }

    onlineManager.setOnline(true);
    const lockedRender = renderTreatmentScreen(
      'mr-completed-001',
      'pat-001',
      undefined,
      'doc-001',
    );
    let tree2!: ReactTestRenderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree2 = ReactTestRenderer.create(lockedRender.element);
      });
      await flushPromises();

      expect(collectText(tree2.root)).toContain('Hồ sơ đã khóa (1010)');
      expect(
        findPressableByTestId(tree2, 'treatment-add-drug-button').props
          .disabled,
      ).toBe(true);
    } finally {
      await act(async () => {
        tree2?.unmount();
      });
      lockedRender.queryClient.clear();
    }

    const otherRender = renderTreatmentScreen(
      'mr-other-doc-001',
      'pat-002',
      undefined,
      'doc-999',
    );
    let tree3!: ReactTestRenderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree3 = ReactTestRenderer.create(otherRender.element);
      });
      await flushPromises();

      expect(collectText(tree3.root)).toContain(
        'Không có quyền chỉnh sửa (1009)',
      );
      expect(
        findPressableByTestId(tree3, 'treatment-add-drug-button').props
          .disabled,
      ).toBe(true);
    } finally {
      await act(async () => {
        tree3?.unmount();
      });
      otherRender.queryClient.clear();
    }
  });
});
