import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError } from '../../../src/core/api/apiClient';
import type { DoctorWorkspaceStackParamList } from '../../../src/core/navigation/routeTypes';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearToken } from '../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import * as clinicalRepository from '../../../src/features/clinical/api/clinicalRepository';
import { resetDoctorCaseDetailMockStore } from '../../../src/features/doctor/api/doctorCaseDetailMock';
import * as doctorCaseDetailRepository from '../../../src/features/doctor/api/doctorCaseDetailRepository';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { doctorSignAdapter } from '../../../src/features/doctor-clinical/adapters/doctorSignAdapter';
import { promsLocalAdapter } from '../../../src/features/doctor-clinical/adapters/promsLocalAdapter';
import {
  resetDoctorClinicalMockStore,
  upsertExamPromsMock,
} from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorRecordReviewSignScreen } from '../../../src/features/doctor-clinical/screens/DoctorRecordReviewSignScreen';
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

function renderReviewSignScreen(
  medicalRecordId = 'mr-active-001',
  patientId = 'pat-001',
  examId = '1001',
  expectedPin?: string,
) {
  const queryClient = createTestQueryClient();
  const navigate = jest.fn();
  const focusListeners: Array<() => void> = [];
  const navigation = {
    navigate,
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    addListener: jest.fn((event: string, cb: () => void) => {
      if (event === 'focus') {
        focusListeners.push(cb);
      }
      return () => {
        const idx = focusListeners.indexOf(cb);
        if (idx >= 0) {
          focusListeners.splice(idx, 1);
        }
      };
    }),
  } as unknown as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorRecordReviewSign'
  >['navigation'];

  const route = {
    key: `DoctorRecordReviewSign-${medicalRecordId}`,
    name: 'DoctorRecordReviewSign',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorRecordReviewSign'
  >['route'];

  return {
    navigate,
    triggerFocus: () => {
      focusListeners.forEach(fn => fn());
    },
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorRecordReviewSignScreen
              navigation={navigation}
              route={route}
              expectedPin={expectedPin}
            />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorRecordReviewSignScreen (3-step state machine)', () => {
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

  it('completes summary -> sign -> done flow, never logs PIN/token, and supports home/reopen CTAs', async () => {
    clinicalDraftStore.saveDraftSection('mr-active-001', 'diagnosis', {
      primary_diagnosis: 'CSU + CIndU',
      csu_subtype: 'Chong lap Type I + Type IIb',
      dermographism: true,
      cold_urticaria: true,
    });
    clinicalDraftStore.saveDraftSection('mr-active-001', 'followUp', {
      follow_up_date: '2026-10-13',
      instructions: 'Uống thuốc đúng giờ',
    });
    promsLocalAdapter.saveScores({
      medicalRecordId: 'mr-active-001',
      examId: '1001',
      uct: 7,
    });
    jest.spyOn(clinicalRepository, 'getPrescriptions').mockResolvedValue([
      {
        id: 'rx-1',
        medical_record_id: 'mr-active-001',
        note: null,
        created_at: '2026-09-29T09:00:00Z',
        items: [
          {
            id: 'rx-i1',
            medicine_name: 'Cetirizine',
            dosage: '10 mg',
            frequency: '1 lần/ngày',
            duration: '14 ngày',
            instruction: null,
          },
        ],
      },
    ]);
    const signSpy = jest.spyOn(doctorSignAdapter, 'signAndCloseRecord');
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    const { element, navigate, queryClient } = renderReviewSignScreen(
      'mr-active-001',
      'pat-001',
      '1001',
      '2468',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // Step 1: summary
    expect(
      collectText(
        tree.root.findByProps({ testID: 'review-sign-status-badge' }),
      ),
    ).toContain('Chờ ký');
    expect(
      collectText(tree.root.findByProps({ testID: 'summary-diagnosis-card' })),
    ).toContain('CSU + CIndU');
    expect(
      collectText(tree.root.findByProps({ testID: 'summary-treatment-card' })),
    ).toContain('Cetirizine');
    expect(
      collectText(tree.root.findByProps({ testID: 'summary-followup-card' })),
    ).toContain('UCT 7');
    expect(
      collectText(
        tree.root.findByProps({ testID: 'summary-completion-alert' }),
      ),
    ).toContain('/9 nhóm');

    // Step 2: transition to sign
    await act(async () => {
      findPressableByTestId(tree, 'summary-continue-button').props.onPress();
    });

    expect(
      collectText(tree.root.findByProps({ testID: 'sign-assumption-alert' })),
    ).toContain('Assumption');
    expect(findInputByTestId(tree, 'sign-doctor-name-input').props.value).toBe(
      'BS. Trần Minh Khoa',
    );

    await act(async () => {
      findInputByTestId(tree, 'sign-license-input').props.onChangeText(
        'CCHN-000428',
      );
      findPressableByTestId(tree, 'sign-signature-pad').props.onPress();
      findInputByTestId(tree, 'sign-pin-0').props.onChangeText('2');
      findInputByTestId(tree, 'sign-pin-1').props.onChangeText('4');
      findInputByTestId(tree, 'sign-pin-2').props.onChangeText('6');
      findInputByTestId(tree, 'sign-pin-3').props.onChangeText('8');
    });

    await act(async () => {
      await findPressableByTestId(tree, 'sign-submit-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(signSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
        doctorName: 'BS. Trần Minh Khoa',
        practiceLicenseCode: 'CCHN-000428',
        pin: '2468',
        expectedPin: '2468',
        instructions: 'Uống thuốc đúng giờ',
      }),
    );

    // Ensure PIN and token were never logged
    const allLogged = logSpy.mock.calls.flat().join(' ');
    expect(allLogged).not.toContain('2468');
    expect(allLogged).not.toContain('doc-token-001');

    // Step 3: done
    expect(collectText(tree.root)).toContain('Bệnh án đã hoàn tất');
    expect(
      collectText(tree.root.findByProps({ testID: 'done-receipt-card' })),
    ).toContain('CCHN-000428');

    await act(async () => {
      findPressableByTestId(tree, 'done-home-button').props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('DoctorHome');

    await act(async () => {
      findPressableByTestId(tree, 'done-reopen-button').props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorPreExamSummary',
      expect.objectContaining({ medicalRecordId: 'mr-active-001' }),
    );

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('hydrates UCT from backend getExamProms on summary step and caches into promsLocalAdapter', async () => {
    upsertExamPromsMock('1001', {
      uct_score: 14,
      aect_score: 10,
    });
    const getPromsSpy = jest.spyOn(examRepository, 'getExamProms');

    const { element, queryClient } = renderReviewSignScreen(
      'mr-active-001',
      'pat-001',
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
      collectText(tree.root.findByProps({ testID: 'summary-followup-card' })),
    ).toContain('UCT 14');
    expect(promsLocalAdapter.getScores('mr-active-001', '1001')).toEqual(
      expect.objectContaining({
        uct: 14,
        aect: 10,
        source: 'backend',
      }),
    );

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('rejects wrong PIN and offline sign attempts with clear Vietnamese errors', async () => {
    const signSpy = jest.spyOn(doctorSignAdapter, 'signAndCloseRecord');

    const { element, queryClient } = renderReviewSignScreen(
      'mr-active-001',
      'pat-001',
      '1001',
      '1234',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findPressableByTestId(tree, 'summary-continue-button').props.onPress();
    });

    await act(async () => {
      findInputByTestId(tree, 'sign-license-input').props.onChangeText(
        'CCHN-000428',
      );
      findPressableByTestId(tree, 'sign-signature-pad').props.onPress();
      findInputByTestId(tree, 'sign-pin-0').props.onChangeText('9999');
    });

    await act(async () => {
      await findPressableByTestId(tree, 'sign-submit-button').props.onPress();
    });
    await flushPromises();

    expect(signSpy).toHaveBeenCalled();
    expect(
      collectText(tree.root.findByProps({ testID: 'sign-error-banner' })),
    ).toContain('không chính xác');
    expect(collectText(tree.root)).not.toContain('Bệnh án đã hoàn tất');

    // Offline blocks submit
    await act(async () => {
      onlineManager.setOnline(false);
    });

    expect(
      tree.root.findByProps({ testID: 'sign-submit-button' }).props.disabled,
    ).toBe(true);
    expect(collectText(tree.root)).toContain('ngoại tuyến');

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('displays 1009 and 1010 error messages from signAndCloseRecord', async () => {
    jest
      .spyOn(doctorSignAdapter, 'signAndCloseRecord')
      .mockRejectedValueOnce(
        new ApiError('Forbidden', { code: '1009', status: 403 }),
      )
      .mockRejectedValueOnce(
        new ApiError('Already closed', { code: '1010', status: 409 }),
      );

    const { element, queryClient } = renderReviewSignScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findPressableByTestId(tree, 'summary-continue-button').props.onPress();
    });
    await act(async () => {
      findInputByTestId(tree, 'sign-license-input').props.onChangeText(
        'CCHN-000428',
      );
      findPressableByTestId(tree, 'sign-signature-pad').props.onPress();
      findInputByTestId(tree, 'sign-pin-0').props.onChangeText('1234');
    });

    await act(async () => {
      await findPressableByTestId(tree, 'sign-submit-button').props.onPress();
    });
    await flushPromises();
    expect(
      collectText(tree.root.findByProps({ testID: 'sign-error-banner' })),
    ).toContain('1009');

    await act(async () => {
      await findPressableByTestId(tree, 'sign-submit-button').props.onPress();
    });
    await flushPromises();
    expect(
      collectText(tree.root.findByProps({ testID: 'sign-error-banner' })),
    ).toContain('1010');

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('opens directly in done read-only state when record is completed and has an audit receipt', async () => {
    const mmkv =
      require('../../../src/core/storage/mmkvStorage').getMedicalMmkv();
    mmkv.set(
      'doctor-clinical:v3:sign-receipt:mr-completed-001',
      JSON.stringify({
        medicalRecordId: 'mr-completed-001',
        doctorId: 'doc-001',
        doctorName: 'BS. Trần Minh Khoa',
        practiceLicenseCode: 'CCHN-999001',
        signatureData: 'signed:123',
        pinVerified: true,
        signedAt: '2026-10-11T16:00:00Z',
        instructions: 'Uống thuốc đúng giờ',
        recordStatus: 'completed',
        source: 'local_adapter',
      }),
    );

    const { element, queryClient } = renderReviewSignScreen(
      'mr-completed-001',
      'pat-001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(collectText(tree.root)).toContain('Bệnh án đã hoàn tất');
    expect(
      collectText(tree.root.findByProps({ testID: 'done-receipt-card' })),
    ).toContain('CCHN-999001');

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('allows Sửa lại navigation to DoctorDiagnosis and shows CAP shortened checklist', async () => {
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValue([
      {
        exam_id: '1002',
        record_id: 'mr-002',
        record_type: 'CAP',
        visit_number: 1,
      },
    ]);
    jest
      .spyOn(doctorCaseDetailRepository, 'getDoctorCaseDetail')
      .mockResolvedValue({
        id: 'mr-002',
        patient_id: 'pat-2',
        patient_name: 'Trần Quốc Long',
        template_id: 'tmpl-cap',
        template_name: 'Phiếu khám Mề đay cấp tính',
        assigned_doctor_id: 'doc-001',
        status: 'in_progress',
        created_at: '2026-09-29T08:00:00Z',
        answers: [],
      });

    const { element, navigate, queryClient } = renderReviewSignScreen(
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

    expect(
      collectText(
        tree.root.findByProps({ testID: 'summary-completion-alert' }),
      ),
    ).toContain('/8 nhóm');

    await act(async () => {
      findPressableByTestId(tree, 'summary-edit-button').props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith(
      'DoctorDiagnosis',
      expect.objectContaining({ medicalRecordId: 'mr-002' }),
    );

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('summarizes CAP AcuteDiagnosis, treatment local draft, and refreshes draft state on focus', async () => {
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValue([
      {
        exam_id: '1003',
        record_id: 'mr-cap-003',
        record_type: 'CAP',
        visit_number: 1,
      },
    ]);
    jest
      .spyOn(doctorCaseDetailRepository, 'getDoctorCaseDetail')
      .mockResolvedValue({
        id: 'mr-cap-003',
        patient_id: 'pat-3',
        patient_name: 'Lê Minh Tuấn',
        template_id: 'tmpl-cap',
        template_name: 'Phiếu khám Mề đay cấp tính',
        assigned_doctor_id: 'doc-001',
        status: 'in_progress',
        created_at: '2026-09-29T08:00:00Z',
        answers: [],
      });

    const { element, triggerFocus, queryClient } = renderReviewSignScreen(
      'mr-cap-003',
      'pat-3',
      '1003',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      clinicalDraftStore.saveDraftSection('mr-cap-003', 'diagnosis', {
        record_id: 'mr-cap-003',
        diagnosed_anaphylaxis: true,
        suspected_trigger_name: 'Tôm biển',
      });
      clinicalDraftStore.saveDraftSection('mr-cap-003', 'treatment', {
        prescription_count: 1,
        selected_group: 'Corticosteroid toan than',
        stop_enabled: true,
        stop_instructions: [{ thuoc_can_ngung: 'Cetirizine' }],
        is_local_draft: true,
      });
      triggerFocus();
    });
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'summary-diagnosis-card' })),
    ).toContain('Phản vệ');
    expect(
      collectText(tree.root.findByProps({ testID: 'summary-diagnosis-card' })),
    ).toContain('Tôm biển');
    expect(
      collectText(tree.root.findByProps({ testID: 'summary-treatment-card' })),
    ).toContain('Đã ghi 1 đơn điều trị');
    expect(
      collectText(tree.root.findByProps({ testID: 'summary-treatment-card' })),
    ).toContain('nháp cục bộ');

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });
});
