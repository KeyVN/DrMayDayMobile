import type { AiPredictResult } from '../../../contracts/lesion.contract';
import { AI_PREDICT_TIMEOUT_MS } from '../../../core/config/mockConfig';

export type AiPredictMockScenario =
  | 'success'
  | 'timeout'
  | 'http_500'
  | 'network_error'
  | 'invalid_payload';

export interface AiPredictMockConfig {
  scenario: AiPredictMockScenario;
  delayMs?: number;
  result?: AiPredictResult;
}

const DEFAULT_MOCK_RESULT: AiPredictResult = {
  hives_count: 14,
  local_auas: 2,
  annotated_url: 'https://mock.drmayday.local/ai/annotated/lesion-sample.jpg',
};

let currentMockConfig: AiPredictMockConfig = {
  scenario: 'success',
  delayMs: 100,
  result: DEFAULT_MOCK_RESULT,
};

export function configureAiPredictMock(
  config: Partial<AiPredictMockConfig>,
): void {
  currentMockConfig = {
    ...currentMockConfig,
    ...config,
  };
}

export function resetAiPredictMock(): void {
  currentMockConfig = {
    scenario: 'success',
    delayMs: 100,
    result: DEFAULT_MOCK_RESULT,
  };
}

export function getAiPredictMockConfig(): AiPredictMockConfig {
  return { ...currentMockConfig };
}

function createAbortError(): Error {
  const err = new Error('AI Predict request aborted due to timeout');
  err.name = 'AbortError';
  return err;
}

function createHttp500Error(): Error & {
  isAxiosError: boolean;
  response: { status: number; data: { message: string } };
} {
  const err = new Error('AI Predict service internal error (500)') as Error & {
    isAxiosError: boolean;
    response: { status: number; data: { message: string } };
  };
  err.isAxiosError = true;
  err.response = {
    status: 500,
    data: { message: 'Internal Server Error' },
  };
  return err;
}

function createNetworkError(): Error & {
  isAxiosError: boolean;
  code: string;
} {
  const err = new Error('Network Error') as Error & {
    isAxiosError: boolean;
    code: string;
  };
  err.isAxiosError = true;
  err.code = 'ERR_NETWORK';
  return err;
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

/**
 * Simulates the standalone third-party AI Predict service across
 * success, timeout (> 5000ms), HTTP 500, network error, and invalid payload.
 */
export async function runAiPredictMock(
  _imageUri: string,
  options?: Partial<AiPredictMockConfig> & { signal?: AbortSignal },
): Promise<unknown> {
  const config: AiPredictMockConfig = {
    ...currentMockConfig,
    ...options,
  };

  const defaultDelay =
    config.scenario === 'timeout' ? AI_PREDICT_TIMEOUT_MS + 1000 : 100;
  const delayMs = options?.delayMs ?? config.delayMs ?? defaultDelay;

  await waitWithSignal(delayMs, options?.signal);

  switch (config.scenario) {
    case 'success':
      return config.result ?? DEFAULT_MOCK_RESULT;
    case 'timeout': {
      const timeoutErr = new Error('AI Predict mock timed out') as Error & {
        code: string;
      };
      timeoutErr.code = 'ECONNABORTED';
      throw timeoutErr;
    }
    case 'http_500':
      throw createHttp500Error();
    case 'network_error':
      throw createNetworkError();
    case 'invalid_payload':
      return { unexpected: true };
  }
}
