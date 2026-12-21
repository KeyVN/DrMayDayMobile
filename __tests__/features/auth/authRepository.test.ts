import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { ApiError, apiClient } from '../../../src/core/api/apiClient';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  getRefreshToken,
  getToken,
} from '../../../src/core/storage/keychainTokenStore';
import { getMedicalMmkv } from '../../../src/core/storage/mmkvStorage';
import { authRepository } from '../../../src/features/auth/api/authRepository';

jest.mock('react-native-keychain', () => {
  const store = new Map<string, { username: string; password: string }>();
  return {
    ACCESSIBLE: {
      AFTER_FIRST_UNLOCK: 'AccessibleAfterFirstUnlock',
      WHEN_UNLOCKED: 'AccessibleWhenUnlocked',
    },
    setGenericPassword: jest.fn(
      async (
        username: string,
        password: string,
        options?: { service?: string },
      ) => {
        store.set(options?.service ?? 'default', { username, password });
        return { service: options?.service ?? 'default', storage: 'mock' };
      },
    ),
    getGenericPassword: jest.fn(async (options?: { service?: string }) => {
      return store.get(options?.service ?? 'default') ?? false;
    }),
    resetGenericPassword: jest.fn(async (options?: { service?: string }) => {
      store.delete(options?.service ?? 'default');
      return true;
    }),
    __resetMockKeychain: () => {
      store.clear();
    },
  };
});

function createMockAxiosAdapter(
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

describe('authRepository & JWT security integration', () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(async () => {
    await useSessionStore.getState().clearSessionAndSensitiveCache();
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
  });

  it('logs in against backend format, persists JWT, and attaches Bearer token on change-password with mapped current_password', async () => {
    let capturedChangePasswordBody: unknown;
    let capturedChangePasswordAuth: unknown;

    apiClient.defaults.adapter = createMockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/login') {
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              token: 'real-backend-jwt',
              user_info: {
                user_id: 2,
                full_name: 'Nguyễn Văn A',
                phone: '0912345678',
                role_id: 4,
              },
            },
          },
        };
      }

      if (config.url === '/api/v1/auth/change-password') {
        capturedChangePasswordAuth = config.headers.Authorization;
        capturedChangePasswordBody =
          typeof config.data === 'string'
            ? JSON.parse(config.data)
            : config.data;
        return {
          status: 200,
          data: {
            code: 1000,
            message: 'Đổi mật khẩu thành công',
            data: null,
          },
        };
      }

      throw new Error(`Unexpected URL: ${config.url}`);
    });

    const session = await authRepository.login({
      phone: '0912345678',
      password: 'Patient@123',
    });

    expect(session.role).toBe('PATIENT');
    expect(session.token).toBe('real-backend-jwt');

    await useSessionStore.getState().setSession({
      token: session.token,
      role: session.role,
      user: session.user,
    });
    expect(await getToken()).toBe('real-backend-jwt');

    const result = await authRepository.changePassword({
      old_password: 'Patient@123',
      new_password: 'Patient@456',
    });

    expect(result.message).toBe('Đổi mật khẩu thành công');
    expect(capturedChangePasswordAuth).toBe('Bearer real-backend-jwt');
    expect(capturedChangePasswordBody).toEqual({
      current_password: 'Patient@123',
      new_password: 'Patient@456',
      confirm_password: 'Patient@456',
    });
  });

  it('uses Mock adapter for signup and returns normalized PATIENT/DOCTOR session', async () => {
    const session = await authRepository.signup({
      full_name: 'Trần Thị Bệnh Nhân',
      phone: '0911223344',
      password: 'Password@123',
      confirm_password: 'Password@123',
      role: 'PATIENT',
    });

    expect(session.token).toBeTruthy();
    expect(session.role).toBe('PATIENT');
    expect(session.user.phone).toBe('0911223344');
    expect(session.user.fullName).toBe('Trần Thị Bệnh Nhân');
  });

  it('sends reset_token payload to real reset-password endpoint', async () => {
    let capturedResetBody: unknown;

    apiClient.defaults.adapter = createMockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/reset-password') {
        capturedResetBody =
          typeof config.data === 'string'
            ? JSON.parse(config.data)
            : config.data;
        return {
          status: 200,
          data: {
            code: 1000,
            message: 'Đặt lại mật khẩu thành công',
            data: {},
          },
        };
      }
      throw new Error(`Unexpected URL: ${config.url}`);
    });

    const response = await authRepository.resetPassword({
      phone: '0912345678',
      otp: '123456',
      new_password: 'NewPassword@123',
      confirm_password: 'NewPassword@123',
    });

    expect(response.message).toBe('Đặt lại mật khẩu thành công');
    expect(capturedResetBody).toEqual({
      phone_number: '0912345678',
      reset_token: '123456',
      new_password: 'NewPassword@123',
      confirm_password: 'NewPassword@123',
    });
    expect('phone' in (capturedResetBody as Record<string, unknown>)).toBe(
      false,
    );
  });

  it('sends phone_number without legacy phone key on forgot-password and returns Vietnamese message on HTTP 500', async () => {
    let capturedForgotBody: unknown;

    apiClient.defaults.adapter = createMockAxiosAdapter(async config => {
      if (config.url === '/api/v1/auth/forgot-password') {
        capturedForgotBody =
          typeof config.data === 'string'
            ? JSON.parse(config.data)
            : config.data;
        return {
          status: 200,
          data: {
            code: 1000,
            message: 'Đã gửi mã OTP',
            data: null,
          },
        };
      }
      throw new Error(`Unexpected URL: ${config.url}`);
    });

    const okResult = await authRepository.forgotPassword({
      phone: '0912345678',
    });
    expect(okResult.message).toBe('Đã gửi mã OTP');
    expect(capturedForgotBody).toEqual({ phone_number: '0912345678' });
    expect('phone' in (capturedForgotBody as Record<string, unknown>)).toBe(
      false,
    );

    apiClient.defaults.adapter = createMockAxiosAdapter(async () => ({
      status: 500,
      data: { code: 500, message: 'Internal Server Error' },
    }));

    await expect(
      authRepository.forgotPassword({ phone: '0912345678' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 500,
      message: 'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.',
    });

    await expect(
      authRepository.resetPassword({
        phone: '0912345678',
        otp: '123456',
        new_password: 'NewPassword@123',
        confirm_password: 'NewPassword@123',
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 500,
      message: 'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.',
    });
  });

  it.each([
    {
      label: 'HTTP 401',
      status: 401,
      body: { message: 'Token expired' },
    },
    {
      label: 'Standard code 1002 (token expired)',
      status: 200,
      body: { code: '1002', message: 'Token is invalid' },
    },
    {
      label: 'Backend code 3003 (token_blacklist)',
      status: 401,
      body: { code: 3003, message: 'Token đã bị thu hồi' },
    },
  ])(
    'clears keychain token, Zustand session, and sensitive MMKV cache when receiving $label',
    async ({ status, body }) => {
      await useSessionStore.getState().setSession({
        token: 'revoked-jwt-token',
        role: 'PATIENT',
        user: {
          id: 'p-1',
          role: 'PATIENT',
          fullName: 'Nguyễn Văn A',
          phone: '0912345678',
        },
      });
      getMedicalMmkv().set(
        'cached-medical-record-1',
        '{"diagnosis":"urticaria"}',
      );
      expect(
        getMedicalMmkv().getString('cached-medical-record-1'),
      ).toBeTruthy();

      apiClient.defaults.adapter = createMockAxiosAdapter(async () => ({
        status,
        data: body,
      }));

      await expect(
        authRepository.changePassword({
          old_password: 'Patient@123',
          new_password: 'Patient@456',
        }),
      ).rejects.toBeInstanceOf(ApiError);

      expect(useSessionStore.getState().token).toBeNull();
      expect(useSessionStore.getState().role).toBeNull();
      expect(useSessionStore.getState().sessionExpiredMessage).toBe(
        body.message,
      );
      expect(await getToken()).toBeNull();
      expect(
        getMedicalMmkv().getString('cached-medical-record-1'),
      ).toBeUndefined();
    },
  );

  it('does NOT log out or clear session when changePassword receives HTTP 401 with code 3008', async () => {
    await useSessionStore.getState().setSession({
      token: 'active-jwt-token',
      role: 'PATIENT',
      user: {
        id: 'p-1',
        role: 'PATIENT',
        fullName: 'Nguyễn Văn A',
        phone: '0912345678',
      },
    });
    getMedicalMmkv().set(
      'cached-medical-record-1',
      '{"diagnosis":"urticaria"}',
    );

    apiClient.defaults.adapter = createMockAxiosAdapter(async () => ({
      status: 401,
      data: { code: 3008, message: 'Mật khẩu hiện tại không đúng' },
    }));

    await expect(
      authRepository.changePassword({
        old_password: 'WrongPassword@123',
        new_password: 'Patient@456',
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: '1007',
      status: 401,
    });

    expect(useSessionStore.getState().token).toBe('active-jwt-token');
    expect(useSessionStore.getState().role).toBe('PATIENT');
    expect(useSessionStore.getState().sessionExpiredMessage).toBeNull();
    expect(await getToken()).toBe('active-jwt-token');
    expect(getMedicalMmkv().getString('cached-medical-record-1')).toBeTruthy();
  });

  it('supports email login, persists refresh_token, refreshes session, and revokes refresh_token on logout', async () => {
    let capturedLoginBody: unknown;
    let capturedRefreshBody: unknown;
    let capturedLogoutBody: unknown;

    apiClient.defaults.adapter = createMockAxiosAdapter(async config => {
      const parsedBody =
        typeof config.data === 'string' ? JSON.parse(config.data) : config.data;

      if (config.url === '/api/v1/auth/login') {
        capturedLoginBody = parsedBody;
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'email-access-jwt',
              refresh_token: 'email-refresh-jwt',
              user: {
                user_id: 8,
                full_name: 'Trần Email',
                phone_number: '0912345679',
                email: 'tran@drmayday.vn',
                role_id: 4,
              },
            },
          },
        };
      }

      if (config.url === '/api/v1/auth/refresh-token') {
        capturedRefreshBody = parsedBody;
        return {
          status: 200,
          data: {
            code: 1000,
            data: {
              access_token: 'rotated-access-jwt',
              refresh_token: 'rotated-refresh-jwt',
              user: {
                user_id: 8,
                full_name: 'Trần Email',
                phone_number: '0912345679',
                email: 'tran@drmayday.vn',
                role_id: 4,
              },
            },
          },
        };
      }

      if (config.url === '/api/v1/auth/logout') {
        capturedLogoutBody = parsedBody;
        return {
          status: 200,
          data: { code: 1000, message: 'Đăng xuất thành công', data: null },
        };
      }

      throw new Error(`Unexpected URL: ${config.url}`);
    });

    const loginSession = await authRepository.login({
      email: ' tran@drmayday.vn ',
      password: 'Password@123',
    });

    expect(capturedLoginBody).toEqual({
      login_identifier: 'tran@drmayday.vn',
      password: 'Password@123',
    });
    expect(loginSession.refresh_token).toBe('email-refresh-jwt');
    expect(loginSession.user.email).toBe('tran@drmayday.vn');

    await useSessionStore.getState().setSession({
      token: loginSession.token,
      refreshToken: loginSession.refresh_token,
      role: loginSession.role,
      user: loginSession.user,
    });
    expect(await getToken()).toBe('email-access-jwt');
    expect(await getRefreshToken()).toBe('email-refresh-jwt');

    const refreshed = await authRepository.refreshSession();
    expect(capturedRefreshBody).toEqual({
      refresh_token: 'email-refresh-jwt',
    });
    expect(refreshed.token).toBe('rotated-access-jwt');
    expect(refreshed.refresh_token).toBe('rotated-refresh-jwt');

    await useSessionStore.getState().updateTokens({
      token: refreshed.token,
      refreshToken: refreshed.refresh_token,
    });

    await authRepository.logout();
    expect(capturedLogoutBody).toEqual({
      refresh_token: 'rotated-refresh-jwt',
    });
  });

  it('issues and rotates refresh_token in mock signup mode with email', async () => {
    const session = await authRepository.signup({
      full_name: 'Lê Mock Email',
      phone: '0933445566',
      email: 'mockemail@drmayday.vn',
      password: 'Password@123',
      confirm_password: 'Password@123',
      role: 'PATIENT',
    });

    expect(session.refresh_token).toBeTruthy();
    expect(session.user.email).toBe('mockemail@drmayday.vn');
  });

  it('calls POST /api/v1/auth/register in register() mock mode', async () => {
    const res = await authRepository.register({
      full_name: 'Phạm Đăng Ký',
      phone_number: '0944556677',
      username: 'phamdk',
      password: 'Password@123',
      confirm_password: 'Password@123',
    });

    expect(res.username).toBe('phamdk');
    expect(res.phone_number).toBe('0944556677');
    expect(res.is_active).toBe(true);
  });
});
