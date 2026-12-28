import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '../../../src/core/api/apiClient';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import * as lesionRepository from '../../../src/features/lesion/api/lesionRepository';
import { resetPreVisitReportMockStore } from '../../../src/features/medical-record/api/preVisitReportMock';
import { preVisitReportRepository } from '../../../src/features/medical-record/api/preVisitReportRepository';
import {
  PREVISIT_REASSURANCE_MESSAGE,
  PreVisitReportScreen,
  composeSideEffectsDescription,
  parseSideEffectsDescription,
  type PreVisitReportScreenProps,
} from '../../../src/features/medical-record/screens/PreVisitReportScreen';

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

describe('PreVisitReportScreen (B.9a -> B.9b -> B.10)', () => {
  let queryClient: QueryClient;
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as PreVisitReportScreenProps['navigation'];

  beforeEach(() => {
    resetPreVisitReportMockStore();
    onlineManager.setOnline(true);
    queryClient = createTestQueryClient();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  it('treats 1004 as empty form, walks B.9a -> B.9b -> B.10, and submits a new report', async () => {
    const upsertSpy = jest.spyOn(
      preVisitReportRepository,
      'upsertPreVisitReport',
    );
    const route: PreVisitReportScreenProps['route'] = {
      key: 'PreVisit-new',
      name: 'PreVisitReport',
      params: {
        examId: 'exam-new',
        medicalRecordId: 'mr-001',
        followUpDate: '2026-12-28',
      },
    };

    await render(
      wrapWithProviders(
        <PreVisitReportScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-summary-card')).toBeTruthy();
      expect(screen.getByTestId('previsit-step-b9a')).toBeTruthy();
      expect(screen.getByText('MỚI')).toBeTruthy();
      expect(screen.getByText('Chưa gửi')).toBeTruthy();
      expect(screen.getByText(/28\/12\/2026/)).toBeTruthy();
    });

    // Advancing empty B.9a shows validation error
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    expect(screen.getByTestId('previsit-error-banner')).toBeTruthy();

    // Non-regular adherence reveals 6 Slide 15 reason chips & other input
    await fireEvent.press(
      screen.getByTestId('adherence-option-dung_khong_deu'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-non-adherence-section')).toBeTruthy();
      expect(
        screen.getByTestId('non-adherence-reason-tu_giam_khi_do'),
      ).toBeTruthy();
      expect(
        screen.getByTestId('non-adherence-reason-dung_khong_do'),
      ).toBeTruthy();
    });
    await fireEvent.press(screen.getByTestId('non-adherence-reason-quen_uong'));
    // Other input stays hidden until 'khac' chip is tapped
    expect(screen.queryByTestId('non-adherence-other-input')).toBeNull();
    await fireEvent.press(screen.getByTestId('non-adherence-reason-khac'));
    await waitFor(() => {
      expect(screen.getByTestId('non-adherence-other-input')).toBeTruthy();
    });
    await fireEvent.changeText(
      screen.getByTestId('non-adherence-other-input'),
      'Quên buổi sáng',
    );

    // Move to B.9b
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-step-b9b')).toBeTruthy();
    });

    // Segmented Có | Không toggle reveals side effect chips; description input reveals on 'Khác (ghi rõ)'
    await fireEvent.press(screen.getByTestId('previsit-side-effects-yes'));
    await waitFor(() => {
      expect(screen.getByTestId('side-effect-chip-other')).toBeTruthy();
    });
    expect(screen.queryByTestId('side-effects-description-input')).toBeNull();
    await fireEvent.press(screen.getByTestId('side-effect-chip-other'));
    await waitFor(() => {
      expect(screen.getByTestId('side-effects-description-input')).toBeTruthy();
    });
    await fireEvent.changeText(
      screen.getByTestId('side-effects-description-input'),
      'Buồn ngủ nhẹ',
    );

    await fireEvent.press(screen.getByTestId('response-option-do_nhieu'));
    await fireEvent.changeText(
      screen.getByTestId('question-for-doctor-input'),
      'Khi nào giảm liều được?',
    );

    // Move to B.10
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-step-b10')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-timeline-card')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-infra-note')).toBeTruthy();
      expect(screen.getByText('MỚI')).toBeTruthy();
      expect(screen.getByText('Gửi cho bác sĩ')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('previsit-submit-btn'));

    await waitFor(() => {
      expect(upsertSpy).toHaveBeenCalledWith('exam-new', {
        medication_adherence: 'dung_khong_deu',
        non_adherence_reasons: ['quen_uong', 'khac'],
        non_adherence_other_reason: 'Quên buổi sáng',
        has_side_effects: true,
        side_effects_description: 'Buồn ngủ nhẹ',
        treatment_response: 'do_nhieu',
        question_for_doctor: 'Khi nào giảm liều được?',
      });
      expect(screen.getByTestId('previsit-success-banner')).toBeTruthy();
    });
  });

  it('renders read-only mode across B.9a, B.9b, and B.10 when report is locked', async () => {
    const route: PreVisitReportScreenProps['route'] = {
      key: 'PreVisit-locked',
      name: 'PreVisitReport',
      params: {
        examId: 'exam-102',
        medicalRecordId: 'mr-002',
        followUpDate: '2026-11-26',
      },
    };

    await render(
      wrapWithProviders(
        <PreVisitReportScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-locked-banner')).toBeTruthy();
      expect(screen.getByText('Đã khóa')).toBeTruthy();
    });

    // Step 1 (B.9b) input is read-only
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(
        screen.getByTestId('question-for-doctor-input').props.editable,
      ).toBe(false);
    });

    // Step 2 (B.10) submit button is disabled
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(
        screen.getByTestId('previsit-submit-btn').props.accessibilityState
          ?.disabled,
      ).toBe(true);
    });
  });

  it('locks form and shows Vietnamese message when PUT returns 1005 locked error', async () => {
    jest
      .spyOn(preVisitReportRepository, 'upsertPreVisitReport')
      .mockRejectedValueOnce(
        new ApiError('PRE_VISIT_REPORT_LOCKED', { code: '1005', status: 409 }),
      );

    const route: PreVisitReportScreenProps['route'] = {
      key: 'PreVisit-101',
      name: 'PreVisitReport',
      params: {
        examId: 'exam-101',
        medicalRecordId: 'mr-001',
        followUpDate: '2026-12-28',
      },
    };

    await render(
      wrapWithProviders(
        <PreVisitReportScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByText('Đã gửi')).toBeTruthy();
    });

    // Advance B.9a -> B.9b -> B.10
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-step-b9b')).toBeTruthy();
    });
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-submit-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('previsit-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('previsit-locked-banner')).toBeTruthy();
      expect(screen.queryByTestId('previsit-error-banner')).toBeNull();
      expect(screen.queryByText(/Mã 1005/)).toBeNull();
      expect(
        screen.getByTestId('previsit-submit-btn').props.accessibilityState
          ?.disabled,
      ).toBe(true);
    });
  });

  it('shows B.9a reassurance message, syncs B.9b side-effect chips bidirectionally, and embeds B.10 timeline', async () => {
    expect(
      parseSideEffectsDescription('Buồn ngủ, Khô miệng — hơi mệt buổi sáng'),
    ).toEqual({
      selectedLabels: ['Buồn ngủ', 'Khô miệng'],
      note: 'hơi mệt buổi sáng',
    });
    expect(
      composeSideEffectsDescription(['Đau đầu', 'Buồn ngủ'], 'hơi chóng mặt'),
    ).toBe('Buồn ngủ, Đau đầu — hơi chóng mặt');

    jest
      .spyOn(lesionRepository, 'listLesionEpisodes')
      .mockRejectedValue(new Error('Photo service offline'));
    const upsertSpy = jest.spyOn(
      preVisitReportRepository,
      'upsertPreVisitReport',
    );

    const route: PreVisitReportScreenProps['route'] = {
      key: 'PreVisit-chips',
      name: 'PreVisitReport',
      params: {
        examId: 'exam-chips',
        medicalRecordId: 'mr-001',
        followUpDate: '2026-12-28',
      },
    };

    await render(
      wrapWithProviders(
        <PreVisitReportScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-reassurance-box')).toBeTruthy();
      expect(screen.getByText(PREVISIT_REASSURANCE_MESSAGE)).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('adherence-option-dung_deu'));
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-step-b9b')).toBeTruthy();
    });
    await fireEvent.press(screen.getByTestId('response-option-do_nhieu'));

    // Enable side effects and tap 2 chips
    await fireEvent.press(screen.getByTestId('previsit-side-effects-yes'));
    await waitFor(() => {
      expect(screen.getByTestId('side-effect-chip-sleepiness')).toBeTruthy();
      expect(screen.getByTestId('side-effect-chip-dry_mouth')).toBeTruthy();
      expect(screen.getByTestId('side-effect-chip-headache')).toBeTruthy();
      expect(screen.getByTestId('side-effect-chip-weight_gain')).toBeTruthy();
      expect(screen.getByTestId('side-effect-chip-other')).toBeTruthy();
      expect(screen.getByText('Khác (ghi rõ)')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('side-effect-chip-sleepiness'));
    await fireEvent.press(screen.getByTestId('side-effect-chip-headache'));
    // Reveal free-text side effect input by selecting 'Khác (ghi rõ)'
    await fireEvent.press(screen.getByTestId('side-effect-chip-other'));
    expect(
      screen.getByTestId('side-effects-description-input').props.value,
    ).toBe('Buồn ngủ, Đau đầu, Khác');

    // Append custom note and ensure chips stay selected
    await fireEvent.changeText(
      screen.getByTestId('side-effects-description-input'),
      'Buồn ngủ, Đau đầu — hơi mệt buổi sáng',
    );
    expect(
      screen.getByTestId('side-effect-chip-sleepiness').props.accessibilityState
        ?.selected,
    ).toBe(true);
    expect(
      screen.getByTestId('side-effect-chip-headache').props.accessibilityState
        ?.selected,
    ).toBe(true);
    expect(
      screen.getByTestId('side-effect-chip-dry_mouth').props.accessibilityState
        ?.selected,
    ).toBe(false);

    // Go to B.10 where photo API fails; error MUST NOT block B.9 submit
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-photo-timeline-card')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-timeline-error')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('previsit-submit-btn'));
    await waitFor(() => {
      expect(upsertSpy).toHaveBeenCalledWith('exam-chips', {
        medication_adherence: 'dung_deu',
        non_adherence_reasons: [],
        non_adherence_other_reason: null,
        has_side_effects: true,
        side_effects_description: 'Buồn ngủ, Đau đầu — hơi mệt buổi sáng',
        treatment_response: 'do_nhieu',
        question_for_doctor: null,
      });
      expect(screen.getByTestId('previsit-success-banner')).toBeTruthy();
    });
  });

  it('pre-selects matching side-effect chips when hydrating existing report from server', async () => {
    jest
      .spyOn(preVisitReportRepository, 'getPreVisitReport')
      .mockResolvedValueOnce({
        report_id: 'rep-hydrate',
        exam_id: 'exam-hydrate',
        record_id: 'mr-001',
        follow_up_date: '2026-12-30',
        medication_adherence: 'dung_deu',
        non_adherence_reasons: [],
        non_adherence_other_reason: null,
        has_side_effects: true,
        side_effects_description: 'Buồn ngủ, Khô miệng — hơi mệt buổi sáng',
        treatment_response: 'do_mot_phan',
        question_for_doctor: null,
        locked: false,
      });

    const route: PreVisitReportScreenProps['route'] = {
      key: 'PreVisit-hydrate',
      name: 'PreVisitReport',
      params: {
        examId: 'exam-hydrate',
        medicalRecordId: 'mr-001',
        followUpDate: '2026-12-30',
      },
    };

    await render(
      wrapWithProviders(
        <PreVisitReportScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-step-b9a')).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('side-effect-chip-sleepiness').props
          .accessibilityState?.selected,
      ).toBe(true);
      expect(
        screen.getByTestId('side-effect-chip-dry_mouth').props
          .accessibilityState?.selected,
      ).toBe(true);
      expect(
        screen.getByTestId('side-effect-chip-headache').props.accessibilityState
          ?.selected,
      ).toBe(false);
    });
  });

  it('hides reasons for dung_deu / khong_ke_thuoc and validates required reasons and khac detail on non-adherence', async () => {
    const upsertSpy = jest.spyOn(
      preVisitReportRepository,
      'upsertPreVisitReport',
    );
    const route: PreVisitReportScreenProps['route'] = {
      key: 'PreVisit-cond',
      name: 'PreVisitReport',
      params: {
        examId: 'exam-cond',
        medicalRecordId: 'mr-001',
        followUpDate: '2026-12-30',
      },
    };

    await render(
      wrapWithProviders(
        <PreVisitReportScreen navigation={mockNavigation} route={route} />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('adherence-option-dung_deu')).toBeTruthy();
      expect(
        screen.getByTestId('adherence-option-khong_ke_thuoc'),
      ).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('adherence-option-dung_deu'));
    expect(screen.queryByTestId('previsit-non-adherence-section')).toBeNull();

    await fireEvent.press(
      screen.getByTestId('adherence-option-khong_ke_thuoc'),
    );
    expect(screen.queryByTestId('previsit-non-adherence-section')).toBeNull();

    await fireEvent.press(screen.getByTestId('adherence-option-tu_dung_thuoc'));
    await waitFor(() => {
      expect(screen.getByTestId('previsit-non-adherence-section')).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    expect(
      screen.getByText('Vui lòng chọn ít nhất 1 lý do chưa dùng thuốc đều.'),
    ).toBeTruthy();
    expect(upsertSpy).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('non-adherence-reason-khac'));
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    expect(screen.getByText('Vui lòng ghi rõ lý do khác.')).toBeTruthy();
    expect(upsertSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByTestId('non-adherence-other-input'),
      'Bận công tác xa',
    );
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-step-b9b')).toBeTruthy();
    });
    await fireEvent.press(screen.getByTestId('response-option-nang_hon'));
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-submit-btn')).toBeTruthy();
    });

    // Confirm going back preserves form state
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-back-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-step-b9b')).toBeTruthy();
    });
    await fireEvent.press(
      screen.getByTestId('previsit-report-screen-primary-btn'),
    );
    await waitFor(() => {
      expect(screen.getByTestId('previsit-submit-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('previsit-submit-btn'));
    await waitFor(() => {
      expect(upsertSpy).toHaveBeenCalledWith('exam-cond', {
        medication_adherence: 'tu_dung_thuoc',
        non_adherence_reasons: ['khac'],
        non_adherence_other_reason: 'Bận công tác xa',
        has_side_effects: false,
        side_effects_description: null,
        treatment_response: 'nang_hon',
        question_for_doctor: null,
      });
    });
  });
});
