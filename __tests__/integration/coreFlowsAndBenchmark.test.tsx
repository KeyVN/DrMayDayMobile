import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
import {
  mockLogin,
  mockLogout,
  resetAuthMockState,
} from '../../src/features/auth/api/authMock';
import { authRepository } from '../../src/features/auth/api/authRepository';
import { resetClinicalMockStore } from '../../src/features/clinical/api/clinicalMock';
import { LabRequestScreen } from '../../src/features/clinical/screens/LabRequestScreen';
import { LabResultEntryScreen } from '../../src/features/clinical/screens/LabResultEntryScreen';
import { PrescriptionScreen } from '../../src/features/clinical/screens/PrescriptionScreen';
import { resetDoctorPatientMockStore } from '../../src/features/doctor/api/doctorPatientMock';
import { DoctorPatientCreateScreen } from '../../src/features/doctor/patients/screens/DoctorPatientCreateScreen';
import { DoctorPatientSearchScreen } from '../../src/features/doctor/patients/screens/DoctorPatientSearchScreen';
import { DoctorPatientsListScreen } from '../../src/features/doctor/patients/screens/DoctorPatientsListScreen';
import {
  getMockAnswerImageStore,
  resetDynamicFormMocks,
} from '../../src/features/dynamic-form/api/templateMock';
import { templateRepository } from '../../src/features/dynamic-form/api/templateRepository';
import { DynamicFormWizard } from '../../src/features/dynamic-form/components/DynamicFormWizard';
import { clearMediaMockStore } from '../../src/features/media/api/mediaMock';
import { mediaRepository } from '../../src/features/media/api/mediaRepository';
import { resetMockNotificationsState } from '../../src/features/notifications/api/notificationMock';
import { NotificationListScreen } from '../../src/features/notifications/screens/NotificationListScreen';
import { deepLinkRouter } from '../../src/features/notifications/services/deepLinkRouter';
import {
  getMockProfile,
  resetMockProfile,
  updateMockProfile,
} from '../../src/features/profile/api/profileMock';
import * as profileRepository from '../../src/features/profile/api/profileRepository';
import { ProfileScreen } from '../../src/features/profile/screens/ProfileScreen';
import { resetMockUas7State } from '../../src/features/uas7/api/uas7Mock';
import { Uas7DailyScoreScreen } from '../../src/features/uas7/screens/Uas7DailyScoreScreen';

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
  resetMockUas7State();
  clearMediaMockStore();
  resetDynamicFormMocks();
  resetMockNotificationsState();
  resetDoctorPatientMockStore();
  resetClinicalMockStore();
  jest.restoreAllMocks();
}

describe('Wave 1-2 Core Flows Integration & Dynamic Form Benchmark (EPIC-12b0)', () => {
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

  it('integrates Auth login -> Keychain/MMKV persistence -> RootNavigator -> Profile update -> Logout cleanup', async () => {
    jest.spyOn(authRepository, 'login').mockImplementation(mockLogin);
    jest.spyOn(authRepository, 'logout').mockImplementation(mockLogout);
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockImplementation(async () => getMockProfile());
    jest
      .spyOn(profileRepository, 'updateProfile')
      .mockImplementation(async payload => updateMockProfile(payload));

    const root = await renderWithProviders(
      <NavigationContainer ref={navigationRef}>
        <RootNavigator />
      </NavigationContainer>,
      trackClient(createTestQueryClient()),
    );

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
    expect(await getToken()).toBeTruthy();
    expect(getMedicalMmkv().getString('drmayday-session-meta')).toContain(
      'PATIENT',
    );
    expect(
      await root.findByTestId('patient-record-history-screen'),
    ).toBeTruthy();

    const profileNav = { navigate: jest.fn() };
    const profileView = await renderWithProviders(
      <ProfileScreen
        navigation={profileNav as never}
        route={{ key: 'ProfileHome', name: 'ProfileHome' } as never}
      />,
      trackClient(createTestQueryClient()),
    );

    const fullNameInput = await profileView.findByTestId(
      'profile-input-fullName',
    );
    expect(fullNameInput.props.value).toBe('Nguyễn Văn Bệnh Nhân');

    await fireEvent.changeText(fullNameInput, 'Nguyễn Văn An');
    await fireEvent.changeText(
      profileView.getByTestId('profile-input-career'),
      'Kỹ sư phần mềm',
    );
    await fireEvent.press(profileView.getByTestId('profile-save-button'));

    expect(await profileView.findByTestId('profile-save-success')).toBeTruthy();
    expect((await getMockProfile()).fullName).toBe('Nguyễn Văn An');

    await fireEvent.press(profileView.getByTestId('profile-logout-button'));

    await waitFor(() => {
      expect(useSessionStore.getState().token).toBeNull();
    });
    expect(await getToken()).toBeNull();
    expect(getMedicalMmkv().getString('drmayday-session-meta')).toBeUndefined();
    expect(await root.findByTestId('auth-welcome-screen')).toBeTruthy();

    await profileView.unmount();
    await root.unmount();
  });

  it('integrates UAS7 daily score submission, duplicate prevention, and offline read-only guard', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-uas7',
      role: 'PATIENT',
      user: { id: '2', role: 'PATIENT', fullName: 'Nguyễn Văn A' },
    });

    const onNavigateHistory = jest.fn();
    const view = await renderWithProviders(
      <Uas7DailyScoreScreen onNavigateHistory={onNavigateHistory} useMock />,
      trackClient(createTestQueryClient()),
    );

    const hss2 = await view.findByTestId('uas7-hss7-option-2');
    await fireEvent.press(hss2);
    await fireEvent.press(view.getByTestId('uas7-iss7-option-1'));
    await fireEvent.changeText(
      view.getByTestId('uas7-note-input'),
      'Ngứa nhẹ buổi tối',
    );
    await fireEvent.press(view.getByTestId('uas7-submit-button'));

    expect(await view.findByTestId('uas7-submit-success')).toBeTruthy();
    expect(await view.findByTestId('uas7-duplicate-banner')).toBeTruthy();

    await act(async () => {
      onlineManager.setOnline(false);
    });
    expect(await view.findByTestId('uas7-offline-submit-notice')).toBeTruthy();
    expect(
      view.getByTestId('uas7-submit-button').props.accessibilityState?.disabled,
    ).toBe(true);

    await view.unmount();
  });

  it('integrates Media Queue 2-step upload + Dynamic Form 2-level branching + hidden answer stripping', async () => {
    const standardTemplate = await templateRepository.getTemplateById(
      'tmpl-urticaria-v1',
    );

    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/integration-rash.jpg',
          fileName: 'integration-rash.jpg',
          type: 'image/jpeg',
          fileSize: 18500,
        },
      ],
    });

    const onSubmit = jest.fn();
    const view = await renderWithProviders(
      <DynamicFormWizard
        template={standardTemplate}
        role="patient"
        medicalRecordId="mr-int-1"
        onSubmit={onSubmit}
      />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.changeText(
      await view.findByTestId('question-input-q-onset-date'),
      '2026-05-10',
    );
    await fireEvent.changeText(
      view.getByTestId('question-input-q-itch-days'),
      '4',
    );

    // Level 1 branch + option-triggered image upload
    await fireEvent.press(view.getByTestId('question-q-has-rash-option-yes'));
    expect(
      await view.findByTestId('question-card-q-rash-severity'),
    ).toBeTruthy();
    expect(view.getByTestId('question-trigger-hint-q-has-rash')).toBeTruthy();

    await fireEvent.press(view.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      const links = getMockAnswerImageStore();
      expect(links.some(link => link.option_value === 'yes')).toBe(true);
    });
    const linked = getMockAnswerImageStore().find(
      link => link.option_value === 'yes',
    )!;
    const storedMedia = await mediaRepository.getMediaAttachment(
      linked.attachment_id,
    );
    expect(storedMedia.id).toBe(linked.attachment_id);

    // Level 2 branch
    await fireEvent.press(
      view.getByTestId('question-q-rash-severity-option-severe'),
    );
    expect(await view.findByTestId('question-card-q-rash-note')).toBeTruthy();
    await fireEvent.changeText(
      view.getByTestId('question-input-q-rash-note'),
      'Nổi sẩn vùng tay và cổ',
    );

    // Hide branch -> verify preserved on re-show -> hide again before submit
    await fireEvent.press(view.getByTestId('question-q-has-rash-option-no'));
    expect(view.queryByTestId('question-card-q-rash-severity')).toBeNull();
    expect(view.queryByTestId('question-card-q-rash-note')).toBeNull();

    await fireEvent.press(view.getByTestId('question-q-has-rash-option-yes'));
    expect(view.getByTestId('question-input-q-rash-note').props.value).toBe(
      'Nổi sẩn vùng tay và cổ',
    );

    await fireEvent.press(view.getByTestId('question-q-has-rash-option-no'));
    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));

    expect(view.getByTestId('dynamic-form-step-indicator').props.children).toBe(
      'Bước 2 / 2',
    );

    await fireEvent.press(view.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    const submittedIds = (
      onSubmit.mock.calls[0][0] as Array<{ question_id: string }>
    ).map(item => item.question_id);
    expect(submittedIds).toContain('q-onset-date');
    expect(submittedIds).toContain('q-has-rash');
    expect(submittedIds).not.toContain('q-rash-severity');
    expect(submittedIds).not.toContain('q-rash-note');

    await view.unmount();
  });

  it('meets < 500ms quantitative benchmark for 50-question Dynamic Form initial render and section switch', async () => {
    const benchmarkTemplate = await templateRepository.getTemplateById(
      'tmpl-benchmark-50',
    );

    const renderStart = Date.now();
    const view = await renderWithProviders(
      <DynamicFormWizard
        template={benchmarkTemplate}
        role="patient"
        onSubmit={jest.fn()}
      />,
      trackClient(createTestQueryClient()),
    );
    const renderDurationMs = Date.now() - renderStart;

    await fireEvent.press(
      await view.findByTestId('question-bench-q-1-option-no'),
    );

    const switchStart = Date.now();
    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    const switchDurationMs = Date.now() - switchStart;

    expect(view.getByTestId('dynamic-form-step-indicator').props.children).toBe(
      'Bước 2 / 4',
    );
    expect(renderDurationMs).toBeLessThan(500);
    expect(switchDurationMs).toBeLessThan(500);

    await view.unmount();
  });

  it('integrates Notifications list & Deep-link role isolation across Patient and Doctor', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-notif',
      role: 'PATIENT',
      user: { id: '2', role: 'PATIENT', fullName: 'Nguyễn Văn A' },
    });

    const root = await renderWithProviders(
      <NavigationContainer ref={navigationRef}>
        <RootNavigator />
      </NavigationContainer>,
      trackClient(createTestQueryClient()),
    );
    expect(
      await root.findByTestId('patient-record-history-screen'),
    ).toBeTruthy();

    const notifView = await renderWithProviders(
      <NotificationListScreen />,
      trackClient(createTestQueryClient()),
    );
    expect(await notifView.findByTestId('notification-flat-list')).toBeTruthy();

    // Patient allowed target vs cross-role doctor target
    let patientAllowed!: ReturnType<typeof deepLinkRouter.open>;
    await act(async () => {
      patientAllowed = deepLinkRouter.open({
        type: 'lab_result',
        referenceId: 'patient_lab:mr-200',
      });
    });
    expect(patientAllowed.ok).toBe(true);
    if (patientAllowed.ok) {
      expect(patientAllowed.rootScreen).toBe('PatientTabs');
    }

    const patientDenied = deepLinkRouter.open({
      type: 'appointment',
      referenceId: 'doctor_case:mr-200',
    });
    expect(patientDenied).toMatchObject({
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
    });

    // Switch session to DOCTOR
    await act(async () => {
      await useSessionStore.getState().setSession({
        token: 'jwt-doctor-notif',
        role: 'DOCTOR',
        user: { id: 'doc-1', role: 'DOCTOR', fullName: 'BS. Nguyễn Văn C' },
      });
    });
    expect(await root.findByTestId('doctor-home-screen')).toBeTruthy();

    let doctorAllowed!: ReturnType<typeof deepLinkRouter.open>;
    await act(async () => {
      doctorAllowed = deepLinkRouter.open({
        type: 'appointment',
        referenceId: 'doctor_case:mr-200',
      });
    });
    expect(doctorAllowed.ok).toBe(true);
    if (doctorAllowed.ok) {
      expect(doctorAllowed.rootScreen).toBe('DoctorRootStack');
    }

    const doctorDenied = deepLinkRouter.open({
      type: 'general',
      referenceId: 'uas7:daily',
    });
    expect(doctorDenied).toMatchObject({
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
    });

    await notifView.unmount();
    await root.unmount();
  });

  it('integrates Doctor Patients Search/Create and Clinical Lab Request, Lab Result Entry & Prescription', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-doctor-clinical',
      role: 'DOCTOR',
      user: { id: 'doc-1', role: 'DOCTOR', fullName: 'BS. Nguyễn Văn C' },
    });

    // 1. Doctor Patient List, Search + Create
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
      'Trần Thị Bình',
    );
    await fireEvent.changeText(
      createView.getByTestId('create-patient-phone'),
      '0977665544',
    );
    await fireEvent.press(
      createView.getByTestId('create-patient-gender-female'),
    );
    await fireEvent.changeText(
      createView.getByTestId('create-patient-year-of-birth'),
      '1995',
    );
    await fireEvent.press(
      createView.getByTestId('doctor-patient-create-submit'),
    );
    expect(
      await createView.findByTestId('doctor-patient-create-success'),
    ).toBeTruthy();

    // 2. Clinical: Lab Request -> Lab Result Entry -> Prescription (authorized doctor)
    const clinicalRouteParams = {
      medicalRecordId: 'mr-001',
      assignedDoctorId: 'doc-1',
    };
    const clinicalNav = { navigate: jest.fn(), goBack: jest.fn() };

    const labReqView = await renderWithProviders(
      <LabRequestScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'LabRequest',
            name: 'LabRequest',
            params: clinicalRouteParams,
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.changeText(
      await labReqView.findByTestId('lab-item-test-name-0'),
      'CRP định lượng',
    );
    await fireEvent.press(labReqView.getByTestId('lab-request-submit'));
    expect(
      await labReqView.findByTestId('lab-request-success-banner'),
    ).toBeTruthy();

    const labResView = await renderWithProviders(
      <LabResultEntryScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'LabResultEntry',
            name: 'LabResultEntry',
            params: clinicalRouteParams,
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    const resultInput = await labResView.findByTestId(
      'lab-result-value-input-lab-item-2',
    );
    await fireEvent.changeText(resultInput, '6.2 K/uL');
    await fireEvent.press(labResView.getByTestId('lab-result-save-lab-item-2'));
    expect(
      await labResView.findByTestId('lab-result-success-banner'),
    ).toBeTruthy();

    const rxView = await renderWithProviders(
      <PrescriptionScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'Prescription',
            name: 'Prescription',
            params: clinicalRouteParams,
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.changeText(
      await rxView.findByTestId('rx-item-medicine-name-0'),
      'Fexofenadine 180mg',
    );
    await fireEvent.changeText(
      rxView.getByTestId('rx-item-dosage-0'),
      '1 viên',
    );
    await fireEvent.changeText(
      rxView.getByTestId('rx-item-frequency-0'),
      '1 lần/ngày',
    );
    await fireEvent.changeText(
      rxView.getByTestId('rx-item-duration-0'),
      '10 ngày',
    );
    await fireEvent.press(rxView.getByTestId('prescription-submit'));
    expect(
      await rxView.findByTestId('prescription-success-banner'),
    ).toBeTruthy();

    // 3. Unauthorized doctor guard check on mr-002 (assigned to doc-2)
    const unauthorizedRxView = await renderWithProviders(
      <PrescriptionScreen
        navigation={clinicalNav as never}
        route={
          {
            key: 'Prescription',
            name: 'Prescription',
            params: {
              medicalRecordId: 'mr-002',
              assignedDoctorId: 'doc-2',
            },
          } as never
        }
      />,
      trackClient(createTestQueryClient()),
    );
    expect(
      await unauthorizedRxView.findByTestId('prescription-unauthorized-banner'),
    ).toBeTruthy();

    await searchView.unmount();
    await createView.unmount();
    await labReqView.unmount();
    await labResView.unmount();
    await rxView.unmount();
    await unauthorizedRxView.unmount();
  });
});
