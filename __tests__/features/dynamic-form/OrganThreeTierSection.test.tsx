import React from 'react';
import { StyleSheet } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type {
  DynamicFormAnswerValue,
  TemplateQuestion,
  TemplateSection,
} from '../../../src/contracts/template.contract';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { OrganThreeTierSection } from '../../../src/features/dynamic-form/components/OrganThreeTierSection';
import {
  ACUTE_A_QUESTION_IDS,
  ACUTE_A_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/acuteATemplateFallback';
import { SLIDE_COLORS } from '../../../src/features/patient-screening/ui';

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        networkMode: 'offlineFirst',
      },
    },
  });
}

async function renderSection(
  props: Omit<
    React.ComponentProps<typeof OrganThreeTierSection>,
    | 'readOnly'
    | 'isOffline'
    | 'errors'
    | 'onTextChange'
    | 'onRadioSelect'
    | 'onCheckboxToggle'
    | 'onAttachmentsChange'
  > &
    Partial<
      Pick<
        React.ComponentProps<typeof OrganThreeTierSection>,
        | 'readOnly'
        | 'isOffline'
        | 'errors'
        | 'onTextChange'
        | 'onRadioSelect'
        | 'onCheckboxToggle'
        | 'onAttachmentsChange'
      >
    >,
) {
  const client = createTestQueryClient();
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <OrganThreeTierSection
          readOnly={false}
          isOffline={false}
          errors={{}}
          onTextChange={jest.fn()}
          onRadioSelect={jest.fn()}
          onCheckboxToggle={jest.fn()}
          onAttachmentsChange={jest.fn()}
          {...props}
        />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('OrganThreeTierSection', () => {
  const skinSection = ACUTE_A_TEMPLATE_FALLBACK.sections.find(
    sec => sec.id === 'aa-sec-a2',
  )!;
  const respiratorySection = ACUTE_A_TEMPLATE_FALLBACK.sections.find(
    sec => sec.id === 'aa-sec-a3',
  )!;

  it('renders A.2 skin section with Tier 1 and Tier 3 only and omits empty Tier 2', async () => {
    const screen = await renderSection({
      section: skinSection,
      questions: skinSection.questions,
      answers: {},
    });

    expect(screen.getByTestId('organ-three-tier-system-badge')).toBeTruthy();
    expect(screen.getByText('Nhóm cơ quan: Da')).toBeTruthy();
    expect(screen.getByTestId('organ-tier-card-current_symptoms')).toBeTruthy();
    expect(screen.queryByTestId('organ-tier-card-related_history')).toBeNull();
    expect(
      screen.getByTestId('organ-tier-card-compared_to_baseline'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('organ-tier-title-current_symptoms'),
    ).toHaveTextContent('Tầng 1 · Triệu chứng đợt này');
    expect(
      screen.getByTestId('organ-tier-title-compared_to_baseline'),
    ).toHaveTextContent('Tầng 3 · So với thường ngày');
    expect(screen.queryByTestId('organ-three-tier-red-alert-banner')).toBeNull();
    await screen.unmount();
  });

  it('renders all 3 tiers for A.3 respiratory section and triggers onRedAlertTrigger for checkbox red alert values', async () => {
    const onRedAlertTrigger = jest.fn();
    const answers: Record<string, DynamicFormAnswerValue> = {
      [ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms]: {
        question_id: ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms,
        answer_value: JSON.stringify(['cough', 'dyspnea']),
      },
    };

    const screen = await renderSection({
      section: respiratorySection,
      questions: respiratorySection.questions,
      answers,
      onRedAlertTrigger,
    });

    expect(screen.getByText('Nhóm cơ quan: Hô hấp')).toBeTruthy();
    expect(screen.getByTestId('organ-tier-card-current_symptoms')).toBeTruthy();
    expect(screen.getByTestId('organ-tier-card-related_history')).toBeTruthy();
    expect(
      screen.getByTestId('organ-tier-card-compared_to_baseline'),
    ).toBeTruthy();

    expect(
      screen.getByTestId('organ-three-tier-red-alert-banner'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('organ-three-tier-red-alert-message'),
    ).toHaveTextContent(/Khó thở/);

    await fireEvent.press(screen.getByTestId('organ-three-tier-red-alert-btn'));
    expect(onRedAlertTrigger).toHaveBeenCalledTimes(1);
    expect(onRedAlertTrigger).toHaveBeenCalledWith(
      'Cảnh báo đỏ (Hô hấp): Khó thở',
    );
    await screen.unmount();
  });

  it('shows emergency banner without button when onRedAlertTrigger is omitted and supports radio values', async () => {
    const radioRedSection: TemplateSection = {
      id: 'sec-radio-red',
      title: 'Hô hấp rút gọn',
      filled_by: 'patient',
      order: 1,
      is_required: true,
      layout_variant: 'organ_3tier',
      organ_system: 'respiratory',
      questions: [
        {
          id: 'q-resp-radio',
          question_text: 'Triệu chứng chính',
          question_type: 'radio',
          allow_image: false,
          is_required: true,
          order: 1,
          organ_tier: 'current_symptoms',
          red_alert_values: ['stridor'],
          options: [
            {
              id: 'opt-stridor',
              option_value: 'stridor',
              option_label: 'Tiếng rít thanh quản',
              trigger_image_upload: false,
            },
          ],
        },
      ],
    };

    const screen = await renderSection({
      section: radioRedSection,
      questions: radioRedSection.questions,
      answers: {
        'q-resp-radio': {
          question_id: 'q-resp-radio',
          answer_value: 'stridor',
        },
      },
    });

    expect(
      screen.getByTestId('organ-three-tier-red-alert-banner'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('organ-three-tier-red-alert-message'),
    ).toHaveTextContent(/115/);
    expect(
      screen.getByTestId('organ-three-tier-red-alert-message'),
    ).toHaveTextContent(/Tiếng rít thanh quản/);
    expect(screen.queryByTestId('organ-three-tier-red-alert-btn')).toBeNull();
    await screen.unmount();
  });

  it('still renders questions without organ_tier in ungrouped area and does not show banner for non-alert answers', async () => {
    const ungroupedQuestion: TemplateQuestion = {
      id: 'q-ungrouped-note',
      question_text: 'Ghi chú bổ sung ngoài 3 tầng',
      question_type: 'text',
      allow_image: false,
      is_required: false,
      order: 99,
    };

    const screen = await renderSection({
      section: respiratorySection,
      questions: [...respiratorySection.questions, ungroupedQuestion],
      answers: {
        [ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms]: {
          question_id: ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms,
          answer_value: JSON.stringify(['cough']),
        },
      },
    });

    expect(screen.queryByTestId('organ-three-tier-red-alert-banner')).toBeNull();
    expect(screen.getByTestId('organ-tier-ungrouped')).toBeTruthy();
    expect(
      screen.getByTestId('question-card-q-ungrouped-note'),
    ).toBeTruthy();
    await screen.unmount();
  });

  it('triggers red alert for live CAP_TU_KHAI respiratory options missing red_alert_values', async () => {
    const onRedAlertTrigger = jest.fn();
    const liveSection: TemplateSection = {
      id: 'live-a3',
      title: 'A.3. Hô hấp',
      filled_by: 'patient',
      order: 3,
      is_required: true,
      layout_variant: 'organ_3tier',
      questions: [
        {
          id: 'live-q-resp',
          question_text: 'Triệu chứng hô hấp hiện tại',
          question_type: 'checkbox',
          allow_image: false,
          is_required: true,
          order: 1,
          organ_tier: 'current_symptoms',
          options: [
            {
              id: 'opt-1',
              option_value: '101',
              option_label: 'Khó thở',
              trigger_image_upload: false,
            },
            {
              id: 'opt-2',
              option_value: '102',
              option_label: 'Thở khò khè',
              trigger_image_upload: false,
            },
            {
              id: 'opt-3',
              option_value: '103',
              option_label: 'Tiếng rít thanh quản',
              trigger_image_upload: false,
            },
            {
              id: 'opt-4',
              option_value: '104',
              option_label: 'Nghẹn họng / khó nuốt',
              trigger_image_upload: false,
            },
            {
              id: 'opt-5',
              option_value: '105',
              option_label: 'Sưng môi lưỡi',
              trigger_image_upload: false,
            },
            {
              id: 'opt-6',
              option_value: '106',
              option_label: 'Không khó thở',
              trigger_image_upload: false,
            },
          ],
        },
      ],
    };

    const negatedView = await renderSection({
      section: liveSection,
      questions: liveSection.questions,
      answers: {
        'live-q-resp': {
          question_id: 'live-q-resp',
          answer_value: JSON.stringify(['106']),
        },
      },
      onRedAlertTrigger,
    });
    expect(
      negatedView.queryByTestId('organ-three-tier-red-alert-banner'),
    ).toBeNull();
    await negatedView.unmount();

    for (const [optVal, expectedLabel] of [
      ['101', 'Khó thở'],
      ['102', 'Thở khò khè'],
      ['103', 'Tiếng rít thanh quản'],
      ['104', 'Nghẹn họng / khó nuốt'],
      ['105', 'Sưng môi lưỡi'],
    ] as const) {
      onRedAlertTrigger.mockClear();
      const view = await renderSection({
        section: liveSection,
        questions: liveSection.questions,
        answers: {
          'live-q-resp': {
            question_id: 'live-q-resp',
            answer_value: JSON.stringify([optVal]),
          },
        },
        onRedAlertTrigger,
      });

      expect(
        view.getByTestId('organ-three-tier-red-alert-banner'),
      ).toBeTruthy();
      expect(
        view.getByTestId('organ-three-tier-red-alert-message'),
      ).toHaveTextContent(new RegExp(expectedLabel));
      await fireEvent.press(view.getByTestId('organ-three-tier-red-alert-btn'));
      expect(onRedAlertTrigger).toHaveBeenCalledWith(
        `Cảnh báo đỏ (A.3. Hô hấp): ${expectedLabel}`,
      );
      await view.unmount();
    }
  });

  it('highlights selected A.3 danger airway options in red (#FDF2F0/#C8402F) and benign options in Teal', async () => {
    const screen = await renderSection({
      section: respiratorySection,
      questions: respiratorySection.questions,
      answers: {
        [ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms]: {
          question_id: ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms,
          answer_value: JSON.stringify(['cough', 'wheezing']),
        },
        [ACUTE_A_QUESTION_IDS.a3RespiratoryBaseline]: {
          question_id: ACUTE_A_QUESTION_IDS.a3RespiratoryBaseline,
          answer_value: 'worsened',
        },
      },
    });

    const dangerStyle = StyleSheet.flatten(
      screen.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms}-option-wheezing`,
      ).props.style,
    );
    expect(dangerStyle.backgroundColor).toBe(SLIDE_COLORS.dangerSoft);
    expect(dangerStyle.borderColor).toBe(SLIDE_COLORS.danger);
    expect(dangerStyle.borderWidth).toBe(1.5);

    const benignStyle = StyleSheet.flatten(
      screen.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms}-option-cough`,
      ).props.style,
    );
    expect(benignStyle.backgroundColor).toBe(SLIDE_COLORS.tealSoft);
    expect(benignStyle.borderColor).toBe(SLIDE_COLORS.teal);

    const baselineSelected = StyleSheet.flatten(
      screen.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a3RespiratoryBaseline}-option-worsened`,
      ).props.style,
    );
    expect(baselineSelected.backgroundColor).toBe(SLIDE_COLORS.tealSoft);
    expect(baselineSelected.borderColor).toBe(SLIDE_COLORS.teal);

    const tierCardStyle = StyleSheet.flatten(
      screen.getByTestId('organ-tier-card-current_symptoms').props.style,
    );
    expect(tierCardStyle.shadowOpacity).toBeUndefined();
    expect(tierCardStyle.elevation).toBeUndefined();

    await screen.unmount();
  });

  it('shows soft red guidance hint under A.3 checkboxes before a red alert option is picked', async () => {
    const screen = await renderSection({
      section: respiratorySection,
      questions: respiratorySection.questions,
      answers: {},
    });

    const hint = screen.getByTestId('organ-three-tier-respiratory-hint');
    expect(hint).toBeTruthy();
    expect(
      screen.getByText(
        'Chọn triệu chứng hô hấp sẽ kích hoạt lại cảnh báo Bước 0.',
      ),
    ).toBeTruthy();
    await screen.unmount();
  });
});
