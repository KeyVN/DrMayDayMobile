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
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '../../../src/core/api/apiClient';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetDynamicFormMocks } from '../../../src/features/dynamic-form/api/templateMock';
import { saveFormDraft } from '../../../src/features/dynamic-form/storage/formDraftStore';
import {
  clearTemplateMmkvCache,
  saveTemplateToMmkvCache,
} from '../../../src/features/dynamic-form/hooks/useTemplateCache';
import { templateRepository } from '../../../src/features/dynamic-form/api/templateRepository';
import { resetPatientRecordMockStore } from '../../../src/features/medical-record/api/patientRecordMock';
import { patientRecordRepository } from '../../../src/features/medical-record/api/patientRecordRepository';
import { clearPatientRecordMmkvCache } from '../../../src/features/medical-record/hooks/usePatientRecordCache';
import { PatientRecordNavigator } from '../../../src/features/medical-record/navigation/PatientRecordNavigator';
import {
  ClassifyStartScreen,
  type ClassifyStartScreenProps,
} from '../../../src/features/medical-record/screens/ClassifyStartScreen';
import {
  CreateMedicalRecordScreen,
  type CreateMedicalRecordScreenProps,
} from '../../../src/features/medical-record/screens/CreateMedicalRecordScreen';
import {
  MedicalRecordDetailScreen,
  type MedicalRecordDetailScreenProps,
} from '../../../src/features/medical-record/screens/MedicalRecordDetailScreen';
import {
  MedicalRecordHistoryScreen,
  type MedicalRecordHistoryScreenProps,
} from '../../../src/features/medical-record/screens/MedicalRecordHistoryScreen';
import {
  PatientLabResultScreen,
  type PatientLabResultScreenProps,
} from '../../../src/features/medical-record/screens/PatientLabResultScreen';
import {
  PatientPrescriptionScreen,
  type PatientPrescriptionScreenProps,
} from '../../../src/features/medical-record/screens/PatientPrescriptionScreen';

const initialMetrics = {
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

function wrapWithProviders(
  ui: React.ReactElement,
  queryClient: QueryClient,
): React.ReactElement {
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Patient Medical Record Screens (EPIC-06)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv?.();
    const keychain = require('react-native-keychain');
    keychain.__resetMockKeychain?.();

    clearMedicalCache();
    clearPatientRecordMmkvCache();
    clearTemplateMmkvCache();
    resetDynamicFormMocks();
    resetPatientRecordMockStore();
    onlineManager.setOnline(true);
    queryClient = createTestQueryClient();
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'PATIENT',
      user: { id: 'pat-1', role: 'PATIENT', fullName: 'Nguyễn Thị Minh' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    clearMedicalCache();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('ClassifyStartScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as ClassifyStartScreenProps['navigation'];

    const route: ClassifyStartScreenProps['route'] = {
      key: 'ClassifyStart-1',
      name: 'ClassifyStart',
      params: undefined,
    };

    it('loads classify questions, validates selection, and navigates to CreateMedicalRecord', async () => {
      await render(
        wrapWithProviders(
          <ClassifyStartScreen navigation={mockNavigation} route={route} />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('classify-option-opt-cq-1')).toBeTruthy();
      });

      // Missing answer triggers validation error
      await fireEvent.press(screen.getByTestId('classify-continue-btn'));
      expect(screen.getByTestId('classify-error-banner')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('classify-option-opt-cq-1'));
      await fireEvent.press(screen.getByTestId('classify-option-opt-cq-3'));
      await fireEvent.press(screen.getByTestId('classify-continue-btn'));

      await waitFor(() => {
        expect(mockNavigation.navigate).toHaveBeenCalledWith(
          'CreateMedicalRecord',
          { templateId: 'tmpl-urticaria-v1' },
        );
      });
    });
  });

  describe('CreateMedicalRecordScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
      replace: jest.fn(),
      goBack: jest.fn(),
    } as unknown as CreateMedicalRecordScreenProps['navigation'];

    const route: CreateMedicalRecordScreenProps['route'] = {
      key: 'CreateMedicalRecord-1',
      name: 'CreateMedicalRecord',
      params: { templateId: 'tmpl-urticaria-v1' },
    };

    it('strips hidden child answers on submit (medrec03) and blocks submit when offline', async () => {
      const createSpy = jest.spyOn(
        patientRecordRepository,
        'createMedicalRecord',
      );

      await render(
        wrapWithProviders(
          <CreateMedicalRecordScreen
            navigation={mockNavigation}
            route={route}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-wizard')).toBeTruthy();
      });

      // Fill required fields in patient section
      await fireEvent.changeText(
        screen.getByTestId('question-input-q-onset-date'),
        '2026-11-20',
      );
      await fireEvent.changeText(
        screen.getByTestId('question-input-q-itch-days'),
        '4',
      );

      // Select 'yes' -> reveals child question q-rash-severity, then 'severe' -> reveals q-rash-note
      await fireEvent.press(
        screen.getByTestId('question-q-has-rash-option-yes'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('question-q-rash-severity-option-severe'),
        ).toBeTruthy();
      });
      await fireEvent.press(
        screen.getByTestId('question-q-rash-severity-option-severe'),
      );
      await waitFor(() => {
        expect(screen.getByTestId('question-input-q-rash-note')).toBeTruthy();
      });
      await fireEvent.changeText(
        screen.getByTestId('question-input-q-rash-note'),
        'Lan ra hai cánh tay',
      );

      // Switch back to 'no' -> child questions hidden and stripped from medrec03 payload
      await fireEvent.press(
        screen.getByTestId('question-q-has-rash-option-no'),
      );
      await waitFor(() => {
        expect(screen.queryByTestId('question-input-q-rash-note')).toBeNull();
      });

      // Step 2 (patdoc section)
      await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-submit-btn')).toBeTruthy();
      });

      // Verify offline disables submit button & shows OfflineBanner
      await act(async () => {
        onlineManager.setOnline(false);
      });
      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-offline-banner')).toBeTruthy();
        expect(
          screen.getByTestId('dynamic-form-submit-btn').props.accessibilityState
            ?.disabled,
        ).toBe(true);
      });

      // Back online -> submit
      await act(async () => {
        onlineManager.setOnline(true);
      });
      await waitFor(() => {
        expect(
          screen.getByTestId('dynamic-form-submit-btn').props.accessibilityState
            ?.disabled,
        ).toBe(false);
      });

      await fireEvent.press(screen.getByTestId('dynamic-form-submit-btn'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledTimes(1);
      });

      const payload = createSpy.mock.calls[0][0];
      expect(payload.status).toBe('pending');
      expect(
        payload.answers.find(a => a.question_id === 'q-rash-note'),
      ).toBeUndefined();
      expect(
        payload.answers.find(a => a.question_id === 'q-rash-severity'),
      ).toBeUndefined();
      expect(mockNavigation.replace).toHaveBeenCalledWith(
        'MedicalRecordDetail',
        expect.objectContaining({ medicalRecordId: expect.any(String) }),
      );
    });

    it('synchronously restores MMKV draft when selecting an already-cached template via TemplatePickerView', async () => {
      const cachedTemplate = await templateRepository.getTemplateById(
        'tmpl-urticaria-v1',
      );
      saveTemplateToMmkvCache(cachedTemplate);
      saveFormDraft({
        userId: 'pat-1',
        templateId: 'tmpl-urticaria-v1',
        currentStep: 0,
        answers: {
          'q-itch-days': {
            question_id: 'q-itch-days',
            answer_text: '9',
            answer_value: '9',
          },
        },
      });

      const pickerRoute: CreateMedicalRecordScreenProps['route'] = {
        key: 'CreateMedicalRecord-picker',
        name: 'CreateMedicalRecord',
        params: undefined,
      };

      await render(
        wrapWithProviders(
          <CreateMedicalRecordScreen
            navigation={mockNavigation}
            route={pickerRoute}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(
          screen.getByTestId('template-option-tmpl-urticaria-v1'),
        ).toBeTruthy();
      });

      await fireEvent.press(
        screen.getByTestId('template-option-tmpl-urticaria-v1'),
      );

      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-wizard')).toBeTruthy();
        expect(
          screen.getByTestId('question-input-q-itch-days').props.value,
        ).toBe('9');
      });
    });
  });

  describe('MedicalRecordHistoryScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
    } as unknown as MedicalRecordHistoryScreenProps['navigation'];

    const route: MedicalRecordHistoryScreenProps['route'] = {
      key: 'MedicalRecordHistory-1',
      name: 'MedicalRecordHistory',
      params: undefined,
    };

    it('renders records, filters by status, and reads from MMKV cache when offline with OfflineBanner', async () => {
      const view1 = await render(
        wrapWithProviders(
          <MedicalRecordHistoryScreen
            navigation={mockNavigation}
            route={route}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('history-record-card-mr-001')).toBeTruthy();
        expect(screen.getByTestId('history-record-card-mr-002')).toBeTruthy();
        expect(
          screen.getByTestId('history-record-card-mr-001-follow-up'),
        ).toBeTruthy();
        expect(screen.getByText('Hẹn tái khám: 28/12/2026')).toBeTruthy();
      });

      // Filter by completed
      await fireEvent.press(screen.getByTestId('history-filter-completed'));
      await waitFor(() => {
        expect(screen.getByTestId('history-record-card-mr-002')).toBeTruthy();
        expect(screen.queryByTestId('history-record-card-mr-001')).toBeNull();
      });

      await view1.unmount();

      // Offline with fresh QueryClient -> reads MMKV cache without network call
      onlineManager.setOnline(false);
      const listSpy = jest.spyOn(
        patientRecordRepository,
        'getMyMedicalRecords',
      );
      const freshClient = createTestQueryClient();

      await render(
        wrapWithProviders(
          <MedicalRecordHistoryScreen
            navigation={mockNavigation}
            route={route}
          />,
          freshClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('offline-banner')).toBeTruthy();
        expect(screen.getByTestId('history-record-card-mr-001')).toBeTruthy();
      });
      expect(listSpy).not.toHaveBeenCalled();
      freshClient.clear();
    });
  });

  describe('MedicalRecordDetailScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
    } as unknown as MedicalRecordDetailScreenProps['navigation'];

    it('allows editing active record (medrec10) and navigates to Lab/Prescription', async () => {
      const upsertSpy = jest.spyOn(
        patientRecordRepository,
        'upsertMedicalRecordAnswers',
      );
      const route: MedicalRecordDetailScreenProps['route'] = {
        key: 'Detail-1',
        name: 'MedicalRecordDetail',
        params: { medicalRecordId: 'mr-001' },
      };

      await render(
        wrapWithProviders(
          <MedicalRecordDetailScreen
            navigation={mockNavigation}
            route={route}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('detail-summary-card')).toBeTruthy();
        expect(screen.getByTestId('detail-follow-up-card')).toBeTruthy();
        expect(screen.getByText('28/12/2026')).toBeTruthy();
        expect(screen.getByText('Lần khám thứ 2')).toBeTruthy();
        expect(
          screen.getByText('Tái khám đánh giá UAS7 sau 14 ngày'),
        ).toBeTruthy();
        expect(screen.getByTestId('detail-previsit-report-btn')).toBeTruthy();
        expect(screen.getByTestId('dynamic-form-wizard')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('detail-previsit-report-btn'));
      expect(mockNavigation.navigate).toHaveBeenCalledWith('PreVisitReport', {
        examId: 'exam-101',
        medicalRecordId: 'mr-001',
        followUpDate: '2026-12-28',
      });

      await fireEvent.press(screen.getByTestId('detail-view-lab-btn'));
      expect(mockNavigation.navigate).toHaveBeenCalledWith('PatientLabResult', {
        medicalRecordId: 'mr-001',
      });

      await fireEvent.press(screen.getByTestId('detail-view-prescription-btn'));
      expect(mockNavigation.navigate).toHaveBeenCalledWith(
        'PatientPrescription',
        { medicalRecordId: 'mr-001' },
      );

      // Update answer on active record
      await fireEvent.changeText(
        screen.getByTestId('question-input-q-itch-days'),
        '15',
      );
      await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-submit-btn')).toBeTruthy();
      });
      await fireEvent.press(screen.getByTestId('dynamic-form-submit-btn'));

      await waitFor(() => {
        expect(upsertSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('detail-success-banner')).toBeTruthy();
      });
    });

    it('locks editing on completed record and handles 1005 error clearly', async () => {
      const route: MedicalRecordDetailScreenProps['route'] = {
        key: 'Detail-2',
        name: 'MedicalRecordDetail',
        params: { medicalRecordId: 'mr-002' },
      };

      await render(
        wrapWithProviders(
          <MedicalRecordDetailScreen
            navigation={mockNavigation}
            route={route}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('detail-locked-banner')).toBeTruthy();
      });

      // Also verify 1005 error handling if an active record becomes completed on server
      jest
        .spyOn(patientRecordRepository, 'upsertMedicalRecordAnswers')
        .mockRejectedValueOnce(
          new ApiError('Conflict', { code: '1005', status: 409 }),
        );

      const activeRoute: MedicalRecordDetailScreenProps['route'] = {
        key: 'Detail-1b',
        name: 'MedicalRecordDetail',
        params: { medicalRecordId: 'mr-001' },
      };

      const freshClient = createTestQueryClient();
      await render(
        wrapWithProviders(
          <MedicalRecordDetailScreen
            navigation={mockNavigation}
            route={activeRoute}
          />,
          freshClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-next-btn')).toBeTruthy();
      });
      await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-submit-btn')).toBeTruthy();
      });
      await fireEvent.press(screen.getByTestId('dynamic-form-submit-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('detail-error-banner')).toBeTruthy();
        expect(screen.getByText(/Mã 1005/)).toBeTruthy();
      });
      freshClient.clear();
    });
  });

  describe('PatientLabResultScreen & PatientPrescriptionScreen', () => {
    it('distinguishes completed vs pending lab items (empty result_id)', async () => {
      const route: PatientLabResultScreenProps['route'] = {
        key: 'Lab-1',
        name: 'PatientLabResult',
        params: { medicalRecordId: 'mr-001' },
      };
      const mockNavigation =
        {} as unknown as PatientLabResultScreenProps['navigation'];

      await render(
        wrapWithProviders(
          <PatientLabResultScreen navigation={mockNavigation} route={route} />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('lab-item-lab-item-1')).toBeTruthy();
        expect(screen.getByTestId('lab-item-lab-item-2')).toBeTruthy();
      });

      expect(screen.getByText('Đã có kết quả')).toBeTruthy();
      expect(screen.getByText('Đang chờ kết quả')).toBeTruthy();
      expect(screen.getByText('Kết quả: 245 IU/mL')).toBeTruthy();
    });

    it('renders electronic prescription note and items[]', async () => {
      const route: PatientPrescriptionScreenProps['route'] = {
        key: 'Rx-1',
        name: 'PatientPrescription',
        params: { medicalRecordId: 'mr-001' },
      };
      const mockNavigation =
        {} as unknown as PatientPrescriptionScreenProps['navigation'];

      await render(
        wrapWithProviders(
          <PatientPrescriptionScreen
            navigation={mockNavigation}
            route={route}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('prescription-card-rx-1')).toBeTruthy();
      });

      expect(screen.getByTestId('prescription-note-rx-1')).toBeTruthy();
      expect(screen.getByText(/Cetirizine 10mg/)).toBeTruthy();
      expect(
        screen.getByText(
          /Liều dùng: 1 viên • Tần suất: 1 lần\/ngày • Thời gian: 14 ngày/,
        ),
      ).toBeTruthy();
      expect(
        screen.getByText(/Hướng dẫn: Uống vào buổi tối sau ăn/),
      ).toBeTruthy();
    });
  });

  describe('PatientRecordNavigator', () => {
    it('renders initial MedicalRecordHistory screen inside NavigationContainer', async () => {
      await render(
        wrapWithProviders(
          <NavigationContainer>
            <PatientRecordNavigator />
          </NavigationContainer>,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(
          screen.getByTestId('patient-record-history-screen'),
        ).toBeTruthy();
      });
    });
  });
});
