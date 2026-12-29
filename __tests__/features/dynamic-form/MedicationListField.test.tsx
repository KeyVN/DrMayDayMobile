import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import type { TemplateQuestion } from '../../../src/contracts/template.contract';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetDynamicFormMocks } from '../../../src/features/dynamic-form/api/templateMock';
import { MedicationListField } from '../../../src/features/dynamic-form/components/MedicationListField';
import { QuestionItem } from '../../../src/features/dynamic-form/components/QuestionItem';
import {
  parseMedicationListEntries,
  serializeMedicationListEntries,
} from '../../../src/features/dynamic-form/engine/answerReducer';
import { clearMediaMockStore } from '../../../src/features/media/api/mediaMock';

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, networkMode: 'offlineFirst' },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>{ui}</ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('MedicationListField & QuestionItem integration', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetDynamicFormMocks();
    clearMediaMockStore();
    jest.clearAllMocks();
  });

  it('shows 1 blank card initially, supports editing fields, adherence/response chips, adding, and deleting', async () => {
    const onChange = jest.fn();
    const onAttachmentsChange = jest.fn();

    const screen = await renderWithProviders(
      <MedicationListField
        questionId="q-meds"
        value={undefined}
        readOnly={false}
        isOffline={false}
        onChange={onChange}
        onAttachmentsChange={onAttachmentsChange}
      />,
    );

    expect(screen.getByText('Thuốc 1')).toBeTruthy();
    expect(
      screen.getByText('Không nhớ tên thuốc? Chụp ảnh vỏ thuốc hoặc đơn cũ'),
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('medication-name-q-meds-0'),
      'Cetirizine 10mg',
    );
    let lastEntries = parseMedicationListEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries).toHaveLength(1);
    expect(lastEntries[0].drugName).toBe('Cetirizine 10mg');

    await screen.rerender(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ThemeProvider>
          <MedicationListField
            questionId="q-meds"
            value={serializeMedicationListEntries(lastEntries)}
            readOnly={false}
            isOffline={false}
            onChange={onChange}
            onAttachmentsChange={onAttachmentsChange}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    await fireEvent.press(
      screen.getByTestId('medication-adherence-q-meds-0-regular'),
    );
    lastEntries = parseMedicationListEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries[0].adherence).toBe('regular');

    await fireEvent.press(
      screen.getByTestId('medication-response-q-meds-0-resolved'),
    );
    lastEntries = parseMedicationListEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries[0].response).toBe('resolved');

    // Add a second medication row
    await fireEvent.press(screen.getByTestId('medication-add-q-meds'));
    lastEntries = parseMedicationListEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries).toHaveLength(2);
    expect(lastEntries[1].drugName).toBe('');

    await screen.rerender(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ThemeProvider>
          <MedicationListField
            questionId="q-meds"
            value={serializeMedicationListEntries(lastEntries)}
            readOnly={false}
            isOffline={false}
            onChange={onChange}
            onAttachmentsChange={onAttachmentsChange}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByText('Thuốc 2')).toBeTruthy();

    // Remove first row
    await fireEvent.press(screen.getByTestId('medication-remove-q-meds-0'));
    lastEntries = parseMedicationListEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries).toHaveLength(1);
    expect(lastEntries[0].id).toBe('med-2');

    // Empty serialized array renders empty state without auto-recreating a row
    await screen.rerender(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ThemeProvider>
          <MedicationListField
            questionId="q-meds"
            value="[]"
            readOnly={false}
            isOffline={false}
            onChange={onChange}
            onAttachmentsChange={onAttachmentsChange}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('medication-empty-q-meds')).toBeTruthy();
  });

  it('locks editing and hides add/remove buttons when readOnly is true', async () => {
    const existing = serializeMedicationListEntries([
      {
        id: 'med-1',
        drugName: 'Loratadine 10mg',
        dosage: '1 viên/ngày',
        duration: '14 ngày',
        adherence: 'irregular',
        response: 'partial',
      },
    ]);

    const screen = await renderWithProviders(
      <MedicationListField
        questionId="q-meds"
        value={existing}
        readOnly={true}
        isOffline={false}
        errorMessage="Lỗi test"
        onChange={jest.fn()}
        onAttachmentsChange={jest.fn()}
      />,
    );

    expect(screen.queryByTestId('medication-add-q-meds')).toBeNull();
    expect(screen.queryByTestId('medication-remove-q-meds-0')).toBeNull();
    expect(screen.getByTestId('medication-name-q-meds-0').props.editable).toBe(
      false,
    );
    expect(
      screen.getByTestId('medication-adherence-q-meds-0-irregular').props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(screen.getByTestId('question-error-q-meds').props.children).toBe(
      'Lỗi test',
    );
  });

  it('renders single MediaPickerStrip inside QuestionItem for medication_list and forwards photo uploads', async () => {
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/drug-box.jpg',
          fileName: 'drug-box.jpg',
          type: 'image/jpeg',
          fileSize: 12000,
        },
      ],
    });

    const onTextChange = jest.fn();
    const onAttachmentsChange = jest.fn();
    const question: TemplateQuestion = {
      id: 'q-b6-meds',
      question_text: 'B.6 Thuốc đã dùng',
      question_type: 'medication_list',
      allow_image: true,
      is_required: true,
      max_images: 5,
    };

    const screen = await renderWithProviders(
      <QuestionItem
        question={question}
        readOnly={false}
        isOffline={false}
        medicalRecordId="mr-med-1"
        onTextChange={onTextChange}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={onAttachmentsChange}
      />,
    );

    // No duplicate outer image upload section
    expect(screen.queryByTestId('question-image-upload-q-b6-meds')).toBeNull();
    expect(screen.getAllByTestId('media-picker-q-b6-meds')).toHaveLength(1);

    await fireEvent.press(screen.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      expect(onAttachmentsChange).toHaveBeenCalledWith(
        'q-b6-meds',
        expect.arrayContaining([
          expect.objectContaining({ id: expect.any(String) }),
        ]),
      );
    });
  });

  it('supports repeatable_list alias and saved link removal in QuestionItem', async () => {
    const onRemoveSavedLink = jest.fn();
    const screen = await renderWithProviders(
      <MedicationListField
        questionId="q-rep"
        value={undefined}
        readOnly={false}
        isOffline={false}
        savedLinks={[
          {
            id: 'link-1',
            attachment_id: 'att-1',
            file_url: 'https://cdn.example.com/box.jpg',
          },
        ]}
        onChange={jest.fn()}
        onAttachmentsChange={jest.fn()}
        onRemoveSavedLink={onRemoveSavedLink}
      />,
    );

    await fireEvent.press(screen.getByTestId('unlink-attachment-att-1'));
    expect(onRemoveSavedLink).toHaveBeenCalledWith('link-1');

    const repQuestion: TemplateQuestion = {
      id: 'q-rep-item',
      question_text: 'Danh sách lặp',
      question_type: 'repeatable_list',
      allow_image: true,
      is_required: false,
    };
    const itemScreen = await renderWithProviders(
      <QuestionItem
        question={repQuestion}
        readOnly={false}
        isOffline={false}
        onTextChange={jest.fn()}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={jest.fn()}
      />,
    );
    expect(itemScreen.getByTestId('medication-list-q-rep-item')).toBeTruthy();
    expect(
      itemScreen.queryByTestId('question-image-upload-q-rep-item'),
    ).toBeNull();
  });

  it('displays legacy plain-text medication value in Thuốc 1 while keeping [] empty', async () => {
    const screen = await renderWithProviders(
      <MedicationListField
        questionId="MAN_B6_CHI_TIET"
        photoQuestionId="MAN_B6_ANH_THUOC"
        value="Loratadin 10mg"
        readOnly={false}
        isOffline={false}
        onChange={jest.fn()}
        onAttachmentsChange={jest.fn()}
      />,
    );

    expect(
      screen.getByTestId('medication-name-MAN_B6_CHI_TIET-0').props.value,
    ).toBe('Loratadin 10mg');

    await screen.rerender(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ThemeProvider>
          <MedicationListField
            questionId="MAN_B6_CHI_TIET"
            photoQuestionId="MAN_B6_ANH_THUOC"
            value="[]"
            readOnly={false}
            isOffline={false}
            onChange={jest.fn()}
            onAttachmentsChange={jest.fn()}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('medication-empty-MAN_B6_CHI_TIET')).toBeTruthy();
  });
});
