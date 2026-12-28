import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { AiPredictPort } from '../../src/contracts/lesion.contract';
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
import {
  getMockAnswerImageStore,
  resetDynamicFormMocks,
} from '../../src/features/dynamic-form/api/templateMock';
import { clearTemplateMmkvCache } from '../../src/features/dynamic-form/hooks/useTemplateCache';
import { resetMockLesionState } from '../../src/features/lesion/api/lesionMock';
import * as lesionRepository from '../../src/features/lesion/api/lesionRepository';
import { LesionEpisodeFormScreen } from '../../src/features/lesion/screens/LesionEpisodeFormScreen';
import { LesionLocationScreen } from '../../src/features/lesion/screens/LesionLocationScreen';
import { LesionPhotoScreen } from '../../src/features/lesion/screens/LesionPhotoScreen';
import { clearMediaMockStore } from '../../src/features/media/api/mediaMock';
import { mediaRepository } from '../../src/features/media/api/mediaRepository';
import { resetPatientRecordMockStore } from '../../src/features/medical-record/api/patientRecordMock';
import { patientRecordRepository } from '../../src/features/medical-record/api/patientRecordRepository';
import { clearPatientRecordMmkvCache } from '../../src/features/medical-record/hooks/usePatientRecordCache';
import {
  ClassifyStartScreen,
  type ClassifyStartScreenProps,
} from '../../src/features/medical-record/screens/ClassifyStartScreen';
import {
  CreateMedicalRecordScreen,
  type CreateMedicalRecordScreenProps,
} from '../../src/features/medical-record/screens/CreateMedicalRecordScreen';
import {
  AllergyTriggerScreeningScreen,
  type AllergyTriggerScreeningScreenProps,
} from '../../src/features/patient-screening/screens/AllergyTriggerScreeningScreen';
import {
  ChronicSubgroupGuidanceScreen,
  type ChronicSubgroupGuidanceScreenProps,
} from '../../src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen';
import {
  PhotoComparisonScreeningScreen,
  type PhotoComparisonScreeningScreenProps,
} from '../../src/features/patient-screening/screens/PhotoComparisonScreeningScreen';
import {
  RiskWarningScreeningScreen,
  type RiskWarningScreeningScreenProps,
} from '../../src/features/patient-screening/screens/RiskWarningScreeningScreen';
import { loadScreeningDraft } from '../../src/features/patient-screening/storage/screeningDraftStore';
import {
  MedicalRecordDetailScreen,
  type MedicalRecordDetailScreenProps,
} from '../../src/features/medical-record/screens/MedicalRecordDetailScreen';
import {
  MedicalRecordHistoryScreen,
  type MedicalRecordHistoryScreenProps,
} from '../../src/features/medical-record/screens/MedicalRecordHistoryScreen';
import {
  PatientLabResultScreen,
  type PatientLabResultScreenProps,
} from '../../src/features/medical-record/screens/PatientLabResultScreen';
import {
  PatientPrescriptionScreen,
  type PatientPrescriptionScreenProps,
} from '../../src/features/medical-record/screens/PatientPrescriptionScreen';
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
import { submitUas7DailyScore } from '../../src/features/uas7/api/uas7Repository';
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
        networkMode: 'online',
      },
    },
  });
}

async function renderWithProviders(
  ui: React.ReactElement,
  client: QueryClient,
) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <ThemeProvider>
        <QueryClientProvider client={client}>{ui}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

async function isolatePatientTestState(): Promise<void> {
  jest.useRealTimers();
  onlineManager.setOnline(true);

  await useSessionStore.getState().clearSessionAndSensitiveCache();
  await clearToken();
  clearMedicalCache();
  clearPatientRecordMmkvCache();
  clearTemplateMmkvCache();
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
  resetMockLesionState();
  resetPatientRecordMockStore();
  resetMockNotificationsState();
  jest.restoreAllMocks();
}

describe('Patient End-to-End Integration Flow A1-A4 + Offline + Deep-link (EPIC-12b2)', () => {
  const activeClients: QueryClient[] = [];

  const trackClient = (client: QueryClient): QueryClient => {
    activeClients.push(client);
    return client;
  };

  beforeEach(async () => {
    await isolatePatientTestState();
  });

  afterEach(async () => {
    cleanup();
    while (activeClients.length > 0) {
      activeClients.pop()?.clear();
    }
    await isolatePatientTestState();
  });

  it('A1: logs in as PATIENT, persists Keychain & encrypted MMKV, updates Profile, and cleans up on logout', async () => {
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
    await fireEvent.changeText(fullNameInput, 'Nguyễn Thị Minh');
    await fireEvent.press(profileView.getByTestId('profile-career-chip-4'));
    await fireEvent.press(profileView.getByTestId('profile-save-button'));

    expect(await profileView.findByTestId('profile-save-success')).toBeTruthy();
    expect((await getMockProfile()).fullName).toBe('Nguyễn Thị Minh');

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

  it('A2: classifies symptoms, fills branching Dynamic Form with trigger_image_upload, and submits medrec03', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-a2',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
    });

    const classifyNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as ClassifyStartScreenProps['navigation'];
    const classifyRoute: ClassifyStartScreenProps['route'] = {
      key: 'ClassifyStart-1',
      name: 'ClassifyStart',
      params: undefined,
    };

    const classifyView = await renderWithProviders(
      <ClassifyStartScreen navigation={classifyNav} route={classifyRoute} />,
      trackClient(createTestQueryClient()),
    );

    // Advance 2.1 -> 2.2 -> 2.3
    await fireEvent.press(
      classifyView.getByTestId('patient-classify-start-screen-primary-btn'),
    );
    await fireEvent.press(
      classifyView.getByTestId('patient-classify-start-screen-primary-btn'),
    );

    await fireEvent.press(
      await classifyView.findByTestId('classify-option-opt-cq-3'),
    );
    await fireEvent.press(
      classifyView.getByTestId('patient-classify-start-screen-primary-btn'),
    );

    await waitFor(() => {
      expect(classifyNav.navigate).toHaveBeenCalledWith(
        'PhotoComparisonScreening',
        {
          templateId: 'tmpl-urticaria-v1',
          branchType: 'chronic',
        },
      );
    });
    expect(loadScreeningDraft('pat-1')).toEqual(
      expect.objectContaining({
        templateId: 'tmpl-urticaria-v1',
        branchType: 'chronic',
      }),
    );
    await classifyView.unmount();

    const photoNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as PhotoComparisonScreeningScreenProps['navigation'];
    const photoRoute: PhotoComparisonScreeningScreenProps['route'] = {
      key: 'PhotoComparisonScreening-1',
      name: 'PhotoComparisonScreening',
      params: { templateId: 'tmpl-urticaria-v1', branchType: 'chronic' },
    };
    const photoView = await renderWithProviders(
      <PhotoComparisonScreeningScreen
        navigation={photoNav}
        route={photoRoute}
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.press(
      await photoView.findByTestId('photo-outcome-unchanged'),
    );
    await fireEvent.press(
      await photoView.findByTestId('photo-comparison-continue-btn'),
    );
    await waitFor(() => {
      expect(photoNav.navigate).toHaveBeenCalledWith(
        'AllergyTriggerScreening',
        {
          templateId: 'tmpl-urticaria-v1',
          branchType: 'chronic',
        },
      );
    });
    await photoView.unmount();

    const allergyNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as AllergyTriggerScreeningScreenProps['navigation'];
    const allergyRoute: AllergyTriggerScreeningScreenProps['route'] = {
      key: 'AllergyTriggerScreening-1',
      name: 'AllergyTriggerScreening',
      params: { templateId: 'tmpl-urticaria-v1', branchType: 'chronic' },
    };
    const allergyView = await renderWithProviders(
      <AllergyTriggerScreeningScreen
        navigation={allergyNav}
        route={allergyRoute}
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.press(
      await allergyView.findByTestId('allergy-screening-continue-btn'),
    );
    await waitFor(() => {
      expect(allergyNav.navigate).toHaveBeenCalledWith('RiskWarningScreening', {
        templateId: 'tmpl-urticaria-v1',
        branchType: 'chronic',
      });
    });
    await allergyView.unmount();

    const riskNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as RiskWarningScreeningScreenProps['navigation'];
    const riskRoute: RiskWarningScreeningScreenProps['route'] = {
      key: 'RiskWarningScreening-1',
      name: 'RiskWarningScreening',
      params: { templateId: 'tmpl-urticaria-v1', branchType: 'chronic' },
    };
    const riskView = await renderWithProviders(
      <RiskWarningScreeningScreen navigation={riskNav} route={riskRoute} />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.press(
      await riskView.findByTestId('risk-warning-continue-button'),
    );
    await waitFor(() => {
      expect(riskNav.navigate).toHaveBeenCalledWith('ChronicSubgroupGuidance', {
        templateId: 'tmpl-urticaria-v1',
      });
    });
    await riskView.unmount();

    const guidanceNav = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as ChronicSubgroupGuidanceScreenProps['navigation'];
    const guidanceRoute: ChronicSubgroupGuidanceScreenProps['route'] = {
      key: 'ChronicSubgroupGuidance-1',
      name: 'ChronicSubgroupGuidance',
      params: { templateId: 'tmpl-urticaria-v1' },
    };
    const guidanceView = await renderWithProviders(
      <ChronicSubgroupGuidanceScreen
        navigation={guidanceNav}
        route={guidanceRoute}
      />,
      trackClient(createTestQueryClient()),
    );
    await fireEvent.press(
      await guidanceView.findByTestId('chronic-start-questionnaire-btn'),
    );
    await waitFor(() => {
      expect(guidanceNav.navigate).toHaveBeenCalledWith('ChronicUas7Day1', {
        templateId: 'tmpl-urticaria-v1',
      });
    });
    await guidanceView.unmount();

    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/patient-rash-trigger.jpg',
          fileName: 'patient-rash-trigger.jpg',
          type: 'image/jpeg',
          fileSize: 24500,
        },
      ],
    });

    const createSpy = jest.spyOn(
      patientRecordRepository,
      'createMedicalRecord',
    );
    const createNav = {
      navigate: jest.fn(),
      replace: jest.fn(),
      reset: jest.fn(),
      goBack: jest.fn(),
    } as unknown as CreateMedicalRecordScreenProps['navigation'];
    const createRoute: CreateMedicalRecordScreenProps['route'] = {
      key: 'CreateMedicalRecord-1',
      name: 'CreateMedicalRecord',
      params: { templateId: 'tmpl-urticaria-v1' },
    };

    const createView = await renderWithProviders(
      <CreateMedicalRecordScreen navigation={createNav} route={createRoute} />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.changeText(
      await createView.findByTestId('question-input-q-onset-date'),
      '2026-11-25',
    );
    await fireEvent.changeText(
      createView.getByTestId('question-input-q-itch-days'),
      '5',
    );

    await fireEvent.press(
      createView.getByTestId('question-q-has-rash-option-yes'),
    );
    expect(
      await createView.findByTestId('question-card-q-rash-severity'),
    ).toBeTruthy();
    expect(
      createView.getByTestId('question-trigger-hint-q-has-rash'),
    ).toBeTruthy();

    await fireEvent.press(createView.getByTestId('media-picker-library-btn'));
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

    await fireEvent.press(
      createView.getByTestId('question-q-rash-severity-option-severe'),
    );
    await fireEvent.changeText(
      await createView.findByTestId('question-input-q-rash-note'),
      'Nổi sẩn vùng cánh tay',
    );

    await fireEvent.press(createView.getByTestId('dynamic-form-next-btn'));
    await waitFor(() => {
      expect(createView.getByTestId('dynamic-form-submit-btn')).toBeTruthy();
    });

    await fireEvent.press(createView.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    const payload = createSpy.mock.calls[0][0];
    expect(payload.status).toBe('pending');
    expect(payload.template_id).toBe('tmpl-urticaria-v1');
    expect(payload.answers.some(a => a.question_id === 'q-has-rash')).toBe(
      true,
    );
    expect(payload.answers.some(a => a.question_id === 'q-rash-note')).toBe(
      true,
    );
    expect(createNav.reset).toHaveBeenCalledWith({
      index: 1,
      routes: [
        { name: 'MedicalRecordHistory' },
        {
          name: 'MedicalRecordDetail',
          params: expect.objectContaining({
            medicalRecordId: expect.any(String),
          }),
        },
      ],
    });

    await createView.unmount();
  });

  it('Offline Read-only: reads cached history from MMKV without network and blocks write actions', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-offline',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
    });

    const historyNav = {
      navigate: jest.fn(),
    } as unknown as MedicalRecordHistoryScreenProps['navigation'];
    const historyRoute: MedicalRecordHistoryScreenProps['route'] = {
      key: 'MedicalRecordHistory-1',
      name: 'MedicalRecordHistory',
      params: undefined,
    };

    const onlineView = await renderWithProviders(
      <MedicalRecordHistoryScreen
        navigation={historyNav}
        route={historyRoute}
      />,
      trackClient(createTestQueryClient()),
    );
    expect(
      await onlineView.findByTestId('history-record-card-mr-001'),
    ).toBeTruthy();
    await onlineView.unmount();

    await act(async () => {
      onlineManager.setOnline(false);
    });

    const listSpy = jest.spyOn(patientRecordRepository, 'getMyMedicalRecords');
    const offlineHistoryView = await renderWithProviders(
      <MedicalRecordHistoryScreen
        navigation={historyNav}
        route={historyRoute}
      />,
      trackClient(createTestQueryClient()),
    );

    expect(
      await offlineHistoryView.findByTestId('offline-banner'),
    ).toBeTruthy();
    expect(
      offlineHistoryView.getByTestId('history-record-card-mr-001'),
    ).toBeTruthy();
    expect(listSpy).not.toHaveBeenCalled();

    const uas7OfflineView = await renderWithProviders(
      <Uas7DailyScoreScreen onNavigateHistory={jest.fn()} useMock />,
      trackClient(createTestQueryClient()),
    );

    expect(
      await uas7OfflineView.findByTestId('uas7-offline-submit-notice'),
    ).toBeTruthy();
    expect(
      uas7OfflineView.getByTestId('uas7-submit-button').props.accessibilityState
        ?.disabled,
    ).toBe(true);

    await offlineHistoryView.unmount();
    await uas7OfflineView.unmount();
  });

  it('A4: submits UAS7 daily score (HSS7/ISS7) and enforces duplicate 1010 guard', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-uas7',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
    });

    const view = await renderWithProviders(
      <Uas7DailyScoreScreen onNavigateHistory={jest.fn()} useMock />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.press(await view.findByTestId('uas7-hss7-option-3'));
    await fireEvent.press(view.getByTestId('uas7-iss7-option-2'));
    await fireEvent.changeText(
      view.getByTestId('uas7-note-input'),
      'Ngứa nhiều về đêm',
    );
    await fireEvent.press(view.getByTestId('uas7-submit-button'));

    expect(await view.findByTestId('uas7-submit-success')).toBeTruthy();
    expect(await view.findByTestId('uas7-duplicate-banner')).toBeTruthy();
    expect(
      view.getByTestId('uas7-submit-button').props.accessibilityState?.disabled,
    ).toBe(true);

    const todayDate = new Date().toISOString().slice(0, 10);
    await expect(
      submitUas7DailyScore(
        {
          medical_record_id: 'mr-active-001',
          score_date: todayDate,
          hss7: 1,
          iss7: 1,
          note: 'Thử nộp trùng',
        },
        { useMock: true },
      ),
    ).rejects.toMatchObject({
      code: '1005',
    });

    await view.unmount();
  });

  it('A3: records 3-level Lesion (Episode -> Body Map Location -> Photo) with AI Predict fallback on LesionPhotoScreen', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-a3',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
    });

    const onEpisodeSuccess = jest.fn();
    const episodeView = await renderWithProviders(
      <LesionEpisodeFormScreen
        medicalRecordId="mr-active-001"
        onSuccess={onEpisodeSuccess}
      />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.changeText(
      await episodeView.findByTestId('lesion-episode-name-input'),
      'Đợt bùng phát buổi sáng',
    );
    await fireEvent.press(
      episodeView.getByTestId('lesion-context-tag-Sau ăn hải sản'),
    );
    await fireEvent.changeText(
      episodeView.getByTestId('lesion-episode-medication-name-input'),
      'Cetirizine 10mg',
    );
    await fireEvent.changeText(
      episodeView.getByTestId('lesion-episode-medication-ago-input'),
      '2',
    );
    await fireEvent.press(episodeView.getByTestId('lesion-episode-submit-btn'));

    await waitFor(() => {
      expect(onEpisodeSuccess).toHaveBeenCalledWith(expect.any(String));
    });
    const createdEpisodeId = onEpisodeSuccess.mock.calls[0][0] as string;
    await episodeView.unmount();

    const onNavigatePhoto = jest.fn();
    const locationView = await renderWithProviders(
      <LesionLocationScreen
        episodeId={createdEpisodeId}
        onNavigatePhoto={onNavigatePhoto}
      />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.press(
      await locationView.findByTestId('bodymap-region-left_arm'),
    );
    await fireEvent.changeText(
      locationView.getByTestId('lesion-location-description-input'),
      'Cẳng tay trái',
    );
    await fireEvent.press(
      locationView.getByTestId('lesion-location-create-btn'),
    );

    await waitFor(() => {
      expect(onNavigatePhoto).toHaveBeenCalledWith({
        locationId: expect.any(String),
        episodeId: createdEpisodeId,
      });
    });
    const createdLocationId = (
      onNavigatePhoto.mock.calls[0][0] as { locationId: string }
    ).locationId;
    await locationView.unmount();

    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/lesion-arm.jpg',
          fileName: 'lesion-arm.jpg',
          type: 'image/jpeg',
          fileSize: 110000,
        },
      ],
    });

    const createPhotoSpy = jest.spyOn(lesionRepository, 'createLesionPhoto');
    const failingAiPort: AiPredictPort = {
      predict: jest.fn().mockRejectedValue(new Error('AI service timeout')),
    };

    const photoView = await renderWithProviders(
      <LesionPhotoScreen
        locationId={createdLocationId}
        aiPredictPort={failingAiPort}
      />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.press(
      await photoView.findByTestId('media-picker-library-btn'),
    );
    await fireEvent.press(
      await photoView.findByTestId('lesion-photo-ai-predict-btn'),
    );

    await waitFor(() => {
      expect(photoView.getByTestId('lesion-photo-ai-status')).toHaveTextContent(
        /AI tạm thời không phản hồi/i,
      );
    });

    await fireEvent.changeText(
      photoView.getByTestId('lesion-photo-hives-input'),
      '15',
    );
    await fireEvent.press(photoView.getByTestId('lesion-photo-submit-btn'));

    await waitFor(() => {
      expect(createPhotoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          location_id: createdLocationId,
          hives_count: 15,
        }),
      );
      expect(photoView.getByText(/Sẩn phù: 15/)).toBeTruthy();
    });

    await photoView.unmount();
  });

  it('A2 Clinical Read: views Medical Record detail, Lab Results (lab02), and Prescription', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-clinical',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
    });

    const detailNav = {
      navigate: jest.fn(),
    } as unknown as MedicalRecordDetailScreenProps['navigation'];
    const detailView = await renderWithProviders(
      <MedicalRecordDetailScreen
        navigation={detailNav}
        route={{
          key: 'Detail-mr-001',
          name: 'MedicalRecordDetail',
          params: { medicalRecordId: 'mr-001' },
        }}
      />,
      trackClient(createTestQueryClient()),
    );

    await fireEvent.press(await detailView.findByTestId('detail-view-lab-btn'));
    expect(detailNav.navigate).toHaveBeenCalledWith('PatientLabResult', {
      medicalRecordId: 'mr-001',
    });

    await fireEvent.press(
      detailView.getByTestId('detail-view-prescription-btn'),
    );
    expect(detailNav.navigate).toHaveBeenCalledWith('PatientPrescription', {
      medicalRecordId: 'mr-001',
    });
    await detailView.unmount();

    const labView = await renderWithProviders(
      <PatientLabResultScreen
        navigation={{} as PatientLabResultScreenProps['navigation']}
        route={{
          key: 'Lab-mr-001',
          name: 'PatientLabResult',
          params: { medicalRecordId: 'mr-001' },
        }}
      />,
      trackClient(createTestQueryClient()),
    );

    expect(await labView.findByTestId('lab-item-lab-item-1')).toBeTruthy();
    expect(labView.getByText('Đã có kết quả')).toBeTruthy();
    expect(labView.getByText('Đang chờ kết quả')).toBeTruthy();
    expect(labView.getByText('Kết quả: 245 IU/mL')).toBeTruthy();
    await labView.unmount();

    const rxView = await renderWithProviders(
      <PatientPrescriptionScreen
        navigation={{} as PatientPrescriptionScreenProps['navigation']}
        route={{
          key: 'Rx-mr-001',
          name: 'PatientPrescription',
          params: { medicalRecordId: 'mr-001' },
        }}
      />,
      trackClient(createTestQueryClient()),
    );

    expect(await rxView.findByTestId('prescription-card-rx-1')).toBeTruthy();
    expect(rxView.getByTestId('prescription-note-rx-1')).toBeTruthy();
    expect(rxView.getByText(/Cetirizine 10mg/)).toBeTruthy();
    await rxView.unmount();
  });

  it('Deep-link & Notification Inbox: tapping patient notification opens target screen and blocks cross-role doctor target', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-patient-deeplink',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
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

    const labNotif = await notifView.findByTestId('notification-item-notif-1');
    await fireEvent.press(labNotif);

    await waitFor(() => {
      expect(root.getByTestId('patient-lab-result-screen')).toBeTruthy();
    });

    const uas7Notif = await notifView.findByTestId('notification-item-notif-3');
    await fireEvent.press(uas7Notif);

    await waitFor(() => {
      expect(root.getByTestId('uas7-daily-score-screen')).toBeTruthy();
    });

    const denied = deepLinkRouter.open({
      type: 'appointment',
      referenceId: 'doctor_case:mr-001',
    });
    expect(denied).toMatchObject({
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
    });

    await notifView.unmount();
    await root.unmount();
  });
});
