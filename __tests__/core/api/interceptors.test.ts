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
      return { status: 200, data: { code: 1000, data: { id: 'rec-1' } } };
    });

    await apiClient.post('/api/v1/auth/login', {});
    expect(capturedAuthHeader).toBeUndefined();
  });

  it('treats HTTP 200 envelope code 1001 as validation error instead of success', async () => {
    await useSessionStore.getState().setSession({
      token: 'valid-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    const fieldErrors = [{ field: 'full_name', reason: 'must not be blank' }];
    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 200,
      data: {
        code: '1001',
        message: 'INVALID_REQUEST',
        data: { errors: fieldErrors },
      },
    }));

    await expect(apiClient.post('/api/v1/profile', {})).rejects.toMatchObject({
      name: 'ApiError',
      code: '1001',
      normalized: {
        code: '1001',
        isAuthExpired: false,
        details: fieldErrors,
      },
    });
    expect(clearSpy).not.toHaveBeenCalled();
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

  it.each([1002, '1002', 3003, '3003'])(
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
        code: '1002',
      });
      expect(clearSpy).toHaveBeenCalledTimes(1);
      expect(useSessionStore.getState().token).toBeNull();
    },
  );

  it('does NOT clear session on non-auth business error (e.g. 1005)', async () => {
    await useSessionStore.getState().setSession({
      token: 'valid-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 200,
      data: { code: 1005, message: 'Duplicate entry' },
    }));

    await expect(apiClient.post('/api/v1/uas7', {})).rejects.toMatchObject({
      name: 'ApiError',
      code: '1005',
    });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('valid-token');
  });

  it('rejects with ApiError code 1007 and does NOT refresh or clear session on HTTP 401 wrong password', async () => {
    await useSessionStore.getState().setSession({
      token: 'valid-token',
      refreshToken: 'valid-refresh-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let refreshCalls = 0;
    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        refreshCalls += 1;
      }
      return {
        status: 401,
        data: { code: '1007', message: 'Mật khẩu hiện tại không đúng' },
      };
    });

    await expect(
      apiClient.put('/api/v1/auth/change-password', {}),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: '1007',
      status: 401,
    });
    expect(refreshCalls).toBe(0);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('valid-token');
  });

  it('rejects with ApiError code 1008 and does NOT clear session on OTP/reset endpoints', async () => {
    await useSessionStore.getState().setSession({
      token: 'valid-token',
      refreshToken: 'valid-refresh-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let refreshCalls = 0;
    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        refreshCalls += 1;
      }
      return {
        status: 401,
        data: { code: '1008', message: 'CODE_VERIFY_INCORRECT' },
      };
    });

    await expect(
      apiClient.post('/api/v1/auth/verify-otp', {}),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: '1008',
      status: 401,
    });
    expect(refreshCalls).toBe(0);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('valid-token');
  });

  it('silently refreshes token via /api/v1/auth/refresh-token on HTTP 401/1002 and retries original request', async () => {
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
      if (config.url === '/api/v1/auth/refresh-token') {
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
          return {
            status: 401,
            data: { code: '1002', message: 'TOKEN_EXPIRED' },
          };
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

  it('silently refreshes token on HTTP 200 envelope code 1002 and retries seamlessly', async () => {
    await useSessionStore.getState().setSession({
      token: 'expired-envelope-token',
      refreshToken: 'refresh-envelope-1',
      role: 'DOCTOR',
      user: { id: 'd1', role: 'DOCTOR' },
    });

    let refreshCallCount = 0;

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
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
            data: { code: '1002', message: 'Token expired' },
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

  it('deduplicates concurrent 401/1002 responses into a single-flight /auth/refresh-token call', async () => {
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
      if (config.url === '/api/v1/auth/refresh-token') {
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
        return { status: 401, data: { code: '1002', message: 'Expired' } };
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

    // Flush microtasks so all 5 concurrent requests reach /auth/refresh-token gate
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

  it('clears session and rejects without infinite loop when /auth/refresh-token fails with 1008', async () => {
    await useSessionStore.getState().setSession({
      token: 'stale-token',
      refreshToken: 'revoked-refresh-token',
      role: 'PATIENT',
      user: { id: 'u1', role: 'PATIENT' },
    });

    let refreshCalls = 0;

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        refreshCalls += 1;
        return {
          status: 401,
          data: { code: '1008', message: 'REFRESH_TOKEN_INVALID' },
        };
      }
      return { status: 401, data: { code: '1002', message: 'Expired' } };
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
      if (config.url === '/api/v1/auth/refresh-token') {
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
      return { status: 401, data: { code: '1002', message: 'Unauthorized' } };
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
    '/api/v1/auth/register',
    '/api/v1/auth/refresh-token',
    '/api/v1/auth/logout',
    '/api/v1/auth/forgot-password',
    '/api/v1/auth/reset-password',
  ])(
    'does not attempt silent refresh on excluded auth endpoint %s',
    async url => {
      await useSessionStore.getState().setSession({
        token: 'old-token',
        refreshToken: 'refresh-1',
        role: 'PATIENT',
        user: { id: 'u1', role: 'PATIENT' },
      });

      let refreshCalls = 0;
      apiClient.defaults.adapter = mockAxiosAdapter(async config => {
        if (
          config.url === '/api/v1/auth/refresh-token' &&
          url !== '/api/v1/auth/refresh-token'
        ) {
          refreshCalls += 1;
        }
        return { status: 401, data: { code: '1002', message: 'Unauthorized' } };
      });

      await expect(apiClient.post(url, {})).rejects.toBeInstanceOf(ApiError);
      expect(refreshCalls).toBe(0);
      expect(clearSpy).toHaveBeenCalledTimes(1);
    },
  );

  it('preserves existing user.id and Keychain refresh token when /auth/refresh-token returns minimal payload', async () => {
    await useSessionStore.getState().setSession({
      token: 'expired-token',
      refreshToken: 'persisted-refresh-token',
      role: 'PATIENT',
      user: {
        id: 'pat-42',
        role: 'PATIENT',
        fullName: 'Nguyễn Thị Hoa',
        phone: '0912345678',
      },
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'rotated-access-only',
            },
          },
        };
      }
      if (config.headers?.Authorization === 'Bearer rotated-access-only') {
        return { status: 200, data: { code: 1000, data: { ok: true } } };
      }
      return { status: 401, data: { code: '1002', message: 'Expired' } };
    });

    const res = await apiClient.get('/api/v1/profile/person');
    expect(res.data.data).toEqual({ ok: true });
    expect(useSessionStore.getState().token).toBe('rotated-access-only');
    expect(useSessionStore.getState().refreshToken).toBe(
      'persisted-refresh-token',
    );
    expect(useSessionStore.getState().user).toMatchObject({
      id: 'pat-42',
      role: 'PATIENT',
      fullName: 'Nguyễn Thị Hoa',
    });
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it('does not clear session or offline MMKV drafts when /auth/refresh-token fails with NETWORK_ERROR or TIMEOUT', async () => {
    await useSessionStore.getState().setSession({
      token: 'expired-token',
      refreshToken: 'valid-refresh-token',
      role: 'PATIENT',
      user: { id: 'pat-99', role: 'PATIENT' },
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        const timeoutErr = Object.assign(
          new Error('timeout of 15000ms exceeded'),
          {
            isAxiosError: true,
            code: 'ECONNABORTED',
            config,
          },
        );
        throw timeoutErr;
      }
      return { status: 401, data: { code: '1002', message: 'Expired' } };
    });

    await expect(apiClient.get('/api/v1/profile/person')).rejects.toMatchObject(
      {
        code: 'TIMEOUT',
      },
    );
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().user?.id).toBe('pat-99');
    expect(useSessionStore.getState().refreshToken).toBe('valid-refresh-token');
  });

  it('skips silent refresh and clearSessionAndSensitiveCache when isLoggingOut is true', async () => {
    await useSessionStore.getState().setSession({
      token: 'logout-in-progress-token',
      refreshToken: 'logout-refresh-token',
      role: 'PATIENT',
      user: { id: 'u-out', role: 'PATIENT' },
    });
    useSessionStore.getState().setLoggingOut(true);

    let refreshCalls = 0;
    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        refreshCalls += 1;
      }
      return {
        status: 401,
        data: { code: '1002', message: 'Verification failed or expired' },
      };
    });

    await expect(apiClient.get('/api/v1/profile')).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(refreshCalls).toBe(0);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().sessionExpiredMessage).toBeNull();
    useSessionStore.getState().setLoggingOut(false);
  });

  it('does NOT set sessionExpiredMessage when a late 401 arrives after logout completed', async () => {
    useSessionStore.setState({
      token: null,
      refreshToken: null,
      role: null,
      user: null,
      isLoggingOut: false,
      sessionExpiredMessage: null,
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 401,
      data: { code: '1002', message: 'Token expired' },
    }));

    await expect(
      apiClient.get('/api/v1/profile', {
        headers: { Authorization: 'Bearer stale-logged-out-token' },
      }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().sessionExpiredMessage).toBeNull();
  });

  it('does NOT clear active session when a stale 401 belongs to a previous token', async () => {
    await useSessionStore.getState().setSession({
      token: 'fresh-new-session-token',
      role: 'PATIENT',
      user: { id: 'u-new', role: 'PATIENT' },
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 401,
      data: { code: '1002', message: 'Old token expired' },
    }));

    await expect(
      apiClient.get('/api/v1/profile', {
        headers: { Authorization: 'Bearer old-previous-session-token' },
      }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().token).toBe('fresh-new-session-token');
  });

  it('does NOT resurrect session or overwrite notice when logout starts during in-flight refresh', async () => {
    await useSessionStore.getState().setSession({
      token: 'expiring-token',
      refreshToken: 'refresh-inflight',
      role: 'PATIENT',
      user: { id: 'u-race', role: 'PATIENT' },
    });

    let resolveRefresh!: () => void;
    const refreshGate = new Promise<void>(resolve => {
      resolveRefresh = resolve;
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        await refreshGate;
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'should-not-persist',
              refresh_token: 'should-not-persist-refresh',
              user: { user_id: 1, role_id: 4 },
            },
          },
        };
      }
      return { status: 401, data: { code: '1002', message: 'Expired' } };
    });

    const reqPromise = apiClient.get('/api/v1/profile');
    await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
    useSessionStore.getState().setLoggingOut(true);
    resolveRefresh();

    await expect(reqPromise).rejects.toMatchObject({ code: '1002' });
    expect(useSessionStore.getState().token).toBe('expiring-token');
    expect(clearSpy).not.toHaveBeenCalled();

    useSessionStore.getState().setLoggingOut(false);
  });

  it('does NOT call clearSessionAndSensitiveCache when in-flight refresh fails after logout starts', async () => {
    await useSessionStore.getState().setSession({
      token: 'expiring-token-2',
      refreshToken: 'refresh-inflight-2',
      role: 'PATIENT',
      user: { id: 'u-race-2', role: 'PATIENT' },
    });

    let resolveRefresh!: () => void;
    const refreshGate = new Promise<void>(resolve => {
      resolveRefresh = resolve;
    });

    apiClient.defaults.adapter = mockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/refresh-token') {
        await refreshGate;
        return {
          status: 401,
          data: { code: '1008', message: 'REFRESH_TOKEN_INVALID' },
        };
      }
      return { status: 401, data: { code: '1002', message: 'Expired' } };
    });

    const reqPromise = apiClient.get('/api/v1/profile');
    await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
    useSessionStore.getState().setLoggingOut(true);
    resolveRefresh();

    await expect(reqPromise).rejects.toMatchObject({ code: '1008' });
    expect(clearSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().sessionExpiredMessage).toBeNull();

    useSessionStore.getState().setLoggingOut(false);
  });

  it('handles non-object responses, non-Bearer headers, and ApiError pass-through gracefully', async () => {
    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 200,
      data: 'plain-text-ok',
    }));
    const textRes = await apiClient.get('/api/v1/health');
    expect(textRes.data).toBe('plain-text-ok');

    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 200,
      data: { ok: true },
    }));
    const noCodeRes = await apiClient.get('/api/v1/ping');
    expect(noCodeRes.data).toEqual({ ok: true });

    apiClient.defaults.adapter = mockAxiosAdapter(async () => {
      throw new ApiError('already-normalized', { code: '1001', status: 400 });
    });
    await expect(apiClient.get('/api/v1/fail')).rejects.toMatchObject({
      message: 'already-normalized',
    });

    await useSessionStore.getState().setSession({
      token: 'non-bearer-session-token',
      role: 'PATIENT',
      user: { id: 'u-nb', role: 'PATIENT' },
    });
    apiClient.defaults.adapter = mockAxiosAdapter(async () => ({
      status: 401,
      data: { code: '1002', message: 'Expired' },
    }));
    await expect(
      apiClient.get('/api/v1/profile', {
        headers: { Authorization: 'Basic abc' },
      }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });

  it('invokes and unregisters sensitive cache clearers and safely handles null refreshToken or invalid meta', async () => {
    const { getMedicalMmkv } = require('../../../src/core/storage/mmkvStorage');
    getMedicalMmkv().set('drmayday-session-meta', '{invalid-json');

    const called = jest.fn();
    const throwing = jest.fn(() => {
      throw new Error('clearer failed');
    });
    const unregisterCalled = sessionStore.registerSensitiveCacheClearer(called);
    const unregisterThrowing =
      sessionStore.registerSensitiveCacheClearer(throwing);

    await useSessionStore.getState().setSession({
      token: 'meta-recovery-token',
      refreshToken: null,
      role: 'PATIENT',
      user: { id: 'u-meta', role: 'PATIENT' },
    });
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    expect(called).toHaveBeenCalledTimes(1);
    expect(throwing).toHaveBeenCalledTimes(1);

    unregisterCalled();
    unregisterThrowing();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    expect(called).toHaveBeenCalledTimes(1);
  });
});
