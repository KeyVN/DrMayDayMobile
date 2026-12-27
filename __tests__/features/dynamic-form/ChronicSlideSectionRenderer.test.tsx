import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StyleSheet } from 'react-native';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import type {
  DynamicFormAnswerValue,
  TemplateSection,
} from '../../../src/contracts/template.contract';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  ChronicSlideSectionRenderer,
  parseFamilyMemberEntries,
  serializeFamilyMemberEntries,
  type ChronicSlideSectionRendererProps,
} from '../../../src/features/dynamic-form/components/ChronicSlideSectionRenderer';
import {
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';

function getSection(sectionId: string): TemplateSection {
  const section = CHRONIC_B_TEMPLATE_FALLBACK.sections.find(
    s => s.id === sectionId,
  );
  if (!section) {
    throw new Error(`Missing section ${sectionId}`);
  }
  return section;
}

async function renderRenderer(
  sectionId: string,
  overrides: Partial<ChronicSlideSectionRendererProps> = {},
) {
  const section = getSection(sectionId);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  const props: ChronicSlideSectionRendererProps = {
    section,
    questions: section.questions,
    answers: {},
    readOnly: false,
    isOffline: false,
    errors: {},
    onTextChange: jest.fn(),
    onRadioSelect: jest.fn(),
    onCheckboxToggle: jest.fn(),
    onAttachmentsChange: jest.fn(),
    onRedAlertTrigger: jest.fn(),
    fallbackRender: () => null,
    ...overrides,
  };

  const rendered = await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <ChronicSlideSectionRenderer {...props} />
      </ThemeProvider>
    </QueryClientProvider>,
  );

  return {
    props,
    ...rendered,
  };
}

describe('ChronicSlideSectionRenderer (Slide 10–14 parity)', () => {
  afterEach(async () => {
    await cleanup();
  });

  it('renders B.1 with BA MẠN A2 badge, 2 optional text inputs, and warm sand guidance note', async () => {
    const { props } = await renderRenderer('cb-sec-b1');

    expect(screen.getByTestId('chronic-section-b1')).toBeTruthy();
    expect(screen.getByText('BA MẠN A2')).toBeTruthy();
    expect(
      screen.getByText(
        'Không nhớ rõ thì để trống — bác sĩ sẽ đối chiếu lại từ hệ thống.',
      ),
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId(
        `chronic-input-${CHRONIC_B_QUESTION_IDS.b1PreviousDiagnosis}`,
      ),
      'Mày đay mạn tính',
    );
    expect(props.onTextChange).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b1PreviousDiagnosis,
      'Mày đay mạn tính',
    );
  });

  it('renders B.2 stepper defaulting to 14 tuần and 3 manifestation cards', async () => {
    const { props } = await renderRenderer('cb-sec-b2');

    expect(screen.getByTestId('chronic-section-b2')).toBeTruthy();
    expect(screen.getByTestId('chronic-b2-weeks-stepper-value')).toBeTruthy();
    expect(screen.getByText('14')).toBeTruthy();
    expect(screen.getByText('tuần')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('chronic-b2-weeks-stepper-increment'),
    );
    expect(props.onTextChange).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b2TotalWeeks,
      '15',
    );

    await fireEvent.press(
      screen.getByTestId(
        `question-${CHRONIC_B_QUESTION_IDS.b2Manifestation}-option-both`,
      ),
    );
    expect(props.onRadioSelect).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b2Manifestation,
      'cb-opt-b2-both',
      'both',
    );
  });

  it('renders B.3 with photo reuse card from Step 3, grouped trigger chips, and MatrixCardField', async () => {
    const answers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b3WhealPhoto]: {
        question_id: CHRONIC_B_QUESTION_IDS.b3WhealPhoto,
        attachments: [
          {
            id: 'att-step3-1',
            file_url: 'file:///tmp/step3-rash.jpg',
            created_at: '2026-09-02T08:00:00.000Z',
          },
        ],
      },
    };

    await renderRenderer('cb-sec-b3', { answers });

    expect(screen.getByTestId('chronic-section-b3')).toBeTruthy();
    expect(
      screen.getByTestId(
        `chronic-photo-reuse-${CHRONIC_B_QUESTION_IDS.b3WhealPhoto}`,
      ),
    ).toBeTruthy();
    expect(screen.getByText('Dùng lại ảnh đã tải ở Bước 3')).toBeTruthy();
    expect(screen.getByText('CÓ YẾU TỐ KÍCH THÍCH')).toBeTruthy();
    expect(screen.getByText('MA TRẬN')).toBeTruthy();
    expect(
      screen.getByTestId(
        `matrix-cards-${CHRONIC_B_QUESTION_IDS.b3LesionMatrix}`,
      ),
    ).toBeTruthy();
  });

  it('renders B.4 with separated drug triggers, danger red throat/larynx chip calling onRedAlertTrigger, 2 count boxes, and duration cards', async () => {
    const onRedAlertTrigger = jest.fn();
    const { props } = await renderRenderer('cb-sec-b4', { onRedAlertTrigger });

    expect(screen.getByTestId('chronic-section-b4')).toBeTruthy();
    expect(screen.getByText('SAU KHI DÙNG THUỐC')).toBeTruthy();
    expect(screen.getByText('TỔNG SỐ LẦN')).toBeTruthy();
    expect(screen.getByText('PHẢI ĐẾN VIỆN')).toBeTruthy();
    expect(screen.getByText('Khi KHÔNG dùng thuốc')).toBeTruthy();
    expect(screen.getByText('Khi CÓ dùng thuốc')).toBeTruthy();

    const throatChip = screen.getByTestId(
      `chronic-chip-${CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations}-throat_larynx`,
    );
    await fireEvent.press(throatChip);
    expect(props.onCheckboxToggle).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
      'throat_larynx',
    );
    expect(onRedAlertTrigger).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(
      screen.getByTestId(
        `chronic-input-${CHRONIC_B_QUESTION_IDS.b4TotalEpisodesCount}`,
      ),
      '6',
    );
    expect(props.onTextChange).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b4TotalEpisodesCount,
      '6',
    );
  });

  it('triggers red alert in B.4 when airway symptom is selected while throat_larynx is already checked', async () => {
    const onRedAlertTrigger = jest.fn();
    const answers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations]: {
        question_id: CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
        answer_value: JSON.stringify(['throat_larynx']),
      },
    };

    await renderRenderer('cb-sec-b4', { answers, onRedAlertTrigger });

    await fireEvent.press(
      screen.getByTestId(
        `chronic-chip-${CHRONIC_B_QUESTION_IDS.b4AirwaySymptoms}-dyspnea`,
      ),
    );
    expect(onRedAlertTrigger).toHaveBeenCalledWith(
      expect.stringContaining('phản vệ'),
    );
  });

  it('renders B.5 numeric boxes and B.6 MedicationListField', async () => {
    await renderRenderer('cb-sec-b5');
    expect(screen.getByTestId('chronic-section-b5')).toBeTruthy();
    expect(screen.getByText('TUỔI KHỞI PHÁT')).toBeTruthy();
    expect(screen.getByText('SỐ ĐỢT TRƯỚC')).toBeTruthy();

    await renderRenderer('cb-sec-b6');
    expect(screen.getByTestId('chronic-section-b6')).toBeTruthy();
    expect(
      screen.getByTestId(
        `medication-list-${CHRONIC_B_QUESTION_IDS.b6MedicationList}`,
      ),
    ).toBeTruthy();
  });

  it('renders B.7 with 7 compact rows and highlights Step 3 prefilled allergy/anaphylaxis rows in #EEF4F4', async () => {
    const answers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]: {
        question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        answer_value: 'yes',
      },
      [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail]: {
        question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergyDetail,
        answer_text: 'tôm biển',
      },
      [CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]: {
        question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
        answer_value: 'yes',
      },
    };

    await renderRenderer('cb-sec-b7', {
      answers,
      prefilledQuestionIds: [
        CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
      ],
    });

    expect(screen.getByTestId('chronic-section-b7')).toBeTruthy();
    const allergyRow = screen.getByTestId(
      `chronic-b7-row-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
    );
    const anaphylaxisRow = screen.getByTestId(
      `chronic-b7-row-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}`,
    );
    const thyroidRow = screen.getByTestId(
      `chronic-b7-row-${CHRONIC_B_QUESTION_IDS.b7ThyroidDisease}`,
    );

    expect(StyleSheet.flatten(allergyRow.props.style).backgroundColor).toBe(
      '#EEF4F4',
    );
    expect(StyleSheet.flatten(anaphylaxisRow.props.style).backgroundColor).toBe(
      '#EEF4F4',
    );
    expect(StyleSheet.flatten(thyroidRow.props.style).backgroundColor).toBe(
      '#FFFFFF',
    );
    expect(
      screen.getByTestId(
        `chronic-b7-prefill-note-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
      ).props.children,
    ).toContain('tôm biển');
    expect(
      screen.getByTestId(
        `chronic-b7-prefill-note-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}`,
      ).props.children,
    ).toContain('Đã lấy từ Bước 3');
  });

  it('CR-6: does NOT highlight B.7 row in #EEF4F4 when answer was selected manually without Step 3 prefill', async () => {
    const answers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]: {
        question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        answer_value: 'no',
      },
    };

    await renderRenderer('cb-sec-b7', {
      answers,
      prefilledQuestionIds: [],
    });

    const allergyRow = screen.getByTestId(
      `chronic-b7-row-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
    );
    expect(StyleSheet.flatten(allergyRow.props.style).backgroundColor).toBe(
      '#FFFFFF',
    );
    expect(
      screen.queryByTestId(
        `chronic-b7-prefill-note-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
      ),
    ).toBeNull();
  });

  it('renders B.8 repeatable family member cards and preserves backward-compatible legacy text parsing', async () => {
    const legacyParsed = parseFamilyMemberEntries('Mẹ bị hen phế quản');
    expect(legacyParsed).toEqual([
      {
        id: 'fam-1',
        relation: '',
        condition: '',
        note: 'Mẹ bị hen phế quản',
      },
    ]);

    const jsonSample = serializeFamilyMemberEntries([
      {
        id: 'fam-1',
        relation: 'Mẹ',
        condition: 'Hen phế quản',
        note: 'Từ nhỏ',
      },
    ]);
    expect(parseFamilyMemberEntries(jsonSample)).toEqual([
      {
        id: 'fam-1',
        relation: 'Mẹ',
        condition: 'Hen phế quản',
        note: 'Từ nhỏ',
      },
    ]);

    const { props } = await renderRenderer('cb-sec-b8', {
      answers: {
        [CHRONIC_B_QUESTION_IDS.b8FamilyHistory]: {
          question_id: CHRONIC_B_QUESTION_IDS.b8FamilyHistory,
          answer_value: 'yes',
        },
        [CHRONIC_B_QUESTION_IDS.b8FamilyHistoryDetail]: {
          question_id: CHRONIC_B_QUESTION_IDS.b8FamilyHistoryDetail,
          answer_text: jsonSample,
        },
      },
    });

    expect(screen.getByTestId('chronic-section-b8')).toBeTruthy();
    expect(screen.getByText('Người 1')).toBeTruthy();
    expect(screen.getByTestId('chronic-b8-relation-0').props.value).toBe('Mẹ');

    await fireEvent.press(screen.getByTestId('chronic-b8-add-member'));
    expect(props.onTextChange).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b8FamilyHistoryDetail,
      expect.stringContaining('"id":"fam-2"'),
    );
  });

  it('delegates B.9 and B.10 sections to fallbackRender', async () => {
    const fallbackB9 = jest.fn(() => null);
    await renderRenderer('cb-sec-b9', { fallbackRender: fallbackB9 });
    expect(fallbackB9).toHaveBeenCalledTimes(1);

    const fallbackB10 = jest.fn(() => null);
    await renderRenderer('cb-sec-b10', { fallbackRender: fallbackB10 });
    expect(fallbackB10).toHaveBeenCalledTimes(1);
  });
});
