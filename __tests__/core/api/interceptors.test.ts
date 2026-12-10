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
      refreshToken: null,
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

  it('silently refreshes token on HTTP 401 and retries original request with new Bearer token', async () => {
    await useSessionStore.getState().setSession({
      token: 'expired-access-token',
      refreshToken: 'valid-refresh-token',
      role: 'PATIENT',
      user: {
        id: 'u1',
        role: 'PATIENT',
        email: 'patient@drmayday.vn',
      },
    });

    let refreshCallCount = 0;
    const profileAuthHeaders: unknown[] = [];

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh') {
        refreshCallCount += 1;
        const body =
          typeof config.data === 'string'
            ? JSON.parse(config.data)
            : config.data;
        expect(body).toEqual({ refresh_token: 'valid-refresh-token' });
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'fresh-access-token',
              refresh_token: 'fresh-refresh-token',
              user: {
                user_id: 1,
                full_name: 'Nguyễn Văn A',
                email: 'patient@drmayday.vn',
                role_id: 4,
              },
            },
          },
        };
      }

      if (config.url === '/api/v1/profile') {
        profileAuthHeaders.push(config.headers.Authorization);
        if (config.headers.Authorization === 'Bearer expired-access-token') {
          return { status: 401, data: { message: 'Token expired' } };
        }
        return {
          status: 200,
          data: { code: 1000, data: { full_name: 'Nguyễn Văn A' } },
        };
      }

      throw new Error(`Unexpected URL: ${config.url}`);
    });

    const response = await apiClient.get('/api/v1/profile');

    expect(refreshCallCount).toBe(1);
    expect(profileAuthHeaders).toEqual([
      'Bearer expired-access-token',
      'Bearer fresh-access-token',
    ]);
    expect(response.data).toEqual({
      code: 1000,
      data: { full_name: 'Nguyễn Văn A' },
    });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('fresh-access-token');
    expect(useSessionStore.getState().refreshToken).toBe('fresh-refresh-token');
  });

  it('silently refreshes token on HTTP 200 envelope code 9998/3003 and retries seamlessly', async () => {
    await useSessionStore.getState().setSession({
      token: 'expired-envelope-token',
      refreshToken: 'refresh-envelope-1',
      role: 'DOCTOR',
      user: { id: 'd1', role: 'DOCTOR' },
    });

    let refreshCallCount = 0;

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh') {
        refreshCallCount += 1;
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'rotated-access-token',
              refresh_token: 'rotated-refresh-token',
              user: { user_id: 9, role_id: 2 },
            },
          },
        };
      }

      if (config.url === '/api/v1/medical-records') {
        if (config.headers.Authorization === 'Bearer expired-envelope-token') {
          return {
            status: 200,
            data: { code: '9998', message: 'Token expired' },
          };
        }
        return { status: 200, data: { code: 1000, data: { items: [] } } };
      }

      throw new Error(`Unexpected URL: ${config.url}`);
    });

    const response = await apiClient.get('/api/v1/medical-records');
    expect(refreshCallCount).toBe(1);
    expect(response.data).toEqual({ code: 1000, data: { items: [] } });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('rotated-access-token');
  });

  it('deduplicates concurrent 401 responses into a single-flight /auth/refresh call', async () => {
    await useSessionStore.getState().setSession({
      token: 'stale-token',
      refreshToken: 'shared-refresh-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let refreshCount = 0;
    let resolveRefresh!: () => void;
    const refreshGate = new Promise<void>(resolve => {
      resolveRefresh = resolve;
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh') {
        refreshCount += 1;
        await refreshGate;
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'single-flight-new-token',
              refresh_token: 'single-flight-new-refresh',
              user: { user_id: 1, role_id: 4 },
            },
          },
        };
      }

      if (config.headers.Authorization === 'Bearer stale-token') {
        return { status: 401, data: { message: 'Expired' } };
      }

      return {
        status: 200,
        data: { code: 1000, data: { url: config.url } },
      };
    });

    const requestsPromise = Promise.all([
      apiClient.get('/api/v1/r1'),
      apiClient.get('/api/v1/r2'),
      apiClient.get('/api/v1/r3'),
      apiClient.get('/api/v1/r4'),
      apiClient.get('/api/v1/r5'),
    ]);

    // Flush microtasks so all 5 concurrent requests reach /auth/refresh gate
    await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
    expect(refreshCount).toBe(1);
    resolveRefresh();

    const results = await requestsPromise;
    expect(refreshCount).toBe(1);
    expect(results.map(r => r.data.data.url)).toEqual([
      '/api/v1/r1',
      '/api/v1/r2',
      '/api/v1/r3',
      '/api/v1/r4',
      '/api/v1/r5',
    ]);
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it('clears session and rejects without infinite loop when /auth/refresh fails with TOKEN_INVALID', async () => {
    await useSessionStore.getState().setSession({
      token: 'stale-token',
      refreshToken: 'revoked-refresh-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let refreshCalls = 0;

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh') {
        refreshCalls += 1;
        return {
          status: 401,
          data: { code: 3003, message: 'Refresh token đã bị thu hồi' },
        };
      }
      return { status: 401, data: { message: 'Expired' } };
    });

    await expect(
      Promise.all([
        apiClient.get('/api/v1/profile'),
        apiClient.get('/api/v1/uas7'),
      ]),
    ).rejects.toBeInstanceOf(ApiError);

    expect(refreshCalls).toBe(1);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().token).toBeNull();
    expect(useSessionStore.getState().refreshToken).toBeNull();
  });

  it('does not loop infinitely when retried request still returns 401', async () => {
    await useSessionStore.getState().setSession({
      token: 'old-token',
      refreshToken: 'refresh-1',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let refreshCalls = 0;
    let profileCalls = 0;

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh') {
        refreshCalls += 1;
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'still-rejected-token',
              refresh_token: 'refresh-2',
              user: { user_id: 1, role_id: 4 },
            },
          },
        };
      }
      profileCalls += 1;
      return { status: 401, data: { message: 'Unauthorized' } };
    });

    await expect(apiClient.get('/api/v1/profile')).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(refreshCalls).toBe(1);
    expect(profileCalls).toBe(2);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().token).toBeNull();
  });

  it.each([
    '/api/v1/auth/login',
    '/api/v1/auth/signup',
    '/api/v1/auth/refresh',
    '/api/v1/auth/logout',
  ])('does not attempt silent refresh on excluded auth endpoint %s', async url => {
    await useSessionStore.getState().setSession({
      token: 'old-token',
      refreshToken: 'refresh-1',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let refreshCalls = 0;
    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh' && url !== '/api/v1/auth/refresh') {
        refreshCalls += 1;
      }
      return { status: 401, data: { message: 'Unauthorized' } };
    });

    await expect(apiClient.post(url, {})).rejects.toBeInstanceOf(ApiError);
    expect(refreshCalls).toBe(0);
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });
});
