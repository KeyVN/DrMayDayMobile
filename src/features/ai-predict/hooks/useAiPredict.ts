import { useCallback, useRef, useState } from 'react';
import type {
  AiPredictPort,
  AiPredictResult,
} from '../../../contracts/lesion.contract';
import { aiPredictClient, AiPredictError } from '../api/aiPredictClient';

export type AiPredictStatus =
  | 'idle'
  | 'predicting'
  | 'success'
  | 'fallback_timeout'
  | 'fallback_error';

export interface AiPredictManualOverride {
  hives_count?: number | null;
  local_auas?: number | null;
}

export interface UseAiPredictOptions {
  client?: AiPredictPort;
}

export interface UseAiPredictReturn {
  status: AiPredictStatus;
  result: AiPredictResult | null;
  hivesCount: number | null;
  localAuas: number | null;
  annotatedUrl: string | null;
  isManualOverride: boolean;
  fallbackMessage: string | null;
  error: Error | null;
  predict: (imageUri: string) => Promise<AiPredictResult | null>;
  setManualOverride: (values: AiPredictManualOverride) => void;
  reset: () => void;
}

const TIMEOUT_FALLBACK_MESSAGE =
  'Dịch vụ AI phản hồi chậm hơn 5 giây. Bạn vẫn có thể tự nhập số nốt sẩn và chỉ số AUAS cục bộ rồi lưu ảnh bình thường.';

const ERROR_FALLBACK_MESSAGE =
  'Không thể nhận gợi ý từ AI lúc này. Bạn vẫn có thể tự nhập số nốt sẩn và chỉ số AUAS cục bộ rồi lưu ảnh bình thường.';

function isTimeoutError(error: unknown): boolean {
  if (error instanceof AiPredictError) {
    return error.kind === 'timeout';
  }
  if (error && typeof error === 'object') {
    const err = error as { name?: string; code?: string };
    return (
      err.name === 'AbortError' ||
      err.name === 'CanceledError' ||
      err.code === 'ECONNABORTED' ||
      err.code === 'ETIMEDOUT' ||
      err.code === 'ERR_CANCELED'
    );
  }
  return false;
}

/**
 * State machine for standalone AI Predict with non-blocking fallback and
 * manual Patient override for hives_count and local_auas (ADR-0006).
 */
export function useAiPredict(
  options: UseAiPredictOptions = {},
): UseAiPredictReturn {
  const client = options.client ?? aiPredictClient;

  const [status, setStatus] = useState<AiPredictStatus>('idle');
  const [result, setResult] = useState<AiPredictResult | null>(null);
  const [manualOverride, setManualOverrideState] = useState<{
    active: boolean;
    hives_count: number | null;
    local_auas: number | null;
  }>({
    active: false,
    hives_count: null,
    local_auas: null,
  });
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const requestSeqRef = useRef(0);

  const predict = useCallback(
    async (imageUri: string): Promise<AiPredictResult | null> => {
      const requestSeq = ++requestSeqRef.current;
      setStatus('predicting');
      setFallbackMessage(null);
      setError(null);

      try {
        const predicted = await client.predict(imageUri);
        if (requestSeq !== requestSeqRef.current) {
          return null;
        }
        setResult(predicted);
        setStatus('success');
        return predicted;
      } catch (err) {
        if (requestSeq !== requestSeqRef.current) {
          return null;
        }
        const normalizedError =
          err instanceof Error ? err : new Error(String(err));
        setError(normalizedError);

        if (isTimeoutError(err)) {
          setStatus('fallback_timeout');
          setFallbackMessage(TIMEOUT_FALLBACK_MESSAGE);
        } else {
          setStatus('fallback_error');
          setFallbackMessage(ERROR_FALLBACK_MESSAGE);
        }
        return null;
      }
    },
    [client],
  );

  const setManualOverride = useCallback((values: AiPredictManualOverride) => {
    setManualOverrideState(prev => ({
      active: true,
      hives_count:
        values.hives_count !== undefined
          ? values.hives_count
          : prev.hives_count,
      local_auas:
        values.local_auas !== undefined ? values.local_auas : prev.local_auas,
    }));
  }, []);

  const reset = useCallback(() => {
    requestSeqRef.current += 1;
    setStatus('idle');
    setResult(null);
    setManualOverrideState({
      active: false,
      hives_count: null,
      local_auas: null,
    });
    setFallbackMessage(null);
    setError(null);
  }, []);

  const hivesCount = manualOverride.active
    ? manualOverride.hives_count ?? result?.hives_count ?? null
    : result?.hives_count ?? null;

  const localAuas = manualOverride.active
    ? manualOverride.local_auas ?? result?.local_auas ?? null
    : result?.local_auas ?? null;

  const annotatedUrl = result?.annotated_url ?? null;

  return {
    status,
    result,
    hivesCount,
    localAuas,
    annotatedUrl,
    isManualOverride: manualOverride.active,
    fallbackMessage,
    error,
    predict,
    setManualOverride,
    reset,
  };
}
