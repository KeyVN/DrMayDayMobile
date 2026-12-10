import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  AuthSessionPayload,
  ChangePasswordRequestDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  RefreshTokenRequestDto,
  ResetPasswordRequestDto,
  SignupRequestDto,
} from '../../../contracts/auth.contract';
import { apiClient } from '../../../core/api/apiClient';
import { USE_MOCK } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import {
  mapAuthResponseToSession,
  mapChangePasswordToBackendPayload,
  mapForgotPasswordToBackendPayload,
  mapLoginRequestToBackendPayload,
  mapLogoutToBackendPayload,
  mapRefreshTokenToBackendPayload,
  mapResetPasswordToBackendPayload,
  mapSignupRequestToBackendPayload,
} from './authMapper';
import {
  mockChangePassword,
  mockForgotPassword,
  mockLogin,
  mockLogout,
  mockRefreshSession,
  mockResetPassword,
  mockSignup,
} from './authMock';

export interface AuthMessageResult {
  message: string;
}

export const authRepository = {
  async login(dto: LoginRequestDto): Promise<AuthSessionPayload> {
    if (USE_MOCK.auth) {
      return mockLogin(dto);
    }
    const payload = mapLoginRequestToBackendPayload(dto);
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/auth/login',
      payload,
    );
    return mapAuthResponseToSession(response.data);
  },

  async signup(dto: SignupRequestDto): Promise<AuthSessionPayload> {
    if (USE_MOCK.signup) {
      return mockSignup(dto);
    }
    const payload = mapSignupRequestToBackendPayload(dto);
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/auth/signup',
      payload,
    );
    return mapAuthResponseToSession(response.data);
  },

  async refreshSession(
    input?: RefreshTokenRequestDto | string,
  ): Promise<AuthSessionPayload> {
    const rawRefreshToken =
      typeof input === 'string'
        ? input
        : input?.refresh_token ?? getSessionState().refreshToken ?? '';
    if (USE_MOCK.auth) {
      return mockRefreshSession(rawRefreshToken);
    }
    const payload = mapRefreshTokenToBackendPayload(rawRefreshToken);
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/auth/refresh',
      payload,
      { _skipAuthRefresh: true } as Record<string, unknown>,
    );
    return mapAuthResponseToSession(response.data);
  },

  async logout(): Promise<void> {
    const refreshToken = getSessionState().refreshToken;
    if (USE_MOCK.auth) {
      await mockLogout(refreshToken);
      return;
    }
    const payload = mapLogoutToBackendPayload(refreshToken);
    await apiClient.post<SlideApiEnvelope<null>>(
      '/api/v1/auth/logout',
      payload,
    );
  },

  async forgotPassword(
    dto: ForgotPasswordRequestDto,
  ): Promise<AuthMessageResult> {
    if (USE_MOCK.auth) {
      return mockForgotPassword(dto);
    }
    const payload = mapForgotPasswordToBackendPayload(dto);
    const response = await apiClient.post<SlideApiEnvelope<null>>(
      '/api/v1/auth/forgot-password',
      payload,
    );
    return {
      message: response.data?.message ?? 'Đã gửi hướng dẫn khôi phục mật khẩu.',
    };
  },

  async resetPassword(
    dto: ResetPasswordRequestDto,
  ): Promise<AuthMessageResult> {
    if (USE_MOCK.auth) {
      return mockResetPassword(dto);
    }
    const payload = mapResetPasswordToBackendPayload(dto);
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/auth/reset-password',
      payload,
    );
    return {
      message: response.data?.message ?? 'Đặt lại mật khẩu thành công.',
    };
  },

  async changePassword(
    dto: ChangePasswordRequestDto,
  ): Promise<AuthMessageResult> {
    if (USE_MOCK.auth) {
      return mockChangePassword(dto, getSessionState().user?.phone);
    }
    const payload = mapChangePasswordToBackendPayload(dto);
    const response = await apiClient.put<SlideApiEnvelope<null>>(
      '/api/v1/auth/change-password',
      payload,
    );
    return {
      message: response.data?.message ?? 'Đổi mật khẩu thành công.',
    };
  },
};
