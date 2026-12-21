import type {
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import {
  isApiSuccessCode,
  type NormalizedApiError,
  type SlideApiEnvelope,
} from '../../contracts/api.contract';
import { mapAuthResponseToSession } from '../../features/auth/api/authMapper';
import {
  clearSessionAndSensitiveCache,
  getSessionState,
  updateSessionTokens,
} from '../session/sessionStore';
import { normalizeApiError } from './errorCodes';

interface RefreshableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _skipAuthRefresh?: boolean;
}

const AUTH_REFRESH_EXCLUDED_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh-token',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
];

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

function getBearerTokenFromHeaders(
  headers?: InternalAxiosRequestConfig['headers'],
): string | null {
  if (!headers) {
    return null;
  }
  const raw =
    typeof headers.get === 'function'
      ? headers.get('Authorization') ?? headers.get('authorization')
      : headers.Authorization ?? headers.authorization;
  if (typeof raw !== 'string') {
    return null;
  }
  const match = raw.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

function hasAuthorizationHeader(
  headers: InternalAxiosRequestConfig['headers'],
): boolean {
  return Boolean(
    headers &&
      (typeof headers.get === 'function'
        ? headers.get('Authorization') || headers.get('authorization')
        : headers.Authorization || headers.authorization),
  );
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

function isExcludedAuthEndpoint(url?: string): boolean {
  if (!url) {
    return false;
  }
  const path = url.split('?')[0].toLowerCase();
  return AUTH_REFRESH_EXCLUDED_PATHS.some(excluded => path.endsWith(excluded));
}

function canAttemptSilentRefresh(
  config?: RefreshableRequestConfig,
): config is RefreshableRequestConfig {
  if (!config || config._retry || config._skipAuthRefresh) {
    return false;
  }
  if (isExcludedAuthEndpoint(config.url)) {
    return false;
  }
  const { refreshToken, isLoggingOut } = getSessionState();
  return !isLoggingOut && Boolean(refreshToken);
}

function shouldSkipSessionExpiryClear(
  skipSessionClear?: boolean,
  headers?: InternalAxiosRequestConfig['headers'],
): boolean {
  const { isLoggingOut, token } = getSessionState();
  if (skipSessionClear || isLoggingOut || !token) {
    return true;
  }
  const sentToken = getBearerTokenFromHeaders(headers);
  return Boolean(sentToken && sentToken !== token);
}

function toApiError(normalized: NormalizedApiError, raw: unknown): ApiError {
  return new ApiError(normalized.message, {
    code: normalized.code,
    status: normalized.httpStatus,
    raw,
    normalized,
  });
}

async function handleNormalizedError(
  normalized: NormalizedApiError,
  raw: unknown,
  options?: {
    skipSessionClear?: boolean;
    headers?: InternalAxiosRequestConfig['headers'];
  },
): Promise<never> {
  if (
    normalized.isAuthExpired &&
    !shouldSkipSessionExpiryClear(options?.skipSessionClear, options?.headers)
  ) {
    await clearSessionAndSensitiveCache(normalized.message);
  }
  throw toApiError(normalized, raw);
}

export function attachApiInterceptors(client: AxiosInstance): AxiosInstance {
  let refreshPromise: Promise<string> | null = null;

  const executeSingleFlightRefresh = async (
    originalConfig: RefreshableRequestConfig,
  ): Promise<string> => {
    const sentToken = getBearerTokenFromHeaders(originalConfig.headers);
    const currentState = getSessionState();
    if (
      sentToken &&
      currentState.token &&
      currentState.token !== sentToken &&
      !refreshPromise
    ) {
      return currentState.token;
    }

    if (!refreshPromise) {
      refreshPromise = (async () => {
        const refreshToken = getSessionState().refreshToken;
        if (!refreshToken) {
          throw toApiError(
            normalizeApiError({
              response: {
                status: 401,
                data: {
                  code: '1002',
                  message:
                    'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
                },
              },
            }),
            null,
          );
        }

        try {
          const prevSession = getSessionState();
          const response = await client.post<SlideApiEnvelope<unknown>>(
            '/api/v1/auth/refresh-token',
            { refresh_token: refreshToken },
            { _skipAuthRefresh: true } as RefreshableRequestConfig,
          );
          const refreshed = mapAuthResponseToSession(response.data, {
            role: prevSession.role,
            user: prevSession.user,
          });
          const nextRefreshToken =
            refreshed.refresh_token ?? refreshed.refreshToken;
          if (shouldSkipSessionExpiryClear(false, originalConfig.headers)) {
            throw toApiError(
              normalizeApiError({
                response: {
                  status: 401,
                  data: {
                    code: '1002',
                    message:
                      'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
                  },
                },
              }),
              null,
            );
          }
          await updateSessionTokens({
            token: refreshed.token,
            ...(nextRefreshToken !== undefined
              ? { refreshToken: nextRefreshToken }
              : {}),
            role: refreshed.role,
            user:
              refreshed.user.id !== 'unknown'
                ? refreshed.user
                : prevSession.user ?? refreshed.user,
          });
          return refreshed.token;
        } catch (refreshError) {
          const apiErr =
            refreshError instanceof ApiError
              ? refreshError
              : toApiError(normalizeApiError(refreshError), refreshError);
          const isTransientNetworkFailure =
            apiErr.code === 'NETWORK_ERROR' ||
            apiErr.code === 'TIMEOUT' ||
            apiErr.code === '1011';
          if (
            !isTransientNetworkFailure &&
            !shouldSkipSessionExpiryClear(false, originalConfig.headers)
          ) {
            await clearSessionAndSensitiveCache(apiErr.message);
          }
          throw apiErr;
        }
      })().finally(() => {
        refreshPromise = null;
      });
    }

    return refreshPromise;
  };

  const retryAfterRefresh = async (
    originalConfig: RefreshableRequestConfig,
  ): Promise<AxiosResponse> => {
    const freshToken = await executeSingleFlightRefresh(originalConfig);
    originalConfig._retry = true;
    setAuthorizationHeader(originalConfig.headers, `Bearer ${freshToken}`);
    return client.request(originalConfig);
  };

  client.interceptors.request.use(config => {
    const refreshableConfig = config as RefreshableRequestConfig;
    const { token } = getSessionState();
    if (
      token &&
      !refreshableConfig._skipAuthRefresh &&
      !hasAuthorizationHeader(config.headers)
    ) {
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
        const config = response.config as RefreshableRequestConfig;
        if (normalized.isAuthExpired && canAttemptSilentRefresh(config)) {
          return retryAfterRefresh(config);
        }
        return handleNormalizedError(normalized, response.data, {
          skipSessionClear: Boolean(config?._skipAuthRefresh),
          headers: config?.headers,
        });
      }
      return response;
    },
    async (error: unknown) => {
      if (error instanceof ApiError) {
        throw error;
      }
      const config = (error as { config?: RefreshableRequestConfig })?.config;
      const normalized = normalizeApiError(error);
      if (normalized.isAuthExpired && canAttemptSilentRefresh(config)) {
        return retryAfterRefresh(config);
      }
      return handleNormalizedError(normalized, error, {
        skipSessionClear: Boolean(config?._skipAuthRefresh),
        headers: config?.headers,
      });
    },
  );

  return client;
}
