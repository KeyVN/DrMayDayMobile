import React from 'react';
import { StyleSheet, Text } from 'react-native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import type { Template } from '../../../src/contracts/template.contract';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  getMockAnswerImageStore,
  resetDynamicFormMocks,
} from '../../../src/features/dynamic-form/api/templateMock';
import { templateRepository } from '../../../src/features/dynamic-form/api/templateRepository';
import { DynamicFormWizard } from '../../../src/features/dynamic-form/components/DynamicFormWizard';
import {
  ACUTE_A_QUESTION_IDS,
  ACUTE_A_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/acuteATemplateFallback';
import {
  CHRONIC_B_MANIFESTATION_VALUES,
  CHRONIC_B_QUESTION_IDS,
  CHRONIC_B_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';
import {
  clearMediaMockStore,
  uploadMediaMock,
} from '../../../src/features/media/api/mediaMock';
import { mediaRepository } from '../../../src/features/media/api/mediaRepository';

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

async function renderWizard(
  props: React.ComponentProps<typeof DynamicFormWizard>,
) {
  const client = createTestQueryClient();
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <DynamicFormWizard {...props} />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('DynamicFormWizard (AC1 - AC5)', () => {
  let standardTemplate: Template;
  let benchmarkTemplate: Template;

  beforeEach(async () => {
    onlineManager.setOnline(true);
    clearMedicalCache();
    resetDynamicFormMocks();
    clearMediaMockStore();
    jest.clearAllMocks();
    standardTemplate = await templateRepository.getTemplateById(
      'tmpl-urticaria-v1',
    );
    benchmarkTemplate = await templateRepository.getTemplateById(
      'tmpl-benchmark-50',
    );
  });

  afterEach(() => {
    clearMedicalCache();
    onlineManager.setOnline(true);
  });

  it('filters sections by role and renders doctor read-only view for patient sections (AC1)', async () => {
    const patScreen = await renderWizard({
      template: standardTemplate,
      role: 'patient',
      onSubmit: jest.fn(),
    });
    expect(
      patScreen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 1 / 2');
    expect(patScreen.queryByTestId('dynamic-form-readonly-badge')).toBeNull();
    await patScreen.unmount();

    const docScreen = await renderWizard({
      template: standardTemplate,
      role: 'doctor',
      onSubmit: jest.fn(),
    });
    expect(
      docScreen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 1 / 3');
    expect(docScreen.getByTestId('dynamic-form-readonly-badge')).toBeTruthy();

    await fireEvent.press(docScreen.getByTestId('dynamic-form-next-btn'));
    expect(
      docScreen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 2 / 3');
    await docScreen.unmount();
  });

  it('triggers image upload bound to option_value (ansimg01) and unlinks (ansimg04) without deleting physical file (AC2)', async () => {
    const att = await uploadMediaMock({
      uri: 'file:///tmp/rash-photo.jpg',
      fileName: 'rash-photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 12000,
    });

    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/rash-2.jpg',
          fileName: 'rash-2.jpg',
          type: 'image/jpeg',
          fileSize: 15000,
        },
      ],
    });

    const screen = await renderWizard({
      template: standardTemplate,
      role: 'patient',
      medicalRecordId: 'mr-100',
      initialAnswers: [
        {
          question_id: 'q-has-rash',
          question_option_id: 'opt-rash-yes',
          answer_value: 'yes',
          attachments: [att],
        },
      ],
      onSubmit: jest.fn(),
    });

    expect(
      await screen.findByTestId('question-trigger-hint-q-has-rash'),
    ).toBeTruthy();
    expect(screen.getByTestId('media-picker-q-has-rash')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      const links = getMockAnswerImageStore();
      expect(links.some(l => l.option_value === 'yes')).toBe(true);
    });

    const linked = getMockAnswerImageStore().find(
      l => l.option_value === 'yes',
    )!;
    await fireEvent.press(screen.getByLabelText('Xóa rash-2.jpg'));
    await waitFor(() => {
      expect(getMockAnswerImageStore()).toHaveLength(0);
    });
    const stillExists = await mediaRepository.getMediaAttachment(
      linked.attachment_id,
    );
    expect(stillExists.id).toBe(linked.attachment_id);
    await screen.unmount();
  });

  it('handles A -> B -> C branching, preserves & restores values, and strips hidden answers on submit (AC3 & AC4)', async () => {
    const onSubmit = jest.fn();
    const screen = await renderWizard({
      template: standardTemplate,
      role: 'patient',
      onSubmit,
    });

    const onsetInput = await screen.findByTestId('question-input-q-onset-date');
    await fireEvent.changeText(onsetInput, '2026-02-30');
    await fireEvent.changeText(
      screen.getByTestId('question-input-q-itch-days'),
      'abc',
    );
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));

    expect(
      screen.getByTestId('question-input-q-onset-date-error'),
    ).toBeTruthy();
    expect(screen.getByTestId('question-input-q-itch-days-error')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('question-input-q-onset-date'),
      '2026-05-10',
    );
    await fireEvent.changeText(
      screen.getByTestId('question-input-q-itch-days'),
      '4',
    );

    await fireEvent.press(screen.getByTestId('question-q-has-rash-option-yes'));
    expect(screen.getByTestId('question-card-q-rash-severity')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('question-q-rash-severity-option-severe'),
    );
    expect(screen.getByTestId('question-card-q-rash-note')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByTestId('question-input-q-rash-note'),
      'Lan toàn thân',
    );

    await fireEvent.press(screen.getByTestId('question-q-has-rash-option-no'));
    expect(screen.queryByTestId('question-card-q-rash-severity')).toBeNull();
    expect(screen.queryByTestId('question-card-q-rash-note')).toBeNull();

    await fireEvent.press(screen.getByTestId('question-q-has-rash-option-yes'));
    expect(screen.getByTestId('question-card-q-rash-note')).toBeTruthy();
    expect(screen.getByTestId('question-input-q-rash-note').props.value).toBe(
      'Lan toàn thân',
    );

    await fireEvent.press(screen.getByTestId('question-q-has-rash-option-no'));
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));

    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 2 / 2');
    await fireEvent.press(screen.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const submittedIds = (
      onSubmit.mock.calls[0][0] as Array<{ question_id: string }>
    ).map(a => a.question_id);
    expect(submittedIds).not.toContain('q-rash-severity');
    expect(submittedIds).not.toContain('q-rash-note');
    await screen.unmount();
  });

  it('meets < 500ms Jest regression benchmark for 50-question multi-section render & step switch (AC5)', async () => {
    const startRender = Date.now();
    const screen = await renderWizard({
      template: benchmarkTemplate,
      role: 'patient',
      onSubmit: jest.fn(),
    });
    const renderDurationMs = Date.now() - startRender;

    await fireEvent.press(
      await screen.findByTestId('question-bench-q-1-option-no'),
    );
    const startSwitch = Date.now();
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    const switchDurationMs = Date.now() - startSwitch;

    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 2 / 4');
    expect(renderDurationMs).toBeLessThan(500);
    expect(switchDurationMs).toBeLessThan(500);
    await screen.unmount();
  });

  it('strips backend "Ví dụ:" / "VD:" hints and allows selecting a date via DatePickerField calendar', async () => {
    const customTemplate: Template = {
      ...standardTemplate,
      sections: [
        {
          ...standardTemplate.sections[0],
          questions: [
            {
              ...standardTemplate.sections[0].questions[0],
              placeholder: 'Ví dụ: 2026-01-15',
              help_text: 'VD: chọn ngày khởi phát gần nhất',
            },
            {
              ...standardTemplate.sections[0].questions[1],
              placeholder: 'VD: 7',
              help_text: 'Ví dụ: số ngày ngứa liên tục',
            },
            {
              ...standardTemplate.sections[0].questions[2],
              help_text: 'Ví dụ: chọn Có nếu có mảng sẩn',
            },
          ],
        },
      ],
    };

    const onSubmit = jest.fn();
    const screen = await renderWizard({
      template: customTemplate,
      role: 'patient',
      onSubmit,
    });

    expect(screen.queryByText(/Ví dụ:/i)).toBeNull();
    expect(screen.queryByText(/VD:/i)).toBeNull();
    expect(screen.queryByTestId('question-help-q-has-rash')).toBeNull();
    expect(
      screen.getByTestId('question-input-q-onset-date-display'),
    ).toHaveTextContent('Chọn ngày');
    expect(
      screen.getByTestId('question-input-q-itch-days').props.placeholder,
    ).toBeUndefined();

    await fireEvent.press(screen.getByTestId('question-input-q-onset-date'));
    await fireEvent.press(
      screen.getByTestId('question-input-q-onset-date-today-btn'),
    );
    expect(
      screen.getByTestId('question-input-q-onset-date-display'),
    ).not.toHaveTextContent('Chọn ngày');
    await screen.unmount();
  });

  it('renders headerContent inside ScrollView, supports disableInnerScroll, and hides empty readOnly footer', async () => {
    const singleStepTemplate: Template = {
      ...standardTemplate,
      sections: [standardTemplate.sections[0]],
    };

    const scrollableView = await renderWizard({
      template: singleStepTemplate,
      role: 'patient',
      readOnly: true,
      headerContent: <Text testID="wizard-custom-header">Tóm tắt</Text>,
      onSubmit: jest.fn(),
    });

    expect(scrollableView.getByTestId('wizard-custom-header')).toBeTruthy();
    expect(scrollableView.getByTestId('dynamic-form-scroll')).toBeTruthy();
    expect(scrollableView.queryByTestId('dynamic-form-prev-btn')).toBeNull();
    expect(scrollableView.queryByTestId('dynamic-form-next-btn')).toBeNull();
    expect(scrollableView.queryByTestId('dynamic-form-submit-btn')).toBeNull();
    await scrollableView.unmount();

    const inlineView = await renderWizard({
      template: singleStepTemplate,
      role: 'patient',
      disableInnerScroll: true,
      headerContent: <Text testID="wizard-inline-header">Inline</Text>,
      onSubmit: jest.fn(),
    });

    expect(inlineView.getByTestId('wizard-inline-header')).toBeTruthy();
    expect(inlineView.queryByTestId('dynamic-form-scroll')).toBeNull();
    await inlineView.unmount();

    const doctorOnlyTemplate: Template = {
      ...standardTemplate,
      sections: standardTemplate.sections.map(section => ({
        ...section,
        filled_by: 'doctor',
      })),
    };
    const emptyWithHeader = await renderWizard({
      template: doctorOnlyTemplate,
      role: 'patient',
      headerContent: <Text testID="wizard-empty-header">Header</Text>,
      onSubmit: jest.fn(),
    });
    expect(emptyWithHeader.getByTestId('wizard-empty-header')).toBeTruthy();
    expect(
      emptyWithHeader.getByTestId('dynamic-form-empty-empty'),
    ).toBeTruthy();
    await emptyWithHeader.unmount();
  });

  it('loads saved answer images, counts savedCount in MediaPickerStrip, and unlinks saved image on delete', async () => {
    const savedAtt = await uploadMediaMock({
      uri: 'file:///tmp/saved-rash.jpg',
      fileName: 'saved-rash.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 11000,
    });
    await templateRepository.linkAnswerImage({
      medical_record_id: 'mr-saved-1',
      question_id: 'q-has-rash',
      option_value: 'yes',
      attachment: savedAtt,
      max_images: 3,
    });

    const screen = await renderWizard({
      template: standardTemplate,
      role: 'patient',
      medicalRecordId: 'mr-saved-1',
      initialAnswers: [
        {
          question_id: 'q-has-rash',
          question_option_id: 'opt-rash-yes',
          answer_value: 'yes',
        },
      ],
      onSubmit: jest.fn(),
    });

    expect(
      await screen.findByTestId(`saved-attachment-q-has-rash-${savedAtt.id}`),
    ).toBeTruthy();
    expect(screen.getByTestId('media-picker-counter')).toHaveTextContent('1/2');

    await fireEvent.press(
      screen.getByTestId(`unlink-attachment-${savedAtt.id}`),
    );

    await waitFor(() => {
      expect(
        screen.queryByTestId(`saved-attachment-q-has-rash-${savedAtt.id}`),
      ).toBeNull();
    });
    expect(screen.getByTestId('media-picker-counter')).toHaveTextContent('0/2');
    expect(getMockAnswerImageStore()).toHaveLength(0);
    await screen.unmount();
  });

  it('allows doctor to edit and validate patient sections when allowEditPatientSections is true', async () => {
    const onSubmit = jest.fn();
    const docEditView = await renderWizard({
      template: standardTemplate,
      role: 'doctor',
      allowEditPatientSections: true,
      onSubmit,
    });

    expect(docEditView.queryByTestId('dynamic-form-readonly-badge')).toBeNull();

    // Required patient fields block advancing to next step when empty
    await fireEvent.press(docEditView.getByTestId('dynamic-form-next-btn'));
    expect(
      docEditView.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 1 / 3');

    await fireEvent.changeText(
      docEditView.getByTestId('question-input-q-onset-date'),
      '2026-12-01',
    );
    await fireEvent.changeText(
      docEditView.getByTestId('question-input-q-itch-days'),
      '3',
    );
    await fireEvent.press(
      docEditView.getByTestId('question-q-has-rash-option-no'),
    );

    await fireEvent.press(docEditView.getByTestId('dynamic-form-next-btn'));
    expect(
      docEditView.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 2 / 3');

    await fireEvent.press(docEditView.getByTestId('dynamic-form-next-btn'));
    expect(
      docEditView.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 3 / 3');

    await fireEvent.changeText(
      docEditView.getByTestId('question-input-q-doctor-diagnosis'),
      'Mề đay cấp tính',
    );
    await fireEvent.press(docEditView.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    const submitted = onSubmit.mock.calls[0][0];
    expect(
      submitted.find(
        (item: { question_id: string }) => item.question_id === 'q-onset-date',
      )?.answer_value,
    ).toBe('2026-12-01');
    await docEditView.unmount();
  });

  it('restores initialDraft, shows saved draft timestamp, debounces autosave, and clears draft on button press', async () => {
    const onDraftSave = jest.fn();
    const onClearDraft = jest.fn();
    const updatedAt = '2026-12-20T09:05:00.000Z';
    const expectedDate = new Date(updatedAt);
    const expectedTime = `${String(expectedDate.getHours()).padStart(
      2,
      '0',
    )}:${String(expectedDate.getMinutes()).padStart(2, '0')}`;

    const screen = await renderWizard({
      template: standardTemplate,
      role: 'patient',
      useSlideMode: false,
      initialDraft: {
        answers: {
          'q-onset-date': {
            question_id: 'q-onset-date',
            answer_text: '2026-12-18',
            answer_value: '2026-12-18',
          },
          'q-itch-days': {
            question_id: 'q-itch-days',
            answer_text: '5',
            answer_value: '5',
          },
        },
        currentStep: 0,
        updatedAt,
      },
      draftDebounceMs: 80,
      onDraftSave,
      onClearDraft,
      onSubmit: jest.fn(),
    });

    expect(
      screen.getByTestId('dynamic-form-draft-saved-label'),
    ).toHaveTextContent(`Đã lưu nháp ${expectedTime}`);
    expect(screen.getByTestId('question-input-q-itch-days').props.value).toBe(
      '5',
    );
    expect(onDraftSave).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByTestId('question-input-q-itch-days'),
      '7',
    );
    expect(onDraftSave).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(onDraftSave).toHaveBeenCalledTimes(1);
    });
    expect(onDraftSave).toHaveBeenCalledWith(
      expect.objectContaining({
        currentStep: 0,
        answers: expect.objectContaining({
          'q-itch-days': expect.objectContaining({ answer_value: '7' }),
        }),
      }),
    );

    await fireEvent.press(screen.getByTestId('dynamic-form-clear-draft-btn'));
    expect(onClearDraft).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('question-input-q-itch-days').props.value).toBe(
      '',
    );
    await screen.unmount();
  });

  it('keeps draft indicator and clear button hidden when no draft props are passed', async () => {
    const screen = await renderWizard({
      template: standardTemplate,
      role: 'doctor',
      onSubmit: jest.fn(),
    });

    expect(screen.queryByTestId('dynamic-form-draft-saved-label')).toBeNull();
    expect(screen.queryByTestId('dynamic-form-clear-draft-btn')).toBeNull();
    await screen.unmount();
  });

  it('dynamically shows/hides B.3 and B.4 steps when B.2 manifestation changes', async () => {
    const screen = await renderWizard({
      template: CHRONIC_B_TEMPLATE_FALLBACK,
      role: 'patient',
      initialAnswers: [
        {
          question_id: CHRONIC_B_QUESTION_IDS.b2TotalWeeks,
          answer_value: '8',
        },
      ],
      onSubmit: jest.fn(),
    });

    // Slide Mode 1-line eyebrow for B.1; big section title omitted
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.1 CHẨN ĐOÁN TRƯỚC ĐÓ');
    expect(screen.queryByTestId('dynamic-form-section-title')).toBeNull();
    expect(screen.getByTestId('dynamic-form-prev-btn')).toBeTruthy();

    // Both B.1 text questions are optional -> advance straight to B.2 without entering anything
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.2 THỜI GIAN & BIỂU HIỆN');
    expect(
      screen.queryByTestId(
        `question-card-${CHRONIC_B_QUESTION_IDS.b2ManifestationOrder}`,
      ),
    ).toBeNull();

    // Select 'wheal_only' -> next step is B.3 (1 / 4), then B.3 (2 / 4), B.3 (3 / 4) matrix
    await fireEvent.press(
      screen.getByTestId(
        `question-${CHRONIC_B_QUESTION_IDS.b2Manifestation}-option-${CHRONIC_B_MANIFESTATION_VALUES.whealOnly}`,
      ),
    );
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.3 SẨN PHÙ · 1 / 4');
    await fireEvent.press(
      screen.getByTestId(
        `question-${CHRONIC_B_QUESTION_IDS.b3CurrentActive}-option-yes`,
      ),
    );
    await fireEvent.press(
      screen.getByTestId(
        `chronic-option-${CHRONIC_B_QUESTION_IDS.b3WhealLocations}-generalized`,
      ),
    );
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.3 SẨN PHÙ · 2 / 4');
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.3 SẨN PHÙ · 3 / 4');
    expect(
      screen.getByTestId(
        `matrix-cards-${CHRONIC_B_QUESTION_IDS.b3LesionMatrix}`,
      ),
    ).toBeTruthy();

    // Go back through B.3 sub-steps to B.2 and select 'angioedema_only' -> next step is B.4 (1 / 3)
    await fireEvent.press(screen.getByTestId('dynamic-form-prev-btn'));
    await fireEvent.press(screen.getByTestId('dynamic-form-prev-btn'));
    await fireEvent.press(screen.getByTestId('dynamic-form-prev-btn'));
    await fireEvent.press(
      screen.getByTestId(
        `question-${CHRONIC_B_QUESTION_IDS.b2Manifestation}-option-${CHRONIC_B_MANIFESTATION_VALUES.angioedemaOnly}`,
      ),
    );
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.4 PHÙ MẠCH · 1 / 3');

    // Go back to B.2 and select 'both' -> order question visible, next step is B.3 (1 / 4)
    await fireEvent.press(screen.getByTestId('dynamic-form-prev-btn'));
    await fireEvent.press(
      screen.getByTestId(
        `question-${CHRONIC_B_QUESTION_IDS.b2Manifestation}-option-${CHRONIC_B_MANIFESTATION_VALUES.both}`,
      ),
    );
    expect(
      screen.getByTestId(
        `question-card-${CHRONIC_B_QUESTION_IDS.b2ManifestationOrder}`,
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.3 SẨN PHÙ · 1 / 4');

    await screen.unmount();
  });

  it('renders organ_3tier layout for A.2 (2 tiers) and A.3 (3 tiers) and triggers onRedAlertTrigger on respiratory red alert', async () => {
    const onRedAlertTrigger = jest.fn();
    const screen = await renderWizard({
      template: ACUTE_A_TEMPLATE_FALLBACK,
      role: 'patient',
      initialAnswers: [
        {
          question_id: ACUTE_A_QUESTION_IDS.a1OnsetDate,
          answer_value: '2026-12-18',
        },
        {
          question_id: ACUTE_A_QUESTION_IDS.a1DurationDays,
          answer_value: '3',
        },
        {
          question_id: ACUTE_A_QUESTION_IDS.a1EpisodeProgression,
          answer_value: 'increasing',
        },
        {
          question_id: ACUTE_A_QUESTION_IDS.a2SkinSymptoms,
          answer_value: JSON.stringify(['itching']),
        },
        {
          question_id: ACUTE_A_QUESTION_IDS.a2SkinBaseline,
          answer_value: 'new_onset',
        },
      ],
      onRedAlertTrigger,
      onSubmit: jest.fn(),
    });

    // A.1 uses 1-line Slide eyebrow + split back button
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('A.1 THỜI GIAN DIỄN BIẾN');
    expect(screen.getByTestId('dynamic-form-prev-btn')).toBeTruthy();
    expect(
      screen.queryByTestId('organ-three-tier-section-aa-sec-a1'),
    ).toBeNull();

    // Advance to A.2 Da -> 2 tiers (no related_history)
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('A.2 DA · 1 / 3');
    expect(
      screen.getByTestId('organ-three-tier-section-aa-sec-a2'),
    ).toBeTruthy();
    expect(screen.getByTestId('organ-tier-card-current_symptoms')).toBeTruthy();
    expect(screen.queryByTestId('organ-tier-card-related_history')).toBeNull();
    expect(
      screen.getByTestId('organ-tier-card-compared_to_baseline'),
    ).toBeTruthy();

    // Advance to A.3 Hô hấp -> 3 tiers + compact tappable pink alert trigger
    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('A.3 HÔ HẤP');
    expect(
      screen.getByTestId('organ-three-tier-section-aa-sec-a3'),
    ).toBeTruthy();
    expect(screen.getByTestId('organ-tier-card-related_history')).toBeTruthy();
    expect(
      screen.queryByTestId('organ-three-tier-red-alert-banner'),
    ).toBeNull();

    await fireEvent.press(
      screen.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms}-option-dyspnea`,
      ),
    );
    expect(
      screen.getByTestId('organ-three-tier-red-alert-banner'),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('organ-three-tier-red-alert-banner'),
    );
    expect(onRedAlertTrigger).toHaveBeenCalledTimes(1);
    expect(onRedAlertTrigger).toHaveBeenCalledWith(
      'Cảnh báo đỏ (Hô hấp): Khó thở',
    );

    await screen.unmount();
  });

  it('renders A.1 quick onset preset chips alongside a1OnsetDate on ACUTE_A_TEMPLATE_FALLBACK', async () => {
    const screen = await renderWizard({
      template: ACUTE_A_TEMPLATE_FALLBACK,
      role: 'patient',
      onSubmit: jest.fn(),
    });

    expect(
      screen.getByTestId(
        `question-card-${ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset}`,
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestId(`question-card-${ACUTE_A_QUESTION_IDS.a1OnsetDate}`),
    ).toBeTruthy();

    expect(screen.getByText('Hôm nay')).toBeTruthy();
    expect(screen.getByText('2 ngày trước')).toBeTruthy();
    expect(screen.getByText('1 tuần')).toBeTruthy();
    expect(screen.getByText('2–3 tuần')).toBeTruthy();
    expect(screen.getByText('4–6 tuần')).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset}-option-1_week_ago`,
      ),
    );
    expect(
      screen.getByTestId(
        `question-${ACUTE_A_QUESTION_IDS.a1OnsetQuickPreset}-option-1_week_ago`,
      ).props.accessibilityState?.selected,
    ).toBe(true);

    await screen.unmount();
  });

  it('P2-10: shows Tiếp tục on B.8 when B.9/B.10 follow and Hoàn tất bệnh án only on last step', async () => {
    const templateWithB8AndB9: Template = {
      id: 'tmpl-chronic-b8-b9',
      name: 'Mày đay mạn tính',
      version: '1.0',
      sections: [
        {
          id: 'cb-sec-b8',
          title: 'B.8 Tiền sử gia đình',
          order: 1,
          filled_by: 'patient',
          is_required: false,
          questions: [
            {
              id: 'q-b8-fam',
              section_id: 'cb-sec-b8',
              question_text: 'Tiền sử gia đình?',
              question_type: 'text',
              is_required: false,
              allow_image: false,
              order: 1,
              options: [],
            },
          ],
        },
        {
          id: 'cb-sec-b9',
          title: 'B.9 Tuân thủ điều trị',
          order: 2,
          filled_by: 'patient',
          is_required: false,
          questions: [
            {
              id: 'q-b9-note',
              section_id: 'cb-sec-b9',
              question_text: 'Ghi chú',
              question_type: 'text',
              is_required: false,
              allow_image: false,
              order: 1,
              options: [],
            },
          ],
        },
      ],
    };

    const screen = await renderWizard({
      template: templateWithB8AndB9,
      role: 'patient',
      onSubmit: jest.fn(),
    });

    expect(screen.getByTestId('dynamic-form-next-btn')).toBeTruthy();
    expect(screen.getByText('Tiếp tục')).toBeTruthy();
    expect(screen.queryByText('Hoàn tất bệnh án')).toBeNull();

    await fireEvent.press(screen.getByTestId('dynamic-form-next-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('dynamic-form-submit-btn')).toBeTruthy();
    });

    await screen.unmount();
  });

  it('opens SectionMapSheet on CHRONIC_B_TEMPLATE_FALLBACK, hides hidden B.3/B.4, reflects completion status, and jumps directly', async () => {
    const screen = await renderWizard({
      template: CHRONIC_B_TEMPLATE_FALLBACK,
      role: 'patient',
      initialAnswers: [
        {
          question_id: CHRONIC_B_QUESTION_IDS.b2TotalWeeks,
          answer_value: '10',
        },
        {
          question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
          answer_value: CHRONIC_B_MANIFESTATION_VALUES.both,
        },
        {
          question_id: CHRONIC_B_QUESTION_IDS.b1PreviousDiagnosis,
          answer_value: 'Mày đay mạn tự phát',
        },
      ],
      onSubmit: jest.fn(),
    });

    // B.2 = 'both' -> 10 visible sections
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.1 CHẨN ĐOÁN TRƯỚC ĐÓ');

    await fireEvent.press(screen.getByTestId('dynamic-form-map-btn'));
    expect(screen.getByTestId('section-map-sheet')).toBeTruthy();
    expect(screen.getByTestId('section-map-sheet-item-cb-sec-b3')).toBeTruthy();
    expect(screen.getByTestId('section-map-sheet-item-cb-sec-b4')).toBeTruthy();
    expect(screen.getByText('10 mục khai báo')).toBeTruthy();
    expect(
      screen.getByText('B.3 và B.4 chỉ hiện theo biểu hiện bạn chọn ở B.2.'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('section-map-sheet-item-cb-sec-b1').props
        .accessibilityLabel,
    ).toContain('Đang điền');
    expect(
      screen.getByTestId('section-map-sheet-item-cb-sec-b2').props
        .accessibilityLabel,
    ).toContain('Đã hoàn thành');
    expect(
      screen.getByTestId('section-map-sheet-item-cb-sec-b10').props
        .accessibilityLabel,
    ).toContain('Chưa điền');

    // Jump straight from B.1 (step 1) to B.10 (step 10)
    await fireEvent.press(
      screen.getByTestId('section-map-sheet-item-cb-sec-b10'),
    );
    expect(screen.queryByTestId('section-map-sheet')).toBeNull();
    expect(
      screen.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('B.10 ẢNH THEO DÕI TÁI KHÁM');
    expect(
      screen.getByTestId('dynamic-form-section-title').props.children,
    ).toBe('B.10. Ảnh theo dõi tái khám');

    // Re-open map: B.1 is now completed (has answer), B.10 is current
    await fireEvent.press(screen.getByTestId('dynamic-form-map-btn'));
    expect(
      screen.getByTestId('section-map-sheet-item-cb-sec-b1').props
        .accessibilityLabel,
    ).toContain('Đã hoàn thành');
    expect(
      screen.getByTestId('section-map-sheet-item-cb-sec-b10').props
        .accessibilityLabel,
    ).toContain('Đang điền');

    await screen.unmount();

    // When B.2 is unset, B.3 and B.4 STILL appear in B.map (disabled) keeping 1..10 numbering
    const hiddenView = await renderWizard({
      template: CHRONIC_B_TEMPLATE_FALLBACK,
      role: 'patient',
      onSubmit: jest.fn(),
    });
    await fireEvent.press(hiddenView.getByTestId('dynamic-form-map-btn'));
    expect(
      hiddenView.getByTestId('section-map-sheet-item-cb-sec-b3').props
        .accessibilityState?.disabled,
    ).toBe(true);
    expect(
      hiddenView.getByTestId('section-map-sheet-item-cb-sec-b4').props
        .accessibilityState?.disabled,
    ).toBe(true);
    expect(hiddenView.getByText('Bắt đầu mục B.1')).toBeTruthy();
    await hiddenView.unmount();
  });

  it('hides dynamic-form-map-btn on single-section template and still allows jumping in readOnly mode', async () => {
    const singleStepTemplate: Template = {
      ...standardTemplate,
      sections: [standardTemplate.sections[0]],
    };
    const singleView = await renderWizard({
      template: singleStepTemplate,
      role: 'patient',
      onSubmit: jest.fn(),
    });
    expect(singleView.queryByTestId('dynamic-form-map-btn')).toBeNull();
    await singleView.unmount();

    const readOnlyView = await renderWizard({
      template: standardTemplate,
      role: 'doctor',
      readOnly: true,
      onSubmit: jest.fn(),
    });
    expect(
      readOnlyView.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 1 / 3');
    await fireEvent.press(readOnlyView.getByTestId('dynamic-form-map-btn'));
    await fireEvent.press(
      readOnlyView.getByTestId(
        `section-map-sheet-item-${standardTemplate.sections[2].id}`,
      ),
    );
    expect(
      readOnlyView.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 3 / 3');
    await readOnlyView.unmount();
  });

  it('skips loading saved answer images and hides saved-image error when medicalRecordId is missing', async () => {
    const getAnswerImagesSpy = jest
      .spyOn(templateRepository, 'getAnswerImages')
      .mockRejectedValue(new Error('Should not be called without record_id'));

    const imageTemplate: Template = {
      ...standardTemplate,
      sections: [
        {
          id: 'sec-new-img',
          title: 'Ảnh tổn thương',
          filled_by: 'patient',
          order: 1,
          is_required: false,
          questions: [
            {
              id: 'q-new-photo',
              question_text: 'Tải ảnh tổn thương mới',
              question_type: 'image_upload',
              allow_image: true,
              is_required: false,
              order: 1,
              max_images: 3,
            },
          ],
        },
      ],
    };

    const view = await renderWizard({
      template: imageTemplate,
      role: 'patient',
      onSubmit: jest.fn(),
    });

    expect(view.getByTestId('media-picker-q-new-photo')).toBeTruthy();
    expect(getAnswerImagesSpy).not.toHaveBeenCalled();
    expect(view.queryByText('Không thể tải ảnh đã lưu.')).toBeNull();
    await view.unmount();

    const blankView = await renderWizard({
      template: imageTemplate,
      role: 'patient',
      medicalRecordId: '   ',
      onSubmit: jest.fn(),
    });
    expect(getAnswerImagesSpy).not.toHaveBeenCalled();
    expect(blankView.queryByText('Không thể tải ảnh đã lưu.')).toBeNull();
    await blankView.unmount();
  });

  it('surfaces section code B.10 in step indicator when visible step count differs from B.10', async () => {
    const view = await renderWizard({
      template: CHRONIC_B_TEMPLATE_FALLBACK,
      role: 'patient',
      initialAnswers: [
        {
          question_id: CHRONIC_B_QUESTION_IDS.b2TotalWeeks,
          answer_value: '12',
        },
        {
          question_id: CHRONIC_B_QUESTION_IDS.b2Manifestation,
          answer_value: CHRONIC_B_MANIFESTATION_VALUES.whealOnly,
        },
      ],
      onSubmit: jest.fn(),
    });

    await fireEvent.press(view.getByTestId('dynamic-form-map-btn'));
    await fireEvent.press(
      view.getByTestId('section-map-sheet-item-cb-sec-b10'),
    );

    expect(view.getByTestId('dynamic-form-step-indicator').props.children).toBe(
      'B.10 ẢNH THEO DÕI TÁI KHÁM',
    );
    expect(view.getByTestId('dynamic-form-section-title').props.children).toBe(
      'B.10. Ảnh theo dõi tái khám',
    );
    await view.unmount();
  });

  it('triggers respiratory red alert banner on live CAP_TU_KHAI sections without layout_variant', async () => {
    const onRedAlertTrigger = jest.fn();
    const liveCapTemplate: Template = {
      id: 'CAP_TU_KHAI',
      name: 'Bệnh án Mày đay Cấp tính',
      sections: [
        {
          id: 'live-sec-a3',
          title: 'A.3. Biểu hiện hô hấp',
          filled_by: 'patient',
          order: 1,
          is_required: true,
          questions: [
            {
              id: 'live-q-a3',
              question_text: 'Bạn có triệu chứng đường thở không?',
              question_type: 'checkbox',
              allow_image: false,
              is_required: true,
              order: 1,
              options: [
                {
                  id: 'opt-breath',
                  option_value: '201',
                  option_label: 'Khó thở',
                  trigger_image_upload: false,
                },
              ],
            },
          ],
        },
      ],
    };

    const view = await renderWizard({
      template: liveCapTemplate,
      role: 'patient',
      onRedAlertTrigger,
      onSubmit: jest.fn(),
    });

    expect(view.queryByTestId('organ-three-tier-red-alert-banner')).toBeNull();
    await fireEvent.press(view.getByTestId('question-live-q-a3-option-201'));

    expect(view.getByTestId('organ-three-tier-red-alert-banner')).toBeTruthy();
    await fireEvent.press(view.getByTestId('organ-three-tier-red-alert-btn'));
    expect(onRedAlertTrigger).toHaveBeenCalledWith(
      'Cảnh báo đỏ (A.3. Biểu hiện hô hấp): Khó thở',
    );
    await view.unmount();
  });

  it('enables Slide Mode for patient role (white bg, 3px progress track, ink/teal tone) while keeping Warm Paper V3 for doctor role', async () => {
    const chronicPatientView = await renderWizard({
      template: CHRONIC_B_TEMPLATE_FALLBACK,
      role: 'patient',
      onSubmit: jest.fn(),
    });

    const patientRootStyle = StyleSheet.flatten(
      chronicPatientView.getByTestId('dynamic-form-wizard').props.style,
    );
    const patientTrackStyle = StyleSheet.flatten(
      chronicPatientView.getByTestId('dynamic-form-progress-track').props.style,
    );
    const patientFillStyle = StyleSheet.flatten(
      chronicPatientView.getByTestId('dynamic-form-progress-fill').props.style,
    );
    expect(patientRootStyle.backgroundColor).toBe('#FFFFFF');
    expect(patientTrackStyle.height).toBe(3);
    expect(patientFillStyle.backgroundColor).toBe('#16211F');

    await fireEvent.press(
      chronicPatientView.getByTestId('dynamic-form-map-btn'),
    );
    expect(chronicPatientView.getByText('BỆNH ÁN MẠN TÍNH')).toBeTruthy();
    await chronicPatientView.unmount();

    const acutePatientView = await renderWizard({
      template: ACUTE_A_TEMPLATE_FALLBACK,
      role: 'patient',
      onSubmit: jest.fn(),
    });
    const acuteFillStyle = StyleSheet.flatten(
      acutePatientView.getByTestId('dynamic-form-progress-fill').props.style,
    );
    expect(acuteFillStyle.backgroundColor).toBe('#1F7D86');
    await acutePatientView.unmount();

    const doctorView = await renderWizard({
      template: standardTemplate,
      role: 'doctor',
      onSubmit: jest.fn(),
    });
    const doctorRootStyle = StyleSheet.flatten(
      doctorView.getByTestId('dynamic-form-wizard').props.style,
    );
    const doctorTrackStyle = StyleSheet.flatten(
      doctorView.getByTestId('dynamic-form-progress-track').props.style,
    );
    expect(doctorRootStyle.backgroundColor).toBeUndefined();
    expect(doctorTrackStyle.height).toBe(7);
    expect(doctorView.getByTestId('dynamic-form-readonly-badge')).toBeTruthy();
    await doctorView.unmount();
  });

  it('opens overview map immediately on mount when initialMapOpen is true (Bugs 2 & 6)', async () => {
    const view = await renderWizard({
      template: ACUTE_A_TEMPLATE_FALLBACK,
      role: 'patient',
      initialMapOpen: true,
      onSubmit: jest.fn(),
    });

    expect(view.getByTestId('section-map-sheet')).toBeTruthy();
    expect(view.getByText('BỆNH ÁN MÀY ĐAY CẤP')).toBeTruthy();
    await view.unmount();
  });

  it('does not loop back to B.4 when angioedema_only record is submitted without throat_larynx (Bug 7)', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const view = await renderWizard({
      template: CHRONIC_B_TEMPLATE_FALLBACK,
      role: 'patient',
      initialDraft: {
        currentStep: 9,
        answers: {
          'cb-b2-total-weeks': {
            question_id: 'cb-b2-total-weeks',
            answer_text: '14',
            answer_value: '14',
          },
          'cb-b2-manifestation': {
            question_id: 'cb-b2-manifestation',
            answer_value: 'angioedema_only',
          },
          'cb-b4-locations': {
            question_id: 'cb-b4-locations',
            answer_value: JSON.stringify(['lips']),
          },
          'cb-b4-laterality': {
            question_id: 'cb-b4-laterality',
            answer_value: 'unilateral',
          },
          'cb-b4-total-episodes-count': {
            question_id: 'cb-b4-total-episodes-count',
            answer_text: '3',
            answer_value: '3',
          },
          'cb-b4-hospital-visit-count': {
            question_id: 'cb-b4-hospital-visit-count',
            answer_text: '1',
            answer_value: '1',
          },
          'cb-b4-duration-without-med': {
            question_id: 'cb-b4-duration-without-med',
            answer_value: '1_to_6h',
          },
          'cb-b4-recent-7d-aas7-bridge': {
            question_id: 'cb-b4-recent-7d-aas7-bridge',
            answer_value: 'no',
          },
          'cb-b7-drug-food-allergy': {
            question_id: 'cb-b7-drug-food-allergy',
            answer_value: 'no',
          },
          'cb-b7-anaphylaxis-history': {
            question_id: 'cb-b7-anaphylaxis-history',
            answer_value: 'no',
          },
        },
      },
      onSubmit,
    });

    await fireEvent.press(view.getByTestId('dynamic-form-submit-btn'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await view.unmount();
  });

  it('Bug 5: omits redundant S. Sàng lọc ban đầu (từ app) step for patients while preserving its prefilled answers on submit', async () => {
    const onSubmit = jest.fn();
    const templateWithSectionS: Template = {
      id: 'MAN_TU_KHAI',
      name: 'Mày đay mạn tính',
      sections: [
        {
          id: '17',
          title: 'B.1 Chẩn đoán trước khi đến khám',
          order: 1,
          filled_by: 'patient',
          is_required: false,
          questions: [
            {
              id: 'MAN_B1_TUYEN_TRUOC',
              section_id: '17',
              question_text: 'Chẩn đoán tuyến trước',
              question_type: 'text',
              is_required: false,
              allow_image: false,
              order: 1,
              options: [],
            },
          ],
        },
        {
          id: '27',
          title: 'S. Sàng lọc ban đầu (từ app)',
          order: 2,
          filled_by: 'patient',
          is_required: false,
          questions: [
            {
              id: 'MAN_S2_LOAI_TON_THUONG',
              section_id: '27',
              question_text: 'Loại tổn thương',
              question_type: 'radio',
              is_required: false,
              allow_image: false,
              order: 1,
              options: [
                {
                  id: '248',
                  option_label: 'Cả hai',
                  option_value: 'ca_hai',
                  trigger_image_upload: false,
                },
              ],
            },
          ],
        },
      ],
    };

    const view = await renderWizard({
      template: templateWithSectionS,
      role: 'patient',
      initialDraft: {
        currentStep: 0,
        answers: {
          MAN_S2_LOAI_TON_THUONG: {
            question_id: 'MAN_S2_LOAI_TON_THUONG',
            question_option_id: '248',
            answer_value: 'ca_hai',
            answer_text: 'ca_hai',
          },
        },
      },
      onSubmit,
    });

    // B.1 is immediately the final step (no S. step 2/2)
    expect(view.queryByTestId('dynamic-form-next-btn')).toBeNull();
    expect(view.getByTestId('dynamic-form-submit-btn')).toBeTruthy();

    await fireEvent.press(view.getByTestId('dynamic-form-submit-btn'));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    // Bug 5: redundant S. section is hidden from UI/B.map, but prefilled MAN_S2_*/MAN_S3_* answers MUST still be submitted
    const submitted = onSubmit.mock.calls[0][0] as Array<{
      question_id: string;
    }>;
    expect(
      submitted.some(item => item.question_id === 'MAN_S2_LOAI_TON_THUONG'),
    ).toBe(true);
    await view.unmount();
  });
});
