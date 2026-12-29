import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { DynamicFormAnswerValue } from '../../../src/contracts/template.contract';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { formatLocalYmd } from '../../../src/core/ui/dateUtils';
import {
  AcuteSlideSectionRenderer,
  formatLiveA1PresetAnswer,
  LIVE_A1_PRESETS,
} from '../../../src/features/dynamic-form/components/AcuteSlideSectionRenderer';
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

function getSection(sectionId: string) {
  return ACUTE_A_TEMPLATE_FALLBACK.sections.find(sec => sec.id === sectionId)!;
}

async function renderAcuteSection(
  props: Omit<
    React.ComponentProps<typeof AcuteSlideSectionRenderer>,
    | 'readOnly'
    | 'isOffline'
    | 'errors'
    | 'onTextChange'
    | 'onRadioSelect'
    | 'onCheckboxToggle'
    | 'onAttachmentsChange'
    | 'fallbackRender'
  > &
    Partial<
      Pick<
        React.ComponentProps<typeof AcuteSlideSectionRenderer>,
        | 'readOnly'
        | 'isOffline'
        | 'errors'
        | 'onTextChange'
        | 'onRadioSelect'
        | 'onCheckboxToggle'
        | 'onAttachmentsChange'
        | 'fallbackRender'
      >
    >,
) {
  const client = createTestQueryClient();
  const onTextChange = props.onTextChange ?? jest.fn();
  const onRadioSelect = props.onRadioSelect ?? jest.fn();
  const onCheckboxToggle = props.onCheckboxToggle ?? jest.fn();
  const onAttachmentsChange = props.onAttachmentsChange ?? jest.fn();
  const fallbackRender =
    props.fallbackRender ??
    (() => <Text testID="fallback-node">Fallback</Text>);

  const view = await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AcuteSlideSectionRenderer
          readOnly={false}
          isOffline={false}
          errors={{}}
          {...props}
          onTextChange={onTextChange}
          onRadioSelect={onRadioSelect}
          onCheckboxToggle={onCheckboxToggle}
          onAttachmentsChange={onAttachmentsChange}
          fallbackRender={fallbackRender}
        />
      </ThemeProvider>
    </QueryClientProvider>,
  );

  return {
    ...view,
    onTextChange,
    onRadioSelect,
    onCheckboxToggle,
    onAttachmentsChange,
    fallbackRender,
  };
}

describe('AcuteSlideSectionRenderer (Slides 7–8)', () => {
  it('renders A.1 with 5 quick chips, syncs date & duration on chip press, and displays flat #F1EEE8 note', async () => {
    const a1Section = getSection('aa-sec-a1');
    const view = await renderAcuteSection({
      section: a1Section,
      questions: a1Section.questions,
      answers: {
        [ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset]: {
          question_id: ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset,
          answer_value: '2_days_ago',
        },
      },
    });

    expect(view.getByTestId('acute-slide-a1-section')).toBeTruthy();
    expect(view.getByText('Hôm nay')).toBeTruthy();
    expect(view.getByText('2 ngày trước')).toBeTruthy();
    expect(view.getByText('1 tuần')).toBeTruthy();
    expect(view.getByText('2–3 tuần')).toBeTruthy();
    expect(view.getByText('4–6 tuần')).toBeTruthy();
    expect(view.getByText('HOẶC CHỌN NGÀY CỤ THỂ')).toBeTruthy();

    const selectedChipStyle = StyleSheet.flatten(
      view.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset}-option-2_days_ago`,
      ).props.style,
    );
    expect(selectedChipStyle.backgroundColor).toBe(SLIDE_COLORS.tealSoft);
    expect(selectedChipStyle.borderColor).toBe(SLIDE_COLORS.teal);
    expect(selectedChipStyle.borderWidth).toBe(1.5);

    const noteStyle = StyleSheet.flatten(
      view.getByTestId('acute-slide-a1-note').props.style,
    );
    expect(noteStyle.backgroundColor).toBe(SLIDE_COLORS.sand);

    await fireEvent.press(
      view.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset}-option-1_week_ago`,
      ),
    );
    const expectedDate = new Date();
    expectedDate.setDate(expectedDate.getDate() - 7);
    expect(view.onRadioSelect).toHaveBeenCalledWith(
      ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset,
      'aa-opt-a1-quick-1w',
      '1_week_ago',
    );
    expect(view.onTextChange).toHaveBeenCalledWith(
      ACUTE_A_QUESTION_IDS.a1OnsetDate,
      formatLocalYmd(expectedDate),
    );
    expect(view.onTextChange).toHaveBeenCalledWith(
      ACUTE_A_QUESTION_IDS.a1DurationDays,
      '7',
    );
    await view.unmount();
  });

  it('delegates A.2–A.5 organ_3tier sections to fallbackRender', async () => {
    for (const secId of ['aa-sec-a2', 'aa-sec-a3', 'aa-sec-a4', 'aa-sec-a5']) {
      const sec = getSection(secId);
      const view = await renderAcuteSection({
        section: sec,
        questions: sec.questions,
        answers: {},
      });
      expect(view.getByTestId('fallback-node')).toBeTruthy();
      await view.unmount();
    }
  });

  it('renders A.6 4-column timing grid with exact Slide 8 labels and conditional #F1EEE8 note input', async () => {
    const a6Section = getSection('aa-sec-a6');
    const answers: Record<string, DynamicFormAnswerValue> = {
      [ACUTE_A_QUESTION_IDS.a6RespiratoryInfection]: {
        question_id: ACUTE_A_QUESTION_IDS.a6RespiratoryInfection,
        answer_value: 'before',
      },
      [ACUTE_A_QUESTION_IDS.a6GiInfection]: {
        question_id: ACUTE_A_QUESTION_IDS.a6GiInfection,
        answer_value: 'none',
      },
      [ACUTE_A_QUESTION_IDS.a6InfectionNotes]: {
        question_id: ACUTE_A_QUESTION_IDS.a6InfectionNotes,
        answer_value: 'Ho, hắt hơi, đau họng, sổ mũi: Cách 3 ngày',
      },
    };

    const view = await renderAcuteSection({
      section: a6Section,
      questions: a6Section.questions,
      answers,
    });

    expect(view.getByTestId('acute-slide-a6-section')).toBeTruthy();
    expect(view.getByText('Ho, hắt hơi, đau họng, sổ mũi')).toBeTruthy();
    expect(view.getByText('Tiểu buốt hoặc tiểu rắt')).toBeTruthy();
    expect(view.getByText('Mụn hoặc nhọt')).toBeTruthy();

    expect(view.getAllByText('Trước')).toHaveLength(3);
    expect(view.getAllByText('Đồng thời')).toHaveLength(3);
    expect(view.getAllByText('Sau')).toHaveLength(3);
    expect(view.getAllByText('Không')).toHaveLength(3);

    const respNoteInput = view.getByTestId(
      `a6-note-input-${ACUTE_A_QUESTION_IDS.a6RespiratoryInfection}`,
    );
    expect(respNoteInput.props.value).toBe('Cách 3 ngày');
    expect(respNoteInput.props.placeholder).toBe('Cách 3 ngày');
    expect(StyleSheet.flatten(respNoteInput.props.style).backgroundColor).toBe(
      SLIDE_COLORS.sand,
    );

    // Selecting 'none' hides the conditional note input
    expect(
      view.queryByTestId(`a6-note-input-${ACUTE_A_QUESTION_IDS.a6GiInfection}`),
    ).toBeNull();
    // Unselected row also hides the note input
    expect(
      view.queryByTestId(
        `a6-note-input-${ACUTE_A_QUESTION_IDS.a6SkinDentalInfection}`,
      ),
    ).toBeNull();

    await fireEvent.changeText(respNoteInput, 'Cách 5 ngày');
    expect(view.onTextChange).toHaveBeenCalledWith(
      ACUTE_A_QUESTION_IDS.a6InfectionNotes,
      'Ho, hắt hơi, đau họng, sổ mũi: Cách 5 ngày',
    );

    await fireEvent.press(
      view.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a6SkinDentalInfection}-option-concurrent`,
      ),
    );
    expect(view.onRadioSelect).toHaveBeenCalledWith(
      ACUTE_A_QUESTION_IDS.a6SkinDentalInfection,
      'aa-opt-a6-skin-concurrent',
      'concurrent',
    );

    await view.unmount();
  });

  it('renders A.7–A.9 flat short-form controls and preserves conditional questions', async () => {
    const a8Section = getSection('aa-sec-a8');
    const view = await renderAcuteSection({
      section: a8Section,
      questions: a8Section.questions,
      answers: {
        [ACUTE_A_QUESTION_IDS.a8PersonalAllergy]: {
          question_id: ACUTE_A_QUESTION_IDS.a8PersonalAllergy,
          answer_value: 'yes',
        },
      },
    });

    expect(view.getByTestId('acute-slide-short-form-aa-sec-a8')).toBeTruthy();
    const yesStyle = StyleSheet.flatten(
      view.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a8PersonalAllergy}-option-yes`,
      ).props.style,
    );
    expect(yesStyle.backgroundColor).toBe(SLIDE_COLORS.tealSoft);
    expect(yesStyle.borderColor).toBe(SLIDE_COLORS.teal);

    expect(
      view.getByTestId(
        `question-card-${ACUTE_A_QUESTION_IDS.a8PersonalAllergyDetail}`,
      ),
    ).toBeTruthy();

    await fireEvent.press(
      view.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a8PersonalConditions}-option-atopy`,
      ),
    );
    expect(view.onCheckboxToggle).toHaveBeenCalledWith(
      ACUTE_A_QUESTION_IDS.a8PersonalConditions,
      'atopy',
    );

    await view.unmount();
  });

  it('CR-1: renders A.1 quick onset chips + date picker and A.6 4-column timing grid for live numeric section IDs', async () => {
    const liveA1Section = {
      id: '7',
      title: 'A.1 Thời gian diễn biến',
      filled_by: 'patient' as const,
      order: 2,
      is_required: false,
      questions: [
        {
          id: 'CAP_A1_THOI_GIAN',
          section_id: '7',
          question_text: 'Triệu chứng mày đay xuất hiện từ khi nào?',
          question_type: 'text' as const,
          allow_image: false,
          is_required: false,
          order: 1,
        },
      ],
    };

    const onA1Change = jest.fn();
    const a1View = await render(
      <AcuteSlideSectionRenderer
        section={liveA1Section}
        questions={liveA1Section.questions}
        answers={{}}
        readOnly={false}
        isOffline={false}
        errors={{}}
        onTextChange={onA1Change}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={jest.fn()}
        fallbackRender={() => null}
      />,
    );
    expect(a1View.getByTestId('acute-slide-a1-section')).toBeTruthy();
    await fireEvent.press(
      a1View.getByTestId('question-CAP_A1_THOI_GIAN-option-2_days_ago'),
    );
    expect(onA1Change).toHaveBeenCalledWith(
      'CAP_A1_THOI_GIAN',
      expect.stringMatching(/^2 ngày trước \(\d{2}\/\d{2}\/\d{4}\)$/),
    );
    await a1View.unmount();

    const liveA6Section = {
      id: '12',
      title: 'A.6 Tình trạng nhiễm trùng gần đây',
      filled_by: 'patient' as const,
      order: 7,
      is_required: false,
      questions: [
        {
          id: 'CAP_A6_HO_HAP',
          section_id: '12',
          question_text: 'Gần đây bạn có bị ho không?',
          question_type: 'text' as const,
          allow_image: false,
          is_required: false,
          order: 1,
        },
        {
          id: 'CAP_A6_TIET_NIEU',
          section_id: '12',
          question_text: 'Gần đây bạn có bị tiểu buốt không?',
          question_type: 'text' as const,
          allow_image: false,
          is_required: false,
          order: 2,
        },
      ],
    };

    const onA6Change = jest.fn();
    const a6View = await render(
      <AcuteSlideSectionRenderer
        section={liveA6Section}
        questions={liveA6Section.questions}
        answers={{
          CAP_A6_HO_HAP: {
            question_id: 'CAP_A6_HO_HAP',
            answer_text: 'Trước — Cách 3 ngày',
            answer_value: 'Trước — Cách 3 ngày',
          },
        }}
        readOnly={false}
        isOffline={false}
        errors={{}}
        onTextChange={onA6Change}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={jest.fn()}
        fallbackRender={() => null}
      />,
    );
    expect(a6View.getByTestId('acute-slide-a6-section')).toBeTruthy();
    expect(a6View.getByTestId('a6-note-input-CAP_A6_HO_HAP').props.value).toBe(
      'Cách 3 ngày',
    );
    await fireEvent.press(
      a6View.getByTestId('question-CAP_A6_TIET_NIEU-option-none'),
    );
    expect(onA6Change).toHaveBeenCalledWith('CAP_A6_TIET_NIEU', 'Không');
    await a6View.unmount();
  });

  it('formats live A.1 preset labels with dd/MM/yyyy and keeps backward compatibility for ISO drafts', async () => {
    const fixedNow = new Date(2026, 11, 29);
    const byValue = new Map(LIVE_A1_PRESETS.map(p => [p.value, p]));

    expect(formatLiveA1PresetAnswer(byValue.get('today')!, fixedNow)).toBe(
      'Hôm nay (29/12/2026)',
    );
    expect(formatLiveA1PresetAnswer(byValue.get('2_days_ago')!, fixedNow)).toBe(
      '2 ngày trước (27/12/2026)',
    );
    expect(formatLiveA1PresetAnswer(byValue.get('1_week_ago')!, fixedNow)).toBe(
      '1 tuần (22/12/2026)',
    );
    expect(
      formatLiveA1PresetAnswer(byValue.get('2_to_3_weeks_ago')!, fixedNow),
    ).toBe('2–3 tuần (ước tính từ 12/12/2026)');
    expect(
      formatLiveA1PresetAnswer(byValue.get('4_to_6_weeks_ago')!, fixedNow),
    ).toBe('4–6 tuần (ước tính từ 24/11/2026)');

    const liveA1Section = {
      id: '7',
      title: 'A.1 Thời gian diễn biến',
      filled_by: 'patient' as const,
      order: 2,
      is_required: false,
      questions: [
        {
          id: 'CAP_A1_THOI_GIAN',
          section_id: '7',
          question_text: 'Triệu chứng mày đay xuất hiện từ khi nào?',
          question_type: 'text' as const,
          allow_image: false,
          is_required: false,
          order: 1,
        },
      ],
    };

    // 1. Selecting 4–6 tuần sends range label + estimated date
    const onTextChange = jest.fn();
    const view1 = await render(
      <AcuteSlideSectionRenderer
        section={liveA1Section}
        questions={liveA1Section.questions}
        answers={{}}
        readOnly={false}
        isOffline={false}
        errors={{}}
        onTextChange={onTextChange}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={jest.fn()}
        fallbackRender={() => null}
      />,
    );
    await fireEvent.press(
      view1.getByTestId('question-CAP_A1_THOI_GIAN-option-4_to_6_weeks_ago'),
    );
    expect(onTextChange).toHaveBeenCalledWith(
      'CAP_A1_THOI_GIAN',
      expect.stringMatching(/^4–6 tuần \(ước tính từ \d{2}\/\d{2}\/\d{4}\)$/),
    );
    await view1.unmount();

    // 2. Range answer marks chip selected and passes empty string to DatePickerField
    const onDatePick = jest.fn();
    const view2 = await render(
      <AcuteSlideSectionRenderer
        section={liveA1Section}
        questions={liveA1Section.questions}
        answers={{
          CAP_A1_THOI_GIAN: {
            question_id: 'CAP_A1_THOI_GIAN',
            answer_text: '4–6 tuần (ước tính từ 24/11/2026)',
            answer_value: '4–6 tuần (ước tính từ 24/11/2026)',
          },
        }}
        readOnly={false}
        isOffline={false}
        errors={{}}
        onTextChange={onDatePick}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={jest.fn()}
        fallbackRender={() => null}
      />,
    );
    expect(
      view2.getByTestId('question-CAP_A1_THOI_GIAN-option-4_to_6_weeks_ago')
        .props.accessibilityState.selected,
    ).toBe(true);
    expect(
      view2.getByTestId('question-CAP_A1_THOI_GIAN-option-1_week_ago').props
        .accessibilityState.selected,
    ).toBe(false);
    expect(
      view2.getByTestId('question-input-CAP_A1_THOI_GIAN-display').props
        .children,
    ).toBe('Chọn ngày cụ thể');

    // Selecting a specific date overwrites cleanly to YYYY-MM-DD
    const today = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
    const todayYmd = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(
      today.getDate(),
    )}`;
    await fireEvent.press(view2.getByTestId('question-input-CAP_A1_THOI_GIAN'));
    await fireEvent.press(
      view2.getByTestId('question-input-CAP_A1_THOI_GIAN-today-btn'),
    );
    expect(onDatePick).toHaveBeenCalledWith('CAP_A1_THOI_GIAN', todayYmd);
    await view2.unmount();

    // 3. Backward compatibility with legacy ISO YYYY-MM-DD draft
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    const legacyYmd = `${twoDaysAgo.getFullYear()}-${pad(
      twoDaysAgo.getMonth() + 1,
    )}-${pad(twoDaysAgo.getDate())}`;
    const legacyDisplay = `${pad(twoDaysAgo.getDate())}/${pad(
      twoDaysAgo.getMonth() + 1,
    )}/${twoDaysAgo.getFullYear()}`;

    const view3 = await render(
      <AcuteSlideSectionRenderer
        section={liveA1Section}
        questions={liveA1Section.questions}
        answers={{
          CAP_A1_THOI_GIAN: {
            question_id: 'CAP_A1_THOI_GIAN',
            answer_text: legacyYmd,
            answer_value: legacyYmd,
          },
        }}
        readOnly={false}
        isOffline={false}
        errors={{}}
        onTextChange={jest.fn()}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={jest.fn()}
        fallbackRender={() => null}
      />,
    );
    expect(
      view3.getByTestId('question-CAP_A1_THOI_GIAN-option-2_days_ago').props
        .accessibilityState.selected,
    ).toBe(true);
    expect(
      view3.getByTestId('question-input-CAP_A1_THOI_GIAN-display').props
        .children,
    ).toBe(legacyDisplay);
    await view3.unmount();
  });
});
