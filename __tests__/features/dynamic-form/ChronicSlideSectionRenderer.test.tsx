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

  it('renders B.1 with 2 optional text inputs and warm sand guidance note', async () => {
    const { props } = await renderRenderer('cb-sec-b1');

    expect(screen.getByTestId('chronic-section-b1')).toBeTruthy();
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

  it('renders B.3 across 4 sub-steps (1/4..4/4) with photo reuse, grouped triggers, matrix, and aggravating factors', async () => {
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

    // Sub-step 1/4: active binary + dashed reuse card + Chụp ảnh mới + 3 single-select locations
    const sub0 = await renderRenderer('cb-sec-b3', {
      answers,
      subStepIndex: 0,
    });
    expect(sub0.getByTestId('chronic-section-b3')).toBeTruthy();
    expect(
      sub0.getByTestId(
        `chronic-photo-reuse-${CHRONIC_B_QUESTION_IDS.b3WhealPhoto}`,
      ),
    ).toBeTruthy();
    expect(sub0.getByText('Dùng lại ảnh đã tải ở Bước 3')).toBeTruthy();
    expect(sub0.getByText('Chụp ảnh mới')).toBeTruthy();
    expect(sub0.getByText('Khắp cơ thể, không cố định')).toBeTruthy();
    await sub0.unmount();

    // Sub-step 2/4: spontaneous + trigger chips + 1-row 3-button sand box
    const sub1 = await renderRenderer('cb-sec-b3', {
      answers,
      subStepIndex: 1,
    });
    expect(sub1.getByText('CÓ YẾU TỐ KÍCH THÍCH')).toBeTruthy();
    expect(sub1.getByText('Ngẫu nhiên')).toBeTruthy();
    expect(sub1.getByText('Kích thích')).toBeTruthy();
    expect(sub1.getByText('Tương đương')).toBeTruthy();
    await sub1.unmount();

    // Sub-step 3/4: matrix cards
    const sub2 = await renderRenderer('cb-sec-b3', {
      answers,
      subStepIndex: 2,
    });
    expect(
      sub2.getByTestId(`matrix-cards-${CHRONIC_B_QUESTION_IDS.b3LesionMatrix}`),
    ).toBeTruthy();
    expect(sub2.getByText('HAY XUẤT HIỆN')).toBeTruthy();
    await sub2.unmount();

    // Sub-step 4/4: aggravating factors
    const sub3 = await renderRenderer('cb-sec-b3', {
      answers,
      subStepIndex: 3,
    });
    expect(sub3.getByText('Điều gì khiến sẩn phù nặng hơn?')).toBeTruthy();
    await sub3.unmount();
  });

  it('renders B.4 across 3 sub-steps (1/3..3/3) with separated drugs, danger red throat chip, 2 count boxes, and 7/6 duration chips', async () => {
    const onRedAlertTrigger = jest.fn();

    const sub0 = await renderRenderer('cb-sec-b4', {
      subStepIndex: 0,
      onRedAlertTrigger,
    });
    expect(sub0.getByText('SAU KHI DÙNG THUỐC')).toBeTruthy();
    await sub0.unmount();

    const sub1 = await renderRenderer('cb-sec-b4', {
      subStepIndex: 1,
      onRedAlertTrigger,
    });
    expect(sub1.getByText('TỔNG SỐ LẦN')).toBeTruthy();
    expect(sub1.getByText('PHẢI ĐẾN VIỆN')).toBeTruthy();

    const throatChip = sub1.getByTestId(
      `chronic-chip-${CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations}-throat_larynx`,
    );
    await fireEvent.press(throatChip);
    expect(sub1.props.onCheckboxToggle).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
      'throat_larynx',
    );
    expect(onRedAlertTrigger).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(
      sub1.getByTestId(
        `chronic-input-${CHRONIC_B_QUESTION_IDS.b4TotalEpisodesCount}`,
      ),
      '6',
    );
    expect(sub1.props.onTextChange).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b4TotalEpisodesCount,
      '6',
    );
    await sub1.unmount();

    const sub2 = await renderRenderer('cb-sec-b4', {
      subStepIndex: 2,
      onRedAlertTrigger,
    });
    expect(sub2.getByText('Khi KHÔNG dùng thuốc')).toBeTruthy();
    expect(sub2.getByText('Khi CÓ dùng thuốc')).toBeTruthy();
    expect(sub2.getByText('>72h')).toBeTruthy();
    expect(sub2.getByText('>48h')).toBeTruthy();
    expect(sub2.getByText('Sẩn phù')).toBeTruthy();
    expect(sub2.getByText('Phù mạch')).toBeTruthy();
    expect(sub2.getByText('Đồng thời')).toBeTruthy();
    await sub2.unmount();
  });

  it('triggers red alert in B.4 when airway symptom is selected while throat_larynx is already checked', async () => {
    const onRedAlertTrigger = jest.fn();
    const answers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations]: {
        question_id: CHRONIC_B_QUESTION_IDS.b4AngioedemaLocations,
        answer_value: JSON.stringify(['throat_larynx']),
      },
    };

    await renderRenderer('cb-sec-b4', {
      subStepIndex: 1,
      answers,
      onRedAlertTrigger,
    });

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
    expect(StyleSheet.flatten(allergyRow.props.style).borderColor).toBe(
      '#B7D5D8',
    );
    expect(StyleSheet.flatten(anaphylaxisRow.props.style).backgroundColor).toBe(
      '#EEF4F4',
    );
    expect(StyleSheet.flatten(thyroidRow.props.style).backgroundColor).toBe(
      '#FFFFFF',
    );
    const allergyPill = screen.getByTestId(
      `chronic-b7-cycle-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
    );
    expect(StyleSheet.flatten(allergyPill.props.style).borderColor).toBe(
      '#1F7D86',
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

  it('P1-2: does not fake-select generalized on B.3a when answers are empty', async () => {
    await renderRenderer('cb-sec-b3', {
      subStepIndex: 0,
      answers: {},
    });

    const genBtn = screen.getByTestId(
      `chronic-option-${CHRONIC_B_QUESTION_IDS.b3WhealLocations}-generalized`,
    );
    expect(genBtn.props.accessibilityState?.selected).toBe(false);
    expect(genBtn.props.accessibilityState?.checked).toBe(false);
  });

  it('B.7: tapping row text opens Có | Không | Không rõ options, shows Chưa chọn ▾ when empty, keeps cycle pill working, and auto-expands on error', async () => {
    const { props } = await renderRenderer('cb-sec-b7', {
      answers: {},
      prefilledQuestionIds: [],
    });

    const anaPill = screen.getByTestId(
      `chronic-b7-cycle-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}`,
    );
    expect(screen.getAllByText('Chưa chọn ▾').length).toBeGreaterThanOrEqual(7);

    // Pill cycling still works
    await fireEvent.press(anaPill);
    expect(props.onRadioSelect).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
      expect.any(String),
      'yes',
    );

    // Tap directly on row text when empty -> expands 3 inline options
    await fireEvent.press(screen.getByText('Đã từng bị phản vệ'));
    expect(
      screen.getByTestId(
        `chronic-b7-options-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}`,
      ),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId(
        `question-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}-option-no`,
      ),
    );
    expect(props.onRadioSelect).toHaveBeenCalledWith(
      CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
      expect.any(String),
      'no',
    );

    await cleanup();

    // Auto-expand when row has validation error
    await renderRenderer('cb-sec-b7', {
      answers: {},
      errors: {
        [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]: 'Vui lòng chọn mục này',
      },
    });
    expect(
      screen.getByTestId(
        `chronic-b7-options-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
      ),
    ).toBeTruthy();
  });

  it('B.7: does NOT highlight row in #EEF4F4 when prefilled value is unknown or empty without detail', async () => {
    const answers: Record<string, DynamicFormAnswerValue> = {
      [CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy]: {
        question_id: CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        answer_value: 'unknown',
      },
      [CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory]: {
        question_id: CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
        answer_value: 'unknown',
      },
    };

    await renderRenderer('cb-sec-b7', {
      answers,
      prefilledQuestionIds: [
        CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy,
        CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory,
      ],
    });

    const allergyRow = screen.getByTestId(
      `chronic-b7-row-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
    );
    const anaRow = screen.getByTestId(
      `chronic-b7-row-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}`,
    );
    expect(StyleSheet.flatten(allergyRow.props.style).backgroundColor).toBe(
      '#FFFFFF',
    );
    expect(StyleSheet.flatten(anaRow.props.style).backgroundColor).toBe(
      '#FFFFFF',
    );
    expect(
      screen.queryByTestId(
        `chronic-b7-prefill-note-${CHRONIC_B_QUESTION_IDS.b7DrugFoodAllergy}`,
      ),
    ).toBeNull();
    expect(
      screen.queryByTestId(
        `chronic-b7-prefill-note-${CHRONIC_B_QUESTION_IDS.b7AnaphylaxisHistory}`,
      ),
    ).toBeNull();
  });

  it('B.7: renders compact 7-row UI for live MAN_TU_KHAI section (MAN_B7_* with co/khong/khong_ro)', async () => {
    const liveSection: TemplateSection = {
      id: '23',
      title: 'B.7 Tiền sử bản thân',
      filled_by: 'patient',
      order: 7,
      is_required: false,
      questions: [
        {
          id: 'MAN_B7_PHAN_VE',
          question_text: 'Đã từng bị phản vệ?',
          question_type: 'radio',
          allow_image: false,
          is_required: false,
          options: [
            {
              id: 'o1',
              option_value: 'co',
              option_label: 'Có (ghi rõ)',
              trigger_image_upload: false,
            },
            {
              id: 'o2',
              option_value: 'khong',
              option_label: 'Không',
              trigger_image_upload: false,
            },
            {
              id: 'o3',
              option_value: 'khong_ro',
              option_label: 'Không rõ',
              trigger_image_upload: false,
            },
          ],
        },
      ],
    };
    const onRadioSelect = jest.fn();
    await render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ThemeProvider>
          <ChronicSlideSectionRenderer
            section={liveSection}
            questions={liveSection.questions}
            answers={{}}
            readOnly={false}
            isOffline={false}
            errors={{}}
            onTextChange={jest.fn()}
            onRadioSelect={onRadioSelect}
            onCheckboxToggle={jest.fn()}
            onAttachmentsChange={jest.fn()}
            fallbackRender={() => null}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('chronic-section-b7')).toBeTruthy();
    expect(screen.getByText('Chưa chọn ▾')).toBeTruthy();

    await fireEvent.press(screen.getByText('Đã từng bị phản vệ'));
    expect(
      screen.getByTestId('chronic-b7-options-MAN_B7_PHAN_VE'),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('question-MAN_B7_PHAN_VE-option-co'),
    );
    expect(onRadioSelect).toHaveBeenCalledWith('MAN_B7_PHAN_VE', 'o1', 'co');
  });

  it('B.6: renders Slide 13 card UI for live MAN_TU_KHAI section (MAN_B6_*) and updates MAN_B6_CHI_TIET', async () => {
    const liveSection: TemplateSection = {
      id: '22',
      title: 'B.6 Thuốc đã dùng trước khám',
      filled_by: 'patient',
      order: 6,
      is_required: false,
      questions: [
        {
          id: 'MAN_B6_DA_DIEU_TRI',
          question_text: 'Trước khi đến khám lần này...',
          question_type: 'radio',
          allow_image: false,
          is_required: false,
          options: [
            {
              id: '199',
              option_value: 'co',
              option_label: 'Có',
              trigger_image_upload: false,
            },
            {
              id: '200',
              option_value: 'khong',
              option_label: 'Không',
              trigger_image_upload: false,
            },
            {
              id: '201',
              option_value: 'khong_ro',
              option_label: 'Không rõ',
              trigger_image_upload: false,
            },
          ],
        },
        {
          id: 'MAN_B6_CHI_TIET',
          question_text: 'Hãy ghi rõ từng thuốc...',
          question_type: 'text',
          allow_image: false,
          is_required: false,
        },
        {
          id: 'MAN_B6_ANH_THUOC',
          question_text: 'Chụp ảnh vỏ thuốc / đơn thuốc cũ',
          question_type: 'image_upload',
          allow_image: true,
          is_required: false,
        },
      ],
    };
    const onRadioSelect = jest.fn();
    const onTextChange = jest.fn();
    await render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ThemeProvider>
          <ChronicSlideSectionRenderer
            section={liveSection}
            questions={liveSection.questions}
            answers={{
              MAN_B6_DA_DIEU_TRI: {
                question_id: 'MAN_B6_DA_DIEU_TRI',
                answer_value: 'co',
              },
            }}
            readOnly={false}
            isOffline={false}
            errors={{}}
            onTextChange={onTextChange}
            onRadioSelect={onRadioSelect}
            onCheckboxToggle={jest.fn()}
            onAttachmentsChange={jest.fn()}
            fallbackRender={() => null}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('chronic-section-b6')).toBeTruthy();
    expect(screen.getByTestId('medication-list-MAN_B6_CHI_TIET')).toBeTruthy();
    expect(screen.getByText('Thuốc 1')).toBeTruthy();
    expect(screen.getByTestId('medication-add-MAN_B6_CHI_TIET')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('question-MAN_B6_DA_DIEU_TRI-option-co'),
    );
    expect(onRadioSelect).toHaveBeenCalledWith(
      'MAN_B6_DA_DIEU_TRI',
      '199',
      'co',
    );

    await fireEvent.changeText(
      screen.getByTestId('medication-name-MAN_B6_CHI_TIET-0'),
      'Loratadin 10mg',
    );
    expect(onTextChange).toHaveBeenCalledWith(
      'MAN_B6_CHI_TIET',
      expect.stringContaining('Loratadin 10mg'),
    );
  });

  it('B.8: renders Slide 14 repeatable family member UI for live MAN_TU_KHAI section (MAN_B8_*) with concise Có label', async () => {
    const liveSection: TemplateSection = {
      id: '24',
      title: 'B.8 Tiền sử gia đình',
      filled_by: 'patient',
      order: 8,
      is_required: false,
      questions: [
        {
          id: 'MAN_B8_CO',
          question_text: 'Trong gia đình bạn...',
          question_type: 'radio',
          allow_image: false,
          is_required: false,
          options: [
            {
              id: '223',
              option_value: 'co',
              option_label: 'Có (ghi rõ)',
              trigger_image_upload: false,
            },
            {
              id: '224',
              option_value: 'khong',
              option_label: 'Không',
              trigger_image_upload: false,
            },
            {
              id: '225',
              option_value: 'khong_ro',
              option_label: 'Không rõ',
              trigger_image_upload: false,
            },
          ],
        },
        {
          id: 'MAN_B8_GHI_RO',
          question_text: 'Ghi rõ...',
          question_type: 'text',
          allow_image: false,
          is_required: false,
        },
      ],
    };
    const onRadioSelect = jest.fn();
    const onTextChange = jest.fn();
    await render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ThemeProvider>
          <ChronicSlideSectionRenderer
            section={liveSection}
            questions={liveSection.questions}
            answers={{
              MAN_B8_CO: {
                question_id: 'MAN_B8_CO',
                answer_value: 'co',
              },
            }}
            readOnly={false}
            isOffline={false}
            errors={{}}
            onTextChange={onTextChange}
            onRadioSelect={onRadioSelect}
            onCheckboxToggle={jest.fn()}
            onAttachmentsChange={jest.fn()}
            fallbackRender={() => null}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('chronic-section-b8')).toBeTruthy();
    expect(screen.getByText('Có')).toBeTruthy();
    expect(screen.queryByText('Có (ghi rõ)')).toBeNull();
    expect(screen.getByText('Người 1')).toBeTruthy();
    expect(
      screen.getByText(
        'Bản mới gộp 3 câu cũ (mày đay mạn / tự miễn / cơ địa) thành một câu chung, phần chi tiết ghi ở trường phụ.',
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('question-MAN_B8_CO-option-co'));
    expect(onRadioSelect).toHaveBeenCalledWith('MAN_B8_CO', '223', 'co');

    await fireEvent.changeText(
      screen.getByTestId('chronic-b8-relation-0'),
      'Mẹ',
    );
    expect(onTextChange).toHaveBeenCalledWith(
      'MAN_B8_GHI_RO',
      expect.stringContaining('"relation":"Mẹ"'),
    );
  });
});
