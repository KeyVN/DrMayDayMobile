import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { AiPredictPort } from '../../../src/contracts/lesion.contract';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { AiPredictError } from '../../../src/features/ai-predict/api/aiPredictClient';
import { AiPredictResultPanel } from '../../../src/features/ai-predict/components/AiPredictResultPanel';
import { useAiPredict } from '../../../src/features/ai-predict/hooks/useAiPredict';

interface HarnessProps {
  client: AiPredictPort;
  imageUri?: string;
}

function AiPredictHarness({
  client,
  imageUri = 'file:///tmp/lesion.jpg',
}: HarnessProps): React.JSX.Element {
  const {
    status,
    result,
    hivesCount,
    localAuas,
    isManualOverride,
    fallbackMessage,
    predict,
    setManualOverride,
    reset,
  } = useAiPredict({ client });

  return (
    <>
      <Text testID="harness-status">{status}</Text>
      <Text testID="harness-hives">
        {hivesCount !== null ? String(hivesCount) : 'null'}
      </Text>
      <Text testID="harness-auas">
        {localAuas !== null ? String(localAuas) : 'null'}
      </Text>

      <Pressable
        testID="btn-predict"
        accessibilityRole="button"
        onPress={() => {
          predict(imageUri);
        }}
      >
        <Text>Predict</Text>
      </Pressable>

      <Pressable
        testID="btn-override"
        accessibilityRole="button"
        onPress={() => {
          setManualOverride({ hives_count: 25, local_auas: 3 });
        }}
      >
        <Text>Manual Override</Text>
      </Pressable>

      <Pressable
        testID="btn-reset"
        accessibilityRole="button"
        onPress={reset}
      >
        <Text>Reset</Text>
      </Pressable>

      <AiPredictResultPanel
        status={status}
        result={result}
        hivesCount={hivesCount}
        localAuas={localAuas}
        isManualOverride={isManualOverride}
        fallbackMessage={fallbackMessage}
        onRetry={() => {
          predict(imageUri);
        }}
      />
    </>
  );
}

describe('useAiPredict & AiPredictResultPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders idle state initially and transitions to success with annotated_url', async () => {
    const client: AiPredictPort = {
      predict: jest.fn().mockResolvedValue({
        hives_count: 18,
        local_auas: 2,
        annotated_url: 'https://ai.example.com/annotated/18.jpg',
      }),
    };

    await render(
      <ThemeProvider>
        <AiPredictHarness client={client} />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('harness-status')).toHaveTextContent('idle');
    expect(screen.getByText(/Chưa chạy phân tích AI/)).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-predict'));
    });

    expect(screen.getByTestId('harness-status')).toHaveTextContent('success');
    expect(
      screen.getByTestId('ai-predict-result-panel-hives-count'),
    ).toHaveTextContent('18');
    expect(
      screen.getByTestId('ai-predict-result-panel-local-auas'),
    ).toHaveTextContent('2');
    expect(
      screen.getByTestId('ai-predict-result-panel-annotated-image'),
    ).toBeTruthy();
  });

  it('transitions to fallback_timeout without throwing and supports retry', async () => {
    const client: AiPredictPort = {
      predict: jest
        .fn()
        .mockRejectedValueOnce(
          new AiPredictError('timeout', 'Request aborted after 5000ms'),
        )
        .mockResolvedValueOnce({
          hives_count: 9,
          local_auas: 1,
          annotated_url: null,
        }),
    };

    await render(
      <ThemeProvider>
        <AiPredictHarness client={client} />
      </ThemeProvider>,
    );

    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-predict'));
    });

    expect(screen.getByTestId('harness-status')).toHaveTextContent(
      'fallback_timeout',
    );
    expect(screen.getByText('AI phản hồi quá thời gian chờ')).toBeTruthy();
    expect(
      screen.queryByTestId('ai-predict-result-panel-annotated-image'),
    ).toBeNull();

    await act(async () => {
      fireEvent.press(screen.getByTestId('ai-predict-result-panel-retry'));
    });

    expect(screen.getByTestId('harness-status')).toHaveTextContent('success');
    expect(
      screen.getByTestId('ai-predict-result-panel-hives-count'),
    ).toHaveTextContent('9');
  });

  it('transitions to fallback_error on HTTP 500/network/invalid payload without blocking UI', async () => {
    const client: AiPredictPort = {
      predict: jest
        .fn()
        .mockRejectedValueOnce(new AiPredictError('http', 'HTTP 500', { status: 500 })),
    };

    await render(
      <ThemeProvider>
        <AiPredictHarness client={client} />
      </ThemeProvider>,
    );

    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-predict'));
    });

    expect(screen.getByTestId('harness-status')).toHaveTextContent(
      'fallback_error',
    );
    expect(screen.getByText('AI tạm thời không khả dụng')).toBeTruthy();

    // Patient can still manually enter values while in fallback_error
    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-override'));
    });

    expect(screen.getByTestId('harness-hives')).toHaveTextContent('25');
    expect(screen.getByTestId('harness-auas')).toHaveTextContent('3');
  });

  it('allows manual override after AI success and resets cleanly', async () => {
    const client: AiPredictPort = {
      predict: jest.fn().mockResolvedValue({
        hives_count: 10,
        local_auas: 2,
        annotated_url: 'https://ai.example.com/annotated/10.jpg',
      }),
    };

    await render(
      <ThemeProvider>
        <AiPredictHarness client={client} />
      </ThemeProvider>,
    );

    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-predict'));
    });

    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-override'));
    });

    expect(
      screen.getByTestId('ai-predict-result-panel-manual-badge'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('ai-predict-result-panel-hives-count'),
    ).toHaveTextContent('25');
    expect(
      screen.getByTestId('ai-predict-result-panel-local-auas'),
    ).toHaveTextContent('3');

    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-reset'));
    });

    expect(screen.getByTestId('harness-status')).toHaveTextContent('idle');
    expect(screen.getByTestId('harness-hives')).toHaveTextContent('null');
    expect(screen.getByTestId('harness-auas')).toHaveTextContent('null');
  });

  it('renders predicting state with loading indicator', async () => {
    let resolvePredict: ((val: { hives_count: number; local_auas: number }) => void) | null =
      null;
    const client: AiPredictPort = {
      predict: jest.fn(
        () =>
          new Promise(resolve => {
            resolvePredict = resolve;
          }),
      ),
    };

    await render(
      <ThemeProvider>
        <AiPredictHarness client={client} />
      </ThemeProvider>,
    );

    await act(async () => {
      fireEvent.press(screen.getByTestId('btn-predict'));
    });

    expect(screen.getByTestId('harness-status')).toHaveTextContent(
      'predicting',
    );
    expect(
      screen.getByTestId('ai-predict-result-panel-spinner'),
    ).toBeTruthy();

    await act(async () => {
      resolvePredict?.({ hives_count: 6, local_auas: 1 });
    });

    expect(screen.getByTestId('harness-status')).toHaveTextContent('success');
  });
});
