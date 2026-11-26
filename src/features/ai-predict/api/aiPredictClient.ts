import axios, { type AxiosInstance } from 'axios';
import { z } from 'zod';
import type {
  AiPredictPort,
  AiPredictResult,
} from '../../../contracts/lesion.contract';
import {
  AI_PREDICT_BASE_URL,
  AI_PREDICT_TIMEOUT_MS,
  isMockEnabled,
} from '../../../core/config/mockConfig';
import { runAiPredictMock } from './aiPredictMock';

export type AiPredictErrorKind =
  | 'timeout'
  | 'network'
  | 'http'
  | 'invalid_payload';

export class AiPredictError extends Error {
  readonly kind: AiPredictErrorKind;
  readonly status?: number;

  constructor(
    kind: AiPredictErrorKind,
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(message);
    this.name = 'AiPredictError';
    this.kind = kind;
    this.status = options?.status;
    if (options?.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}

export const aiPredictResultSchema = z.object({
  hives_count: z.number().finite().min(0),
  local_auas: z.number().finite().min(0),
  annotated_url: z.string().min(1).nullable().optional(),
});

export function parseAiPredictResult(payload: unknown): AiPredictResult {
  const unwrapped =
    payload !== null &&
    typeof payload === 'object' &&
    'data' in payload &&
    (payload as Record<string, unknown>).data !== null &&
    typeof (payload as Record<string, unknown>).data === 'object' &&
    'hives_count' in ((payload as Record<string, unknown>).data as object)
      ? (payload as Record<string, unknown>).data
      : payload;

  const parsed = aiPredictResultSchema.safeParse(unwrapped);
  if (!parsed.success) {
    throw new AiPredictError(
      'invalid_payload',
      'Dữ liệu phản hồi từ dịch vụ AI không hợp lệ.',
      { cause: parsed.error },
    );
  }

  return {
    hives_count: parsed.data.hives_count,
    local_auas: parsed.data.local_auas,
    annotated_url: parsed.data.annotated_url ?? null,
  };
}

export interface CreateAiPredictClientOptions {
  baseURL?: string;
  timeoutMs?: number;
  endpoint?: string;
  apiKey?: string;
  axiosInstance?: AxiosInstance;
  useMock?: () => boolean;
}

interface ErrorLike {
  name?: string;
  code?: string;
  message?: string;
  isAxiosError?: boolean;
  response?: {
    status?: number;
  };
}

function classifyAiPredictError(error: unknown): AiPredictError {
  if (error instanceof AiPredictError) {
    return error;
  }

  const err = (error ?? {}) as ErrorLike;

  if (
    err.name === 'AbortError' ||
    err.name === 'CanceledError' ||
    err.code === 'ECONNABORTED' ||
    err.code === 'ETIMEDOUT' ||
    err.code === 'ERR_CANCELED'
  ) {
    return new AiPredictError(
      'timeout',
      'Dịch vụ AI phản hồi quá thời gian chờ (5 giây).',
      { cause: error },
    );
  }

  if (err.response && typeof err.response.status === 'number') {
    return new AiPredictError(
      'http',
      `Dịch vụ AI trả về lỗi HTTP ${err.response.status}.`,
      { status: err.response.status, cause: error },
    );
  }

  return new AiPredictError(
    'network',
    'Không thể kết nối đến dịch vụ AI.',
    { cause: error },
  );
}

function buildImageFormData(imageUri: string): FormData {
  const formData = new FormData();
  const fileName = imageUri.split('/').pop() || 'lesion.jpg';
  const isPng = fileName.toLowerCase().endsWith('.png');
  formData.append('image', {
    uri: imageUri,
    name: fileName,
    type: isPng ? 'image/png' : 'image/jpeg',
  } as unknown as Blob);
  return formData;
}

/**
 * Creates a standalone HTTP client for the third-party AI Predict service.
 * Completely isolated from `src/core/api/apiClient.ts` (no internal JWT
 * interceptors) with a hard 5000ms timeout (ADR-0006).
 */
export function createAiPredictClient(
  options: CreateAiPredictClientOptions = {},
): AiPredictPort {
  const timeoutMs = options.timeoutMs ?? AI_PREDICT_TIMEOUT_MS;
  const endpoint = options.endpoint ?? '/predict';
  const checkMock = options.useMock ?? (() => isMockEnabled('aiPredict'));

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.apiKey) {
    headers['X-API-Key'] = options.apiKey;
  }

  const http: AxiosInstance =
    options.axiosInstance ??
    axios.create({
      baseURL: options.baseURL ?? AI_PREDICT_BASE_URL,
      timeout: timeoutMs,
      headers,
    });

  return {
    async predict(imageUri: string): Promise<AiPredictResult> {
      if (!imageUri || imageUri.trim().length === 0) {
        throw new AiPredictError(
          'invalid_payload',
          'Đường dẫn ảnh không hợp lệ.',
        );
      }

      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);

      try {
        if (checkMock()) {
          const mockPayload = await runAiPredictMock(imageUri, {
            signal: controller.signal,
          });
          return parseAiPredictResult(mockPayload);
        }

        const formData = buildImageFormData(imageUri);
        const response = await http.post(endpoint, formData, {
          timeout: timeoutMs,
          signal: controller.signal,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        return parseAiPredictResult(response.data);
      } catch (error) {
        throw classifyAiPredictError(error);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export const aiPredictClient: AiPredictPort = createAiPredictClient();
