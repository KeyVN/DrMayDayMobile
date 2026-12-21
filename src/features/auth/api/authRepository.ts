import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  AuthSessionPayload,
  ChangePasswordRequestDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  RefreshTokenRequestDto,
  RegisterPatientRequest,
  RegisterPatientResponse,
  ResetPasswordRequestDto,
  SignupRequestDto,
} from '../../../contracts/auth.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { normalizeApiError } from '../../../core/api/errorCodes';
import { USE_MOCK } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import {
  mapAuthResponseToSession,
  mapChangePasswordToBackendPayload,
  mapForgotPasswordToBackendPayload,
  mapLoginRequestToBackendPayload,
  mapLogoutToBackendPayload,
  mapRefreshTokenToBackendPayload,
  mapRegisterRequestToBackendPayload,
  mapRegisterResponseToDomain,
  mapResetPasswordToBackendPayload,
} from './authMapper';
import {
  mockChangePassword,
  mockForgotPassword,
  mockLogin,
  mockLogout,
  mockRefreshSession,
  mockRegister,
  mockResetPassword,
  mockSignup,
} from './authMock';

export interface AuthMessageResult {
  message: string;
}

const FRIENDLY_SERVER_500_MESSAGE =
  'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.';

function rethrowRecoveryError(error: unknown): never {
  const normalized =
    error instanceof ApiError && error.normalized
      ? error.normalized
      : normalizeApiError(error);
  const status =
    error instanceof ApiError
      ? error.status ?? normalized.httpStatus
      : normalized.httpStatus;
  const code =
    error instanceof ApiError
      ? String(error.code ?? normalized.code ?? '')
      : String(normalized.code ?? '');

  if (status === 500 || code === '1012') {
    const friendlyNormalized = {
      ...normalized,
      message: FRIENDLY_SERVER_500_MESSAGE,
    };
    throw new ApiError(FRIENDLY_SERVER_500_MESSAGE, {
      code: friendlyNormalized.code,
      status: status ?? friendlyNormalized.httpStatus,
      raw: error instanceof ApiError ? error.raw : error,
      normalized: friendlyNormalized,
    });
  }

  throw error;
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

  async register(
    dto: RegisterPatientRequest | SignupRequestDto,
  ): Promise<RegisterPatientResponse> {
    if (USE_MOCK.signup) {
      return mockRegister(dto);
    }
    const payload = mapRegisterRequestToBackendPayload(dto);
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/auth/register',
      payload,
    );
    return mapRegisterResponseToDomain(response.data);
  },

  async signup(dto: SignupRequestDto): Promise<AuthSessionPayload> {
    if (USE_MOCK.signup) {
      return mockSignup(dto);
    }
    const payload = mapRegisterRequestToBackendPayload(dto);
    const response = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/auth/register',
      payload,
    );
    const raw = response.data;
    const data =
      typeof raw === 'object' && raw !== null && 'data' in raw && raw.data
        ? (raw.data as Record<string, unknown>)
        : (raw as unknown as Record<string, unknown>);
    if (
      data &&
      (typeof data.access_token === 'string' || typeof data.token === 'string')
    ) {
      return mapAuthResponseToSession(raw);
    }
    return this.login({
      login_identifier: payload.phone_number,
      password: payload.password,
    });
  },

  async refreshToken(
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
      '/api/v1/auth/refresh-token',
      payload,
      { _skipAuthRefresh: true } as Record<string, unknown>,
    );
    return mapAuthResponseToSession(response.data);
  },

  async refreshSession(
    input?: RefreshTokenRequestDto | string,
  ): Promise<AuthSessionPayload> {
    return this.refreshToken(input);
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
    try {
      const response = await apiClient.post<SlideApiEnvelope<null>>(
        '/api/v1/auth/forgot-password',
        payload,
      );
      return {
        message:
          response.data?.message ?? 'Đã gửi hướng dẫn khôi phục mật khẩu.',
      };
    } catch (error) {
      rethrowRecoveryError(error);
    }
  },

  async resetPassword(
    dto: ResetPasswordRequestDto,
  ): Promise<AuthMessageResult> {
    if (USE_MOCK.auth) {
      return mockResetPassword(dto);
    }
    const payload = mapResetPasswordToBackendPayload(dto);
    try {
      const response = await apiClient.post<SlideApiEnvelope<unknown>>(
        '/api/v1/auth/reset-password',
        payload,
      );
      return {
        message: response.data?.message ?? 'Đặt lại mật khẩu thành công.',
      };
    } catch (error) {
      rethrowRecoveryError(error);
    }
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
