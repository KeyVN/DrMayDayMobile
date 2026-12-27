import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError, apiClient } from '../../src/core/api/apiClient';
import { RootNavigator } from '../../src/core/navigation/RootNavigator';
import { navigationRef } from '../../src/core/navigation/navigationRef';
import { useSessionStore } from '../../src/core/session/sessionStore';
import {
  clearToken,
  getToken,
} from '../../src/core/storage/keychainTokenStore';
import {
  clearMedicalCache,
  getMedicalMmkv,
} from '../../src/core/storage/mmkvStorage';
import { queryClient as sharedQueryClient } from '../../src/core/storage/QueryPersistProvider';
import { ThemeProvider } from '../../src/core/theme/ThemeProvider';
import { mapAuthResponseToSession } from '../../src/features/auth/api/authMapper';
import {
  mockLogin,
  resetAuthMockState,
} from '../../src/features/auth/api/authMock';
import { authRepository } from '../../src/features/auth/api/authRepository';
import { resetClinicalMockStore } from '../../src/features/clinical/api/clinicalMock';
import { LabRequestScreen } from '../../src/features/clinical/screens/LabRequestScreen';
import { LabResultEntryScreen } from '../../src/features/clinical/screens/LabResultEntryScreen';
import { PrescriptionScreen } from '../../src/features/clinical/screens/PrescriptionScreen';
import { resetDoctorCaseDetailMockStore } from '../../src/features/doctor/api/doctorCaseDetailMock';
import { getDoctorCaseDetail } from '../../src/features/doctor/api/doctorCaseDetailRepository';
import { resetDoctorPatientMockStore } from '../../src/features/doctor/api/doctorPatientMock';
import { searchDoctorPatients } from '../../src/features/doctor/api/doctorPatientRepository';
import {
  MOCK_CONFLICT_MEDICAL_RECORD_ID,
  resetDoctorPendingMockStore,
} from '../../src/features/doctor/api/doctorPendingMock';
import { DoctorCaseDetailScreen } from '../../src/features/doctor/cases/screens/DoctorCaseDetailScreen';
import { DoctorPendingQueueScreen } from '../../src/features/doctor/cases/screens/DoctorPendingQueueScreen';
import { DoctorPatientCreateScreen } from '../../src/features/doctor/patients/screens/DoctorPatientCreateScreen';
import { DoctorPatientSearchScreen } from '../../src/features/doctor/patients/screens/DoctorPatientSearchScreen';
import { DoctorPatientsListScreen } from '../../src/features/doctor/patients/screens/DoctorPatientsListScreen';
import { resetDoctorClinicalMockStore } from '../../src/features/doctor-clinical/api/doctorClinicalMock';
import { resetDynamicFormMocks } from '../../src/features/dynamic-form/api/templateMock';
import { resetMockLesionState } from '../../src/features/lesion/api/lesionMock';
import { resetMockNotificationsState } from '../../src/features/notifications/api/notificationMock';
import { deepLinkRouter } from '../../src/features/notifications/services/deepLinkRouter';
import {
  getMockProfile,
  listMockBranches,
  resetMockProfile,
} from '../../src/features/profile/api/profileMock';
import * as profileRepository from '../../src/features/profile/api/profileRepository';
import { resetMockUas7State } from '../../src/features/uas7/api/uas7Mock';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: false,
        networkMode: 'online',
      },
    },
  });
}

async function renderWithProviders(
  ui: React.ReactElement,
  client: QueryClient = createTestQueryClient(),
) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <ThemeProvider>
        <QueryClientProvider client={client}>{ui}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

async function isolateTestEnvironment(): Promise<void> {
  jest.useRealTimers();
  onlineManager.setOnline(true);

  await useSessionStore.getState().clearSessionAndSensitiveCache();
  await clearToken();
  clearMedicalCache();
  sharedQueryClient.clear();

  const mmkvMock = require('react-native-mmkv') as {
    __resetMockMmkv?: () => void;
  };
  mmkvMock.__resetMockMmkv?.();

  const keychainMock = require('react-native-keychain') as {
    __resetMockKeychain?: () => void;
  };
  keychainMock.__resetMockKeychain?.();

  resetAuthMockState();
  resetMockProfile();
  profileRepository.resetProfileRepositoryCache();
  resetMockNotificationsState();
  resetDoctorPatientMockStore();
  resetDoctorPendingMockStore();
  resetDoctorCaseDetailMockStore();
  resetDoctorClinicalMockStore();
  resetClinicalMockStore();
  resetDynamicFormMocks();
  resetMockUas7State();
  resetMockLesionState();
  jest.restoreAllMocks();
}

describe('Doctor Flow Integration, Role Isolation & Security (EPIC-12b3)', () => {
  const activeClients: QueryClient[] = [];

  const trackClient = (client: QueryClient): QueryClient => {
    activeClients.push(client);
    return client;
  };

  beforeEach(async () => {
    await isolateTestEnvironment();
  });

  afterEach(async () => {
    while (activeClients.length > 0) {
      activeClients.pop()?.clear();
    }
    await isolateTestEnvironment();
  });

  it('enforces bidirectional role isolation (DOCTOR/BAC_SI -> DoctorRootStack vs PATIENT -> PatientTabs) including cross-role deep-links', async () => {
    jest.spyOn(authRepository, 'login').mockImplementation(mockLogin);

    // Verify canonical role mapping for both DOCTOR and BAC_SI
    const bacSiMapped = mapAuthResponseToSession({
      code: 1000,
      data: {
        token: 'jwt-bac-si',
        role: 'BAC_SI',
        user: { id: '3', full_name: 'BS. Nguyễn Văn C' },
      },
    });
    expect(bacSiMapped.role).toBe('DOCTOR');

    const doctorMapped = mapAuthResponseToSession({
      code: 1000,
      data: {
        token: 'jwt-doctor',
        role: 'DOCTOR',
        user: { id: '3', full_name: 'BS. Nguyễn Văn C' },
      },
    });
    expect(doctorMapped.role).toBe('DOCTOR');

    // Unauthenticated deep-link must fail with UNAUTHENTICATED
    expect(
      deepLinkRouter.open({
        type: 'appointment',
        referenceId: 'doctor_case:mr-200',
      }),
    ).toMatchObject({
      ok: false,
      reason: 'UNAUTHENTICATED',
    });

    const root = await renderWithProviders(
      <NavigationContainer ref={navigationRef}>
        <RootNavigator />
      </NavigationContainer>,
      trackClient(createTestQueryClient()),
    );

    // 1. Login as Doctor (account rawRole = 'BAC_SI')
    expect(await root.findByTestId('auth-welcome-screen')).toBeTruthy();
    await fireEvent.press(root.getByTestId('welcome-login-btn'));
    expect(await root.findByTestId('auth-login-screen')).toBeTruthy();
    await fireEvent.changeText(
      root.getByTestId('login-identifier-input'),
      '0988776656',
    );
    await fireEvent.changeText(
      root.getByTestId('login-password-input'),
      'Doctor@123',
    );
    await fireEvent.press(root.getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(useSessionStore.getState().role).toBe('DOCTOR');
    });

    // DoctorRootStack mounts DoctorHome (V3 default) & V3 tabbar, never PatientTabs
    expect(await root.findByTestId('doctor-home-screen')).toBeTruthy();
    expect(root.getByTestId('doctor-v3-tabbar')).toBeTruthy();
    expect(root.queryByTestId('patient-record-history-screen')).toBeNull();

    // Doctor deep-link allowed (routes to DoctorPreExamSummary); Patient deep-link denied
    let doctorAllowedResult: ReturnType<typeof deepLinkRouter.open> | undefined;
    await act(async () => {
      doctorAllowedResult = deepLinkRouter.open({
        type: 'appointment',
        referenceId: 'doctor_case:mr-200',
      });
    });
    expect(doctorAllowedResult).toMatchObject({
      ok: true,
      rootScreen: 'DoctorRootStack',
      role: 'DOCTOR',
      params: {
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: {
            screen: 'DoctorPreExamSummary',
            params: { medicalRecordId: 'mr-200' },
          },
        },
      },
    });
    expect(
      deepLinkRouter.open({
        type: 'general',
        referenceId: 'uas7:daily',
      }),
    ).toMatchObject({
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
    });
    expect(
      deepLinkRouter.open({
        type: 'lab_result',
        referenceId: 'patient_lab:mr-001',
      }),
    ).toMatchObject({
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
    });

    // 2. Switch to Patient session -> PatientTabs mounts, DoctorRootStack hidden
    await act(async () => {
      await useSessionStore.getState().clearSessionAndSensitiveCache();
    });
    expect(await root.findByTestId('auth-welcome-screen')).toBeTruthy();
    await fireEvent.press(root.getByTestId('welcome-login-btn'));
    expect(await root.findByTestId('auth-login-screen')).toBeTruthy();

    await fireEvent.changeText(
      root.getByTestId('login-identifier-input'),
      '0912345678',
    );
    await fireEvent.changeText(
      root.getByTestId('login-password-input'),
      'Patient@123',
    );
    await fireEvent.press(root.getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(useSessionStore.getState().role).toBe('PATIENT');
    });

    expect(
      await root.findByTestId('patient-record-history-screen'),
    ).toBeTruthy();
    expect(root.queryByTestId('doctor-home-screen')).toBeNull();

    // Patient deep-link allowed; Doctor deep-link denied
    let patientAllowedResult:
      | ReturnType<typeof deepLinkRouter.open>
      | undefined;
    await act(async () => {
      patientAllowedResult = deepLinkRouter.open({
        type: 'general',
        referenceId: 'uas7:daily',
      });
    });
    expect(patientAllowedResult).toMatchObject({
      ok: true,
      rootScreen: 'PatientTabs',
      role: 'PATIENT',
    });
    expect(
      deepLinkRouter.open({
        type: 'appointment',
        referenceId: 'doctor_case:mr-200',
      }),
    ).toMatchObject({
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
    });
    expect(
      deepLinkRouter.open({
        type: 'general',
        referenceId: 'clinical_rx:mr-200',
      }),
    ).toMatchObject({
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
    });

    await root.unmount();
  });

  it('integrates Doctor Patient search (docpat01), create (docpat02), pending queue filter & claim (medrec04/07 + 1010 guard)', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-doctor-w4',
      role: 'DOCTOR',
      user: { id: 'doc-001', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
    });

    // 1. List, Search & Create Patient (docpat01 / docpat02)
    const listNav = { navigate: jest.fn() };
    const listView = await renderWithProviders(
      <DoctorPatientsListScreen
        navigation={listNav as never}
        route={
          { key: 'DoctorPatientsList', name: 'DoctorPatientsList' } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    expect(
      await listView.findByTestId('doctor-patient-pagination-summary'),
    ).toBeTruthy();
    await listView.unmount();

    const searchNav = { navigate: jest.fn() };
    const searchView = await renderWithProviders(
      <DoctorPatientSearchScreen
        navigation={searchNav as never}
        route={
          { key: 'DoctorPatientSearch', name: 'DoctorPatientSearch' } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.changeText(
      searchView.getByTestId('doctor-patient-search-keyword'),
      'Nguyễn',
    );
    await fireEvent.press(
      searchView.getByTestId('doctor-patient-search-submit'),
    );
    expect(searchNav.navigate).toHaveBeenCalledWith(
      'DoctorPatientSearchResults',
      {
        filters: {
          keyword: 'Nguyễn',
          gender: 'all',
          minYear: '',
          maxYear: '',
        },
      },
    );
    await searchView.unmount();

    const createNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
      canGoBack: jest.fn(() => false),
    };
    const createView = await renderWithProviders(
      <DoctorPatientCreateScreen
        navigation={createNav as never}
        route={
          { key: 'DoctorPatientCreate', name: 'DoctorPatientCreate' } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.changeText(
      await createView.findByTestId('create-patient-full-name'),
      'Phạm Minh Đức',
    );
    await fireEvent.changeText(
      createView.getByTestId('create-patient-phone'),
      '0966554433',
    );
    await fireEvent.press(createView.getByTestId('create-patient-gender-male'));
    await fireEvent.changeText(
      createView.getByTestId('create-patient-year-of-birth'),
      '1992',
    );
    await fireEvent.press(
      createView.getByTestId('doctor-patient-create-submit'),
    );
    expect(
      await createView.findByTestId('doctor-patient-create-success'),
    ).toBeTruthy();

    const searchResult = await searchDoctorPatients({ keyword: '0966554433' });
    expect(searchResult.items.some(p => p.fullName === 'Phạm Minh Đức')).toBe(
      true,
    );
    await createView.unmount();

    // 2. Pending Queue filter (medrec04), summary (medrec06), claim (medrec07) & 1010 guard
    const queueNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
      canGoBack: jest.fn(() => true),
    };
    const queueView = await renderWithProviders(
      <DoctorPendingQueueScreen
        navigation={queueNav as never}
        route={
          { key: 'DoctorPendingQueue', name: 'DoctorPendingQueue' } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );

    expect(
      await queueView.findByTestId('doctor-pending-item-mr-101'),
    ).toBeTruthy();
    const summaryText = queueView.getByTestId(
      'doctor-pending-pagination-summary',
    );
    expect(summaryText.props.children).toContain('Tổng: 7 hồ sơ');

    // Filter by status=in_progress then reset to pending
    await fireEvent.press(
      queueView.getByTestId('doctor-pending-status-in_progress'),
    );
    await fireEvent.press(
      queueView.getByTestId('doctor-pending-filter-submit'),
    );
    expect(
      await queueView.findByTestId('doctor-pending-item-mr-201'),
    ).toBeTruthy();

    await fireEvent.press(
      queueView.getByTestId('doctor-pending-status-pending'),
    );
    await fireEvent.press(
      queueView.getByTestId('doctor-pending-filter-submit'),
    );
    expect(
      await queueView.findByTestId('doctor-pending-item-mr-101'),
    ).toBeTruthy();

    // View medrec06 summary then claim mr-101 via medrec07
    await fireEvent.press(
      queueView.getByTestId('doctor-pending-summary-btn-mr-101'),
    );
    expect(
      await queueView.findByTestId('doctor-pending-summary-card-mr-101'),
    ).toBeTruthy();

    await fireEvent.press(
      queueView.getByTestId('doctor-pending-claim-btn-mr-101'),
    );
    await waitFor(() => {
      expect(queueNav.navigate).toHaveBeenCalledWith('DoctorPreExamSummary', {
        medicalRecordId: 'mr-101',
        patientId: 'pat-001',
        assignedDoctorId: 'doc-001',
      });
    });

    // Claiming conflict record (already claimed by another doctor) triggers 1010
    await fireEvent.press(queueView.getByTestId('doctor-pending-next-page'));
    await fireEvent.press(
      await queueView.findByTestId(
        `doctor-pending-claim-btn-${MOCK_CONFLICT_MEDICAL_RECORD_ID}`,
      ),
    );
    expect(
      await queueView.findByTestId('doctor-pending-error-banner'),
    ).toBeTruthy();

    await queueView.unmount();
  });

  it('integrates DoctorCaseDetail (history, UAS7, Lesion, doctor/patdoc edit), Clinical (lab01, result, rx01) & close/lock (medrec11)', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-doctor-case',
      role: 'DOCTOR',
      user: { id: 'doc-001', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
    });

    const rootNavigate = jest.fn();
    const caseNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
      canGoBack: jest.fn(() => true),
      getParent: jest.fn(() => ({
        getParent: jest.fn(() => ({
          navigate: rootNavigate,
        })),
      })),
    };

    const caseView = await renderWithProviders(
      <DoctorCaseDetailScreen
        navigation={caseNav as never}
        route={
          {
            key: 'DoctorCaseDetail-mr-active-001',
            name: 'DoctorCaseDetail',
            params: { medicalRecordId: 'mr-active-001', patientId: 'pat-001' },
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );

    // 1. Verify Case Summary, History (medrec13), UAS7 chart, and Lesion gallery
    expect(
      await caseView.findByTestId('doctor-case-summary-card'),
    ).toBeTruthy();
    expect(await caseView.findByTestId('doctor-case-uas7-chart')).toBeTruthy();
    expect(
      await caseView.findByTestId('doctor-case-lesion-gallery'),
    ).toBeTruthy();
    expect(
      await caseView.findByTestId('lesion-photo-card-lphoto-001'),
    ).toBeTruthy();
    expect(
      await caseView.findByTestId('doctor-case-history-item-mr-completed-001'),
    ).toBeTruthy();

    // 2. Edit doctor/patdoc section in DynamicFormWizard (medrec10)
    await fireEvent.press(caseView.getByTestId('dynamic-form-next-btn'));
    await fireEvent.press(caseView.getByTestId('dynamic-form-next-btn'));
    await fireEvent.changeText(
      caseView.getByTestId('question-input-q-doctor-diagnosis'),
      'Mề đay mãn tính tự phát - UAT',
    );
    await fireEvent.press(caseView.getByTestId('dynamic-form-submit-btn'));
    expect(
      await caseView.findByTestId('doctor-case-action-success'),
    ).toBeTruthy();

    const updatedAfterEdit = await getDoctorCaseDetail('mr-active-001');
    expect(
      updatedAfterEdit.answers.find(a => a.question_id === 'q-doctor-diagnosis')
        ?.answer_text,
    ).toBe('Mề đay mãn tính tự phát - UAT');

    // 3. Open ClinicalFlow (LabRequest & Prescription)
    await fireEvent.press(caseView.getByTestId('doctor-case-open-lab-button'));
    expect(rootNavigate).toHaveBeenCalledWith('ClinicalFlow', {
      screen: 'LabRequest',
      params: {
        medicalRecordId: 'mr-active-001',
        assignedDoctorId: 'doc-001',
      },
    });

    await fireEvent.press(caseView.getByTestId('doctor-case-open-rx-button'));
    expect(rootNavigate).toHaveBeenCalledWith('ClinicalFlow', {
      screen: 'Prescription',
      params: {
        medicalRecordId: 'mr-active-001',
        assignedDoctorId: 'doc-001',
      },
    });
    await caseView.unmount();

    // 4. Execute Clinical screens: LabRequest (lab01) -> LabResultEntry -> Prescription (rx01)
    const clinicalParams = {
      medicalRecordId: 'mr-active-001',
      assignedDoctorId: 'doc-001',
    };
    const clinicalNav = { navigate: jest.fn(), goBack: jest.fn() };

    const labReqView = await renderWithProviders(
      <LabRequestScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'LabRequest',
            name: 'LabRequest',
            params: clinicalParams,
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.changeText(
      await labReqView.findByTestId('lab-item-test-name-0'),
      'IgE toàn phần',
    );
    await fireEvent.press(labReqView.getByTestId('lab-request-submit'));
    expect(
      await labReqView.findByTestId('lab-request-success-banner'),
    ).toBeTruthy();
    await labReqView.unmount();

    const labResView = await renderWithProviders(
      <LabResultEntryScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'LabResultEntry',
            name: 'LabResultEntry',
            params: clinicalParams,
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.changeText(
      await labResView.findByTestId('lab-result-value-input-lab-item-102'),
      '140 IU/mL',
    );
    await fireEvent.press(
      labResView.getByTestId('lab-result-save-lab-item-102'),
    );
    expect(
      await labResView.findByTestId('lab-result-success-banner'),
    ).toBeTruthy();
    await labResView.unmount();

    const rxView = await renderWithProviders(
      <PrescriptionScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'Prescription',
            name: 'Prescription',
            params: clinicalParams,
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.changeText(
      await rxView.findByTestId('rx-item-medicine-name-0'),
      'Cetirizine 10mg',
    );
    await fireEvent.changeText(
      rxView.getByTestId('rx-item-dosage-0'),
      '1 viên',
    );
    await fireEvent.changeText(
      rxView.getByTestId('rx-item-frequency-0'),
      '1 lần/tối',
    );
    await fireEvent.changeText(
      rxView.getByTestId('rx-item-duration-0'),
      '14 ngày',
    );
    await fireEvent.press(rxView.getByTestId('prescription-submit'));
    expect(
      await rxView.findByTestId('prescription-success-banner'),
    ).toBeTruthy();
    await rxView.unmount();

    // 5. Re-open DoctorCaseDetail, close medical record (medrec11) & verify immediate edit lock
    const caseCloseView = await renderWithProviders(
      <DoctorCaseDetailScreen
        navigation={caseNav as never}
        route={
          {
            key: 'DoctorCaseDetail-mr-active-001-close',
            name: 'DoctorCaseDetail',
            params: { medicalRecordId: 'mr-active-001', patientId: 'pat-001' },
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.changeText(
      await caseCloseView.findByTestId('doctor-case-instructions-input'),
      'Tái khám sau 14 ngày nếu còn nổi mề đay.',
    );
    await fireEvent.press(
      caseCloseView.getByTestId('doctor-case-complete-button'),
    );

    expect(
      await caseCloseView.findByTestId(
        'doctor-case-completed-at',
        {},
        { timeout: 3000 },
      ),
    ).toBeTruthy();
    expect(
      await caseCloseView.findByTestId('doctor-case-locked-notice'),
    ).toBeTruthy();
    expect(
      caseCloseView.queryByTestId('doctor-case-complete-button'),
    ).toBeNull();
    expect(
      caseCloseView.getByTestId('doctor-case-instructions-input').props
        .editable,
    ).toBe(false);

    const closedRecord = await getDoctorCaseDetail('mr-active-001');
    expect(closedRecord.status).toBe('completed');
    expect(closedRecord.completed_at).toBeTruthy();

    await caseCloseView.unmount();
  });

  it('clears Keychain + MMKV + sessionStore on auth security errors (401, 9998, 3003) and blocks unassigned doctor (1009)', async () => {
    const originalAdapter = apiClient.defaults.adapter;

    try {
      // 1. Verify 401, 1002 (legacy 9998), and 3003 each wipe Keychain, MMKV, and sessionStore
      const authErrorScenarios: Array<{
        label: string;
        status: number;
        data: { code?: string; message: string };
      }> = [
        {
          label: 'HTTP 401',
          status: 401,
          data: { message: 'Unauthorized' },
        },
        {
          label: 'Slide 1002',
          status: 200,
          data: { code: '1002', message: 'Token hết hạn' },
        },
        {
          label: 'Backend 3003',
          status: 200,
          data: { code: '3003', message: 'Phiên đăng nhập không hợp lệ' },
        },
      ];

      for (const scenario of authErrorScenarios) {
        await useSessionStore.getState().setSession({
          token: `jwt-doctor-${scenario.label}`,
          role: 'DOCTOR',
          user: {
            id: 'doc-001',
            role: 'DOCTOR',
            fullName: 'BS. Trần Minh Khoa',
          },
        });

        expect(await getToken()).toBe(`jwt-doctor-${scenario.label}`);
        expect(
          getMedicalMmkv().getString('drmayday-session-meta'),
        ).toBeDefined();

        apiClient.defaults.adapter = async config => {
          if (scenario.status >= 400) {
            return Promise.reject({
              isAxiosError: true,
              config,
              response: {
                status: scenario.status,
                statusText: scenario.label,
                headers: {},
                data: scenario.data,
                config,
              },
            });
          }
          return {
            data: scenario.data,
            status: scenario.status,
            statusText: scenario.label,
            headers: {},
            config,
          };
        };

        let caughtError: unknown;
        try {
          await apiClient.get('/doctor/secure-check');
        } catch (error) {
          caughtError = error;
        }

        expect(caughtError).toBeInstanceOf(ApiError);
        expect((caughtError as ApiError).code).toBe('1002');
        expect(useSessionStore.getState().token).toBeNull();
        expect(useSessionStore.getState().role).toBeNull();
        expect(await getToken()).toBeNull();
        expect(
          getMedicalMmkv().getString('drmayday-session-meta'),
        ).toBeUndefined();
      }
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }

    // 2. Verify 1009 blocks non-assigned doctor on CaseDetail & Clinical Prescription
    await useSessionStore.getState().setSession({
      token: 'jwt-doctor-1009',
      role: 'DOCTOR',
      user: { id: 'doc-001', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
    });

    const caseNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
      canGoBack: jest.fn(() => true),
      getParent: jest.fn(() => ({
        getParent: jest.fn(() => ({
          navigate: jest.fn(),
        })),
      })),
    };

    const unassignedCaseView = await renderWithProviders(
      <DoctorCaseDetailScreen
        navigation={caseNav as never}
        route={
          {
            key: 'DoctorCaseDetail-mr-other-doc-001',
            name: 'DoctorCaseDetail',
            params: {
              medicalRecordId: 'mr-other-doc-001',
              patientId: 'pat-002',
            },
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );

    expect(
      await unassignedCaseView.findByTestId('doctor-case-not-assigned-banner'),
    ).toBeTruthy();

    await fireEvent.press(
      unassignedCaseView.getByTestId('doctor-case-complete-button'),
    );
    expect(
      await unassignedCaseView.findByTestId('doctor-case-action-error'),
    ).toBeTruthy();
    expect(unassignedCaseView.getByText(/1003/)).toBeTruthy();
    await unassignedCaseView.unmount();

    const clinicalNav = { navigate: jest.fn(), goBack: jest.fn() };
    const unauthorizedRxView = await renderWithProviders(
      <PrescriptionScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'Prescription-unassigned',
            name: 'Prescription',
            params: {
              medicalRecordId: 'mr-other-doc-001',
              assignedDoctorId: 'doc-999',
            },
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    expect(
      await unauthorizedRxView.findByTestId('prescription-unauthorized-banner'),
    ).toBeTruthy();

    await unauthorizedRxView.unmount();
  });

  it('navigates cleanly across DoctorTabs V3 (Home, Patients, Schedule, Profile -> Home)', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockImplementation(async () => getMockProfile());
    jest
      .spyOn(profileRepository, 'listBranches')
      .mockImplementation(async () => listMockBranches());

    await useSessionStore.getState().setSession({
      token: 'jwt-doctor-tabs',
      role: 'DOCTOR',
      user: { id: 'doc-001', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
    });

    const root = await renderWithProviders(
      <NavigationContainer ref={navigationRef}>
        <RootNavigator />
      </NavigationContainer>,
      trackClient(createTestQueryClient()),
    );

    expect(await root.findByTestId('doctor-home-screen')).toBeTruthy();
    expect(root.getByTestId('doctor-v3-tabbar')).toBeTruthy();

    // Switch to Bệnh nhân tab
    await fireEvent.press(root.getByTestId('doctor-tab-patients'));
    expect(await root.findByTestId('doctor-patients-list-screen')).toBeTruthy();

    // Switch to Lịch khám tab
    await fireEvent.press(root.getByTestId('doctor-tab-schedule'));
    expect(await root.findByTestId('doctor-schedule-screen')).toBeTruthy();

    // Switch to Hồ sơ tab
    await fireEvent.press(root.getByTestId('doctor-tab-profile'));
    expect(await root.findByTestId('profile-home-screen')).toBeTruthy();

    // Return to Trang chủ tab cleanly
    await fireEvent.press(root.getByTestId('doctor-tab-home'));
    expect(await root.findByTestId('doctor-home-screen')).toBeTruthy();

    await root.unmount();
  });

  it('walks end-to-end through Doctor V3 clinical flow from DoctorHome -> PreExam -> DataSource -> Hub -> Wave 3 screens -> Sign -> DoctorHome', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-doctor-v3-e2e',
      role: 'DOCTOR',
      user: { id: 'doc-001', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
    });

    const root = await renderWithProviders(
      <NavigationContainer ref={navigationRef}>
        <RootNavigator />
      </NavigationContainer>,
      trackClient(createTestQueryClient()),
    );

    expect(await root.findByTestId('doctor-home-screen')).toBeTruthy();

    // 1. Open in-progress case mr-201 -> DoctorPreExamSummary
    await fireEvent.press(await root.findByTestId('doctor-home-case-mr-201'));
    expect(
      await root.findByTestId('doctor-pre-exam-summary-screen'),
    ).toBeTruthy();

    // 2. Open DataSource -> ClinicalRecordHub
    await fireEvent.press(
      await root.findByTestId('pre-exam-open-source-button'),
    );
    expect(await root.findByTestId('doctor-data-source-screen')).toBeTruthy();

    await fireEvent.press(
      await root.findByTestId('data-source-open-record-button'),
    );
    expect(
      await root.findByTestId('doctor-clinical-record-hub-screen'),
    ).toBeTruthy();

    // 3. Step through Wave 3 clinical screens via ClinicalStepNavBar
    const clinicalStepSequence: Array<{
      stepTestId: string;
      screenTestId: string;
    }> = [
      {
        stepTestId: 'clinical-step-DoctorWheal',
        screenTestId: 'doctor-wheal-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorAngioedema',
        screenTestId: 'doctor-angioedema-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorHistory',
        screenTestId: 'doctor-history-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorPhysicalExam',
        screenTestId: 'doctor-physical-exam-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorLabs',
        screenTestId: 'doctor-labs-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorCinduTest',
        screenTestId: 'doctor-cindu-test-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorDiagnosis',
        screenTestId: 'doctor-diagnosis-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorTreatment',
        screenTestId: 'doctor-treatment-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorPhotos',
        screenTestId: 'doctor-photos-screen',
      },
      {
        stepTestId: 'clinical-step-DoctorFollowUp',
        screenTestId: 'doctor-follow-up-screen',
      },
    ];

    for (const step of clinicalStepSequence) {
      const stepButtons = await root.findAllByTestId(step.stepTestId);
      await fireEvent.press(stepButtons[stepButtons.length - 1]);
      expect(await root.findByTestId(step.screenTestId)).toBeTruthy();
    }

    // 4. Advance from FollowUp to DoctorRecordReviewSign -> sign -> Done -> DoctorHome
    await fireEvent.press(await root.findByTestId('followup-next-button'));
    expect(
      await root.findByTestId('doctor-record-review-sign-screen'),
    ).toBeTruthy();

    await fireEvent.press(await root.findByTestId('summary-continue-button'));
    await fireEvent.changeText(
      await root.findByTestId('sign-license-input'),
      'CCHN-000428',
    );
    await fireEvent.press(root.getByTestId('sign-signature-pad'));
    await fireEvent.changeText(root.getByTestId('sign-pin-0'), '1');
    await fireEvent.changeText(root.getByTestId('sign-pin-1'), '2');
    await fireEvent.changeText(root.getByTestId('sign-pin-2'), '3');
    await fireEvent.changeText(root.getByTestId('sign-pin-3'), '4');
    await fireEvent.press(root.getByTestId('sign-submit-button'));

    expect(
      await root.findByTestId('review-sign-step-done', {}, { timeout: 3000 }),
    ).toBeTruthy();

    await fireEvent.press(root.getByTestId('done-home-button'));
    expect(await root.findByTestId('doctor-home-screen')).toBeTruthy();

    await root.unmount();
  });
});
