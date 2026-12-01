import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { ApiError, apiClient } from '../../../src/core/api/apiClient';
import * as sessionStore from '../../../src/core/session/sessionStore';

const { useSessionStore } = sessionStore;

function mockAxiosAdapter(
  handler: (config: InternalAxiosRequestConfig) => Promise<{
    status: number;
    data: unknown;
  }>,
): AxiosAdapter {
  return async config => {
    const result = await handler(config);
    if (result.status >= 400) {
      const error = Object.assign(
        new Error(`Request failed with status ${result.status}`),
        {
          isAxiosError: true,
          config,
          response: {
            status: result.status,
            statusText: 'Error',
            headers: {},
            config,
            data: result.data,
          },
        },
      );
      throw error;
    }
    return {
      data: result.data,
      status: result.status,
      statusText: 'OK',
      headers: {},
      config,
    };
  };
}

describe('apiClient interceptors', () => {
  const originalAdapter = apiClient.defaults.adapter;
  let clearSpy: jest.SpyInstance;

  beforeEach(() => {
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      sessionExpiredMessage: null,
    });
    clearSpy = jest.spyOn(sessionStore, 'clearSessionAndSensitiveCache');
  });

  afterEach(() => {
    clearSpy.mockRestore();
    apiClient.defaults.adapter = originalAdapter;
  });

  it('attaches Authorization Bearer header when session token exists', async () => {
    await useSessionStore.getState().setSession({
      token: 'jwt-test-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let capturedAuthHeader: unknown;
    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      capturedAuthHeader = config.headers.Authorization;
      return { status: 200, data: { code: 1000, data: { ok: true } } };
    });

    const response = await apiClient.get('/api/v1/profile');
    expect(capturedAuthHeader).toBe('Bearer jwt-test-token');
    expect(response.data).toEqual({ code: 1000, data: { ok: true } });
  });

  it('omits Authorization header when session token is null', async () => {
    let capturedAuthHeader: unknown;
    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      capturedAuthHeader = config.headers.Authorization;
      return { status: 200, data: { code: 1001, data: { id: 'rec-1' } } };
    });

    await apiClient.post('/api/v1/auth/login', {});
    expect(capturedAuthHeader).toBeUndefined();
  });

  it('clears session and rejects with ApiError on HTTP 401', async () => {
    await useSessionStore.getState().setSession({
      token: 'expired-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 401,
      data: { message: 'Unauthorized' },
    }));

    await expect(apiClient.get('/api/v1/profile')).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().token).toBeNull();
  });

  it.each([9998, '9998', 3003, '3003'])(
    'clears session and rejects with ApiError on auth-expired code %p even on HTTP 200',
    async code => {
      await useSessionStore.getState().setSession({
        token: 'invalid-token',
        role: 'DOCTOR',
        user: { id: 'd1', role: 'DOCTOR' },
      });

      apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
        status: 200,
        data: { code, message: 'Token is invalid' },
      }));

      await expect(
        apiClient.get('/api/v1/medical-records'),
      ).rejects.toMatchObject({
        name: 'ApiError',
        code: '9998',
      });
      expect(clearSpy).toHaveBeenCalledTimes(1);
      expect(useSessionStore.getState().token).toBeNull();
    },
  );

  it('does NOT clear session on non-auth business error (e.g. 1010)', async () => {
    await useSessionStore.getState().setSession({
      token: 'valid-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 200,
      data: { code: 1010, message: 'Duplicate entry' },
    }));

    await expect(apiClient.post('/api/v1/uas7', {})).rejects.toMatchObject({
      name: 'ApiError',
      code: '1010',
    });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('valid-token');
  });

  it('rejects with ApiError code 1004 and does NOT clear session on HTTP 401 with code 3008', async () => {
    await useSessionStore.getState().setSession({
      token: 'valid-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 401,
      data: { code: '3008', message: 'Mật khẩu hiện tại không đúng' },
    }));

    await expect(
      apiClient.put('/api/v1/auth/change-password', {}),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: '1004',
      status: 401,
    });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('valid-token');
  });
});
