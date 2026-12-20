import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { TemplateQuestion } from '../../../src/contracts/template.contract';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { MatrixCardField } from '../../../src/features/dynamic-form/components/MatrixCardField';
import { QuestionItem } from '../../../src/features/dynamic-form/components/QuestionItem';
import {
  parseMatrixCardEntries,
  serializeMatrixCardEntries,
} from '../../../src/features/dynamic-form/engine/answerReducer';

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>{ui}</ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('MatrixCardField & QuestionItem integration', () => {
  it('supports adding/removing cards, switching medication modes, and editing fields/chips', async () => {
    const onChange = jest.fn();

    const screen = await renderWithProviders(
      <MatrixCardField
        questionId="q-b3c"
        value={undefined}
        readOnly={false}
        onChange={onChange}
      />,
    );

    expect(screen.getByText('Dạng 1')).toBeTruthy();
    expect(screen.getByText('Khi KHÔNG thuốc')).toBeTruthy();
    expect(screen.getByText('Khi CÓ thuốc')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('matrix-shape-q-b3c-matrix-1'),
      'Sẩn phù đỏ',
    );
    let lastEntries = parseMatrixCardEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries[0].lesionShape).toBe('Sẩn phù đỏ');
    expect(lastEntries[0].conditionMode).toBe('without_medication');

    await screen.rerender(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ThemeProvider>
          <MatrixCardField
            questionId="q-b3c"
            value={serializeMatrixCardEntries(lastEntries)}
            readOnly={false}
            onChange={onChange}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    await fireEvent.press(
      screen.getByTestId('matrix-size-q-b3c-matrix-1->5mm'),
    );
    lastEntries = parseMatrixCardEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries[0].sizeCategory).toBe('>5mm');

    await fireEvent.press(
      screen.getByTestId('matrix-time-q-b3c-matrix-1-Sáng'),
    );
    lastEntries = parseMatrixCardEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries[0].timeOfDay).toEqual(['Sáng']);

    // Switch to with_medication mode -> empty hint, then add a card in that mode
    await screen.rerender(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ThemeProvider>
          <MatrixCardField
            questionId="q-b3c"
            value={serializeMatrixCardEntries(lastEntries)}
            readOnly={false}
            onChange={onChange}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    await fireEvent.press(
      screen.getByTestId('matrix-mode-q-b3c-with_medication'),
    );
    expect(
      screen.getByTestId('matrix-empty-q-b3c-with_medication'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('matrix-add-q-b3c'));
    lastEntries = parseMatrixCardEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries).toHaveLength(2);
    expect(lastEntries[1].conditionMode).toBe('with_medication');

    await screen.rerender(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ThemeProvider>
          <MatrixCardField
            questionId="q-b3c"
            value={serializeMatrixCardEntries(lastEntries)}
            readOnly={false}
            onChange={onChange}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    const addedId = lastEntries[1].id;
    await fireEvent.press(screen.getByTestId(`matrix-remove-q-b3c-${addedId}`));
    lastEntries = parseMatrixCardEntries(
      onChange.mock.calls[onChange.mock.calls.length - 1][0],
    );
    expect(lastEntries).toHaveLength(1);
    expect(lastEntries[0].id).toBe('matrix-1');
  });

  it('locks editing when readOnly is true while allowing mode tab switching', async () => {
    const existing = serializeMatrixCardEntries([
      {
        id: 'matrix-1',
        conditionMode: 'without_medication',
        lesionShape: 'Nốt sẩn nhỏ',
        sizeCategory: '<=5mm',
        durationRange: '1-2 giờ',
        timeOfDay: ['Chiều'],
      },
      {
        id: 'matrix-2',
        conditionMode: 'with_medication',
        lesionShape: 'Mảng nhạt màu',
        sizeCategory: '>5mm',
        durationRange: '<1 giờ',
        timeOfDay: ['Đêm'],
      },
    ]);

    const screen = await renderWithProviders(
      <MatrixCardField
        questionId="q-b3c"
        value={existing}
        readOnly={true}
        errorMessage="Lỗi ma trận"
        onChange={jest.fn()}
      />,
    );

    expect(screen.queryByTestId('matrix-add-q-b3c')).toBeNull();
    expect(screen.queryByTestId('matrix-remove-q-b3c-matrix-1')).toBeNull();
    expect(
      screen.getByTestId('matrix-shape-q-b3c-matrix-1').props.editable,
    ).toBe(false);
    expect(screen.getByTestId('question-error-q-b3c').props.children).toBe(
      'Lỗi ma trận',
    );

    await fireEvent.press(
      screen.getByTestId('matrix-mode-q-b3c-with_medication'),
    );
    expect(screen.getByTestId('matrix-shape-q-b3c-matrix-2').props.value).toBe(
      'Mảng nhạt màu',
    );
  });

  it('renders MatrixCardField inside QuestionItem and forwards serialized JSON via onTextChange', async () => {
    const onTextChange = jest.fn();
    const question: TemplateQuestion = {
      id: 'q-matrix-item',
      question_text: 'B.3c Đặc điểm nốt sẩn',
      question_type: 'matrix_cards',
      allow_image: false,
      is_required: true,
    };

    const screen = await renderWithProviders(
      <QuestionItem
        question={question}
        readOnly={false}
        isOffline={false}
        onTextChange={onTextChange}
        onRadioSelect={jest.fn()}
        onCheckboxToggle={jest.fn()}
        onAttachmentsChange={jest.fn()}
      />,
    );

    expect(screen.getByTestId('matrix-cards-q-matrix-item')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByTestId('matrix-duration-q-matrix-item-matrix-1'),
      '3 giờ',
    );
    expect(onTextChange).toHaveBeenCalledWith(
      'q-matrix-item',
      expect.stringContaining('"durationRange":"3 giờ"'),
    );
  });
});
