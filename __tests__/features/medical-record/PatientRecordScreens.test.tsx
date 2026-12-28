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
import { createEmptyAllergyTriggersDraft } from '../../../src/contracts/patientScreening.contract';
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
import {
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';
import {
  loadScreeningDraft,
  saveScreeningDraft,
} from '../../../src/features/patient-screening/storage/screeningDraftStore';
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

    beforeEach(() => {
      mockNavigation.navigate = jest.fn();
      mockNavigation.goBack = jest.fn();
    });

    it('loads classify questions, validates selection, saves screening draft, and navigates to PhotoComparisonScreening', async () => {
      await render(
        wrapWithProviders(
          <ClassifyStartScreen navigation={mockNavigation} route={route} />,
          queryClient,
        ),
      );

      // Advance 2.1 -> 2.2 -> 2.3
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );

      await waitFor(() => {
        expect(screen.getByTestId('classify-option-opt-cq-3')).toBeTruthy();
      });

      // Missing answer triggers validation error
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );
      expect(screen.getByTestId('classify-error-banner')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('classify-option-opt-cq-3'));
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );

      await waitFor(() => {
        expect(mockNavigation.navigate).toHaveBeenCalledWith(
          'PhotoComparisonScreening',
          { templateId: 'tmpl-urticaria-v1', branchType: 'chronic' },
        );
      });

      expect(loadScreeningDraft('pat-1')).toEqual(
        expect.objectContaining({
          templateId: 'tmpl-urticaria-v1',
          branchType: 'chronic',
        }),
      );
    });

    it('resolves acute branchType when classifyTemplate returns an acute template', async () => {
      jest
        .spyOn(patientRecordRepository, 'classifyTemplate')
        .mockResolvedValueOnce({
          template_id: 'tmpl-acute-v1',
          template_name: 'Phiếu khám mày đay cấp tính',
        });

      await render(
        wrapWithProviders(
          <ClassifyStartScreen navigation={mockNavigation} route={route} />,
          queryClient,
        ),
      );

      // Advance 2.1 -> 2.2 -> 2.3
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );

      await waitFor(() => {
        expect(screen.getByTestId('classify-option-opt-cq-3')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('classify-option-opt-cq-3'));
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );

      await waitFor(() => {
        expect(mockNavigation.navigate).toHaveBeenCalledWith(
          'PhotoComparisonScreening',
          { templateId: 'tmpl-acute-v1', branchType: 'acute' },
        );
      });

      expect(loadScreeningDraft('pat-1')).toEqual(
        expect.objectContaining({
          templateId: 'tmpl-acute-v1',
          branchType: 'acute',
        }),
      );
    });

    it('shows 3 lesion visual guide cards and updates branch preview immediately without blind guessing', async () => {
      await render(
        wrapWithProviders(
          <ClassifyStartScreen navigation={mockNavigation} route={route} />,
          queryClient,
        ),
      );

      // Visual cards for 3 lesion types on step 2.1 (Slide 5)
      expect(screen.getByTestId('classify-lesion-guide-card')).toBeTruthy();
      expect(screen.getByTestId('classify-lesion-card-wheal')).toBeTruthy();
      expect(
        screen.getByTestId('classify-lesion-card-angioedema'),
      ).toBeTruthy();
      expect(screen.getByTestId('classify-lesion-card-both')).toBeTruthy();
      expect(screen.getByText('Mày đay')).toBeTruthy();
      expect(screen.getByText('Phù mạch')).toBeTruthy();
      expect(screen.getByText('Cả hai')).toBeTruthy();

      // Advance 2.1 -> 2.2 -> 2.3
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );

      await waitFor(() => {
        expect(screen.getByTestId('classify-option-opt-cq-3')).toBeTruthy();
      });

      // Question text matches Slide 5 binary Rồi/Chưa phrasing; redundant cq-1 is hidden
      expect(
        screen.getByText('Tình trạng của bạn đã kéo dài trên 6 tuần chưa?'),
      ).toBeTruthy();
      expect(screen.queryByTestId('classify-option-opt-cq-1')).toBeNull();
      expect(screen.queryByTestId('classify-branch-preview')).toBeNull();

      // Selecting < 6 weeks shows Acute Branch A preview
      await fireEvent.press(screen.getByTestId('classify-option-opt-cq-3'));
      expect(screen.getByTestId('classify-branch-preview')).toBeTruthy();
      expect(
        screen.getByText(
          'Hệ thống ghi nhận: nhánh MÀY ĐAY CẤP → tiếp tục Bước 3.',
        ),
      ).toBeTruthy();

      // Switching to >= 6 weeks updates preview to Chronic Branch B
      await fireEvent.press(screen.getByTestId('classify-option-opt-cq-4'));
      expect(
        screen.getByText(
          'Hệ thống ghi nhận: nhánh MÀY ĐAY MẠN TÍNH → tiếp tục Bước 3.',
        ),
      ).toBeTruthy();
    });

    it('falls back to template_id marker when backend classify options use custom wording', async () => {
      jest
        .spyOn(patientRecordRepository, 'getClassifyQuestions')
        .mockResolvedValueOnce([
          {
            id: 'cq-custom',
            question_text: 'Tình trạng khởi phát hiện tại?',
            order: 1,
            template_id: 'tmpl-generic',
            options: [
              {
                id: 'opt-custom-a',
                option_value: 'short_episode',
                option_label: 'Đợt bệnh mới xảy ra gần đây',
                template_id: 'tmpl-acute-a-v2',
              },
              {
                id: 'opt-custom-b',
                option_value: 'unmarked',
                option_label: 'Chưa rõ thời gian',
                template_id: 'tmpl-generic',
              },
            ],
          },
        ]);

      await render(
        wrapWithProviders(
          <ClassifyStartScreen navigation={mockNavigation} route={route} />,
          queryClient,
        ),
      );

      // Advance 2.1 -> 2.2 -> 2.3
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );
      await fireEvent.press(
        screen.getByTestId('patient-classify-start-screen-primary-btn'),
      );

      await waitFor(() => {
        expect(screen.getByTestId('classify-option-opt-custom-a')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('classify-option-opt-custom-b'));
      expect(screen.queryByTestId('classify-branch-preview')).toBeNull();

      await fireEvent.press(screen.getByTestId('classify-option-opt-custom-a'));
      expect(
        screen.getByText(
          'Hệ thống ghi nhận: nhánh MÀY ĐAY CẤP → tiếp tục Bước 3.',
        ),
      ).toBeTruthy();
    });
  });

  describe('CreateMedicalRecordScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
      replace: jest.fn(),
      reset: jest.fn(),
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
      expect(mockNavigation.reset).toHaveBeenCalledWith({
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
      expect(screen.queryByTestId('create-record-prefill-banner')).toBeNull();
    });

    it('merges Step 3 prefill into Chronic B template, keeps MMKV draft overrides, and clears screening draft only on submit success', async () => {
      saveTemplateToMmkvCache(CHRONIC_B_TEMPLATE_FALLBACK);

      const allergyTriggers = createEmptyAllergyTriggersDraft();
      allergyTriggers.food = {
        suspectedAgent: 'Hải sản',
        exposureDuration: '30 phút',
        previousSimilarReaction: 'yes',
      };
      allergyTriggers.hasAnaphylaxisHistory = 'yes';
      allergyTriggers.comorbidities = ['asthma', 'allergic_rhinitis'];

      saveScreeningDraft({
        userId: 'pat-1',
        branchType: 'chronic',
        templateId: CHRONIC_B_TEMPLATE_FALLBACK.id,
        photoComparison: {
          newPhotoUri: 'file:///step3-wheal.jpg',
          newAttachmentId: 'att-step3-wheal',
          outcome: 'unchanged',
          comparedAt: '2026-12-20T09:00:00.000Z',
        },
        allergyTriggers,
      });

      // Patient already edited b7AnaphylaxisHistory from 'yes' -> 'no' in MMKV form draft.
      saveFormDraft({
        userId: 'pat-1',
        templateId: CHRONIC_B_TEMPLATE_FALLBACK.id,
        currentStep: 4, // B.7 section index (B.3 & B.4 are hidden when B.2 is unset)
        answers: {
          [CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]: {
            question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
            question_option_id: 'cb-opt-b7-ana-no',
            answer_value: 'no',
            answer_text: 'no',
          },
        },
      });

      const chronicRoute: CreateMedicalRecordScreenProps['route'] = {
        key: 'CreateMedicalRecord-chronic',
        name: 'CreateMedicalRecord',
        params: { templateId: CHRONIC_B_TEMPLATE_FALLBACK.id },
      };

      const view = await render(
        wrapWithProviders(
          <CreateMedicalRecordScreen
            navigation={mockNavigation}
            route={chronicRoute}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-wizard')).toBeTruthy();
      });

      // Slide Mode omits top AlertBox banner (prefill shown inline on B.3a & B.7 rows)
      expect(screen.queryByTestId('create-record-prefill-banner')).toBeNull();

      // Draft override ('no') must beat Step 3 prefill ('yes') on compact B.7 cycle pill
      expect(
        screen.getByTestId(
          `chronic-b7-cycle-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}`,
        ).props.accessibilityLabel,
      ).toContain('Không');

      // Tap B.7 allergy row text to expand inline detail input showing Step 3 food prefill
      await fireEvent.press(screen.getByText('Tiền sử dị ứng thuốc / thức ăn'));
      expect(
        screen.getByTestId(
          `question-input-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail}`,
        ).props.value,
      ).toContain('Thức ăn: Hải sản, sau 30 phút, từng phản ứng tương tự');

      // Leaving screen mid-way must NOT delete screening draft.
      await view.unmount();
      expect(loadScreeningDraft('pat-1')).not.toBeNull();
    });

    it('clears screening draft inside createMutation.onSuccess when record submission succeeds', async () => {
      saveScreeningDraft({
        userId: 'pat-1',
        branchType: 'chronic',
        templateId: 'tmpl-urticaria-v1',
        photoComparison: {
          newPhotoUri: 'file:///step3-keep.jpg',
          outcome: 'better',
          comparedAt: '2026-12-20T09:00:00.000Z',
        },
      });

      const view = await render(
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

      // Generic template has no CHRONIC_B_QUESTION_IDS -> no prefill banner shown.
      expect(screen.queryByTestId('create-record-prefill-banner')).toBeNull();

      await fireEvent.changeText(
        screen.getByTestId('question-input-q-onset-date'),
        '2026-11-20',
      );
      await fireEvent.changeText(
        screen.getByTestId('question-input-q-itch-days'),
        '4',
      );
      await fireEvent.press(
        screen.getByTestId('question-q-has-rash-option-no'),
      );

      // Still present before submit.
      expect(loadScreeningDraft('pat-1')).not.toBeNull();

      await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('dynamic-form-submit-btn')).toBeTruthy();
      });
      await fireEvent.press(screen.getByTestId('dynamic-form-submit-btn'));

      await waitFor(() => {
        expect(loadScreeningDraft('pat-1')).toBeNull();
      });

      await view.unmount();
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
        expect(
          screen.getByText(
            'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời.',
          ),
        ).toBeTruthy();
        expect(screen.queryByText(/Mã 1005/)).toBeNull();
      });
      freshClient.clear();
    });

    it('falls back to MAN/CAP template when template_id is empty and avoids "3 • —" / "mẫu biểu mẫu"', async () => {
      jest
        .spyOn(patientRecordRepository, 'getMedicalRecordDetail')
        .mockResolvedValueOnce({
          id: '3',
          patient_id: 'pat-1',
          template_id: '',
          template_name: null,
          record_type: 'MAN',
          assigned_doctor_name: 'BS. Nguyễn Minh',
          status: 'in_progress',
          created_at: '',
          answers: [],
        });

      const route: MedicalRecordDetailScreenProps['route'] = {
        key: 'Detail-fallback-man',
        name: 'MedicalRecordDetail',
        params: { medicalRecordId: '3' },
      };
      const freshClient = createTestQueryClient();
      await render(
        wrapWithProviders(
          <MedicalRecordDetailScreen
            navigation={mockNavigation}
            route={route}
          />,
          freshClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByText('Mày đay mạn tính')).toBeTruthy();
        expect(screen.getByText('BS. Nguyễn Minh')).toBeTruthy();
        expect(screen.getByTestId('dynamic-form-wizard')).toBeTruthy();
      });
      expect(screen.queryByText(/3 • —/)).toBeNull();
      expect(screen.queryByText(/mẫu biểu mẫu/i)).toBeNull();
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

    it('displays stop instructions and never leaks raw Zod JSON error on prescription failure', async () => {
      jest
        .spyOn(patientRecordRepository, 'getPrescriptionsByMedicalRecord')
        .mockResolvedValueOnce([
          {
            id: '42',
            medical_record_id: 'mr-live',
            note: 'Uống đều đặn',
            treatment_notes: 'Uống đều đặn',
            stop_medication_next_time: true,
            medications_to_stop_before_follow_up: 'Ngừng thuốc trước 3 ngày',
            created_at: '2026-12-20',
            items: [
              {
                id: '501',
                medicine_name: 'Bilastine 20mg',
                dosage: '1 viên',
                frequency: '',
                duration: '14 ngày',
              },
            ],
          },
        ]);
      const stopSpy = jest
        .spyOn(patientRecordRepository, 'getStopInstructionsByPrescription')
        .mockResolvedValueOnce([
          {
            id: '7',
            medication_to_stop: 'Cetirizine 10mg',
            stop_from_date: '2027-01-01',
            duration_off_days: 3,
            purpose: 'Test da',
          },
        ]);

      const route: PatientPrescriptionScreenProps['route'] = {
        key: 'Rx-live',
        name: 'PatientPrescription',
        params: { medicalRecordId: 'mr-live' },
      };
      const mockNavigation =
        {} as unknown as PatientPrescriptionScreenProps['navigation'];
      const view1 = await render(
        wrapWithProviders(
          <PatientPrescriptionScreen
            navigation={mockNavigation}
            route={route}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('prescription-card-42')).toBeTruthy();
        expect(
          screen.getByTestId('prescription-stop-instructions-42'),
        ).toBeTruthy();
        expect(stopSpy).toHaveBeenCalledWith('42');
      });
      expect(screen.getByText(/Bilastine 20mg/)).toBeTruthy();
      expect(
        screen.getByText('Liều dùng: 1 viên • Thời gian: 14 ngày'),
      ).toBeTruthy();
      expect(screen.getByText(/Cetirizine 10mg/)).toBeTruthy();
      await view1.unmount();

      jest
        .spyOn(patientRecordRepository, 'getPrescriptionsByMedicalRecord')
        .mockRejectedValueOnce(
          new Error(
            '[{"code":"invalid_type","expected":"string","path":["id"]}]',
          ),
        );
      const errClient = createTestQueryClient();
      await render(
        wrapWithProviders(
          <PatientPrescriptionScreen
            navigation={mockNavigation}
            route={{
              key: 'Rx-err',
              name: 'PatientPrescription',
              params: { medicalRecordId: 'mr-err' },
            }}
          />,
          errClient,
        ),
      );

      await waitFor(() => {
        expect(
          screen.getByText(
            'Không thể hiển thị đơn thuốc do dữ liệu chưa đúng định dạng. Vui lòng thử lại sau.',
          ),
        ).toBeTruthy();
      });
      expect(screen.queryByText(/invalid_type/)).toBeNull();
      errClient.clear();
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
