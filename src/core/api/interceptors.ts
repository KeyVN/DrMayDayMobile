import type {
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import {
  isApiSuccessCode,
  type NormalizedApiError,
} from '../../contracts/api.contract';
import {
  clearSessionAndSensitiveCache,
  getSessionState,
} from '../session/sessionStore';
import { normalizeApiError } from './errorCodes';

export class ApiError extends Error {
  code?: string | number;
  status?: number;
  raw?: unknown;
  normalized?: NormalizedApiError;

  constructor(
    message: string,
    options?: {
      code?: string | number;
      status?: number;
      raw?: unknown;
      normalized?: NormalizedApiError;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options?.code;
    this.status = options?.status;
    this.raw = options?.raw;
    this.normalized = options?.normalized;
  }
}

function hasAuthorizationHeader(
  headers: InternalAxiosRequestConfig['headers'],
): boolean {
  if (!headers) {
    return false;
  }
  if (typeof headers.get === 'function') {
    return Boolean(
      headers.get('Authorization') || headers.get('authorization'),
    );
  }
  return Boolean(headers.Authorization || headers.authorization);
}

function setAuthorizationHeader(
  headers: InternalAxiosRequestConfig['headers'],
  value: string,
): void {
  if (!headers) {
    return;
  }
  if (typeof headers.set === 'function') {
    headers.set('Authorization', value);
    return;
  }
  headers.Authorization = value;
}

function isEnvelopeWithErrorCode(data: unknown): data is {
  code: string | number;
  message?: string;
  errors?: unknown;
} {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const record = data as Record<string, unknown>;
  if (record.code === undefined || record.code === null) {
    return false;
  }
  return (
    (typeof record.code === 'string' || typeof record.code === 'number') &&
    !isApiSuccessCode(record.code)
  );
}

async function handleNormalizedError(
  normalized: NormalizedApiError,
  raw: unknown,
): Promise<never> {
  if (normalized.isAuthExpired) {
    await clearSessionAndSensitiveCache(normalized.message);
  }
  throw new ApiError(normalized.message, {
    code: normalized.code,
    status: normalized.httpStatus,
    raw,
    normalized,
  });
}

export function attachApiInterceptors(client: AxiosInstance): AxiosInstance {
  client.interceptors.request.use(config => {
    const { token } = getSessionState();
    if (token && !hasAuthorizationHeader(config.headers)) {
      setAuthorizationHeader(config.headers, `Bearer ${token}`);
    }
    return config;
  });

  client.interceptors.response.use(
    async (response: AxiosResponse) => {
      if (isEnvelopeWithErrorCode(response.data)) {
        const normalized = normalizeApiError({
          response: {
            status: response.status,
            data: response.data,
          },
        });
        return handleNormalizedError(normalized, response.data);
      }
      return response;
    },
    async (error: unknown) => {
      if (error instanceof ApiError) {
        throw error;
      }
      const normalized = normalizeApiError(error);
      return handleNormalizedError(normalized, error);
    },
  );

  return client;
}
