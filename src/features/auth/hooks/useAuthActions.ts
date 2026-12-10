import { useMutation } from '@tanstack/react-query';
import type {
  AuthSessionPayload,
  ChangePasswordRequestDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  ResetPasswordRequestDto,
  SignupRequestDto,
} from '../../../contracts/auth.contract';
import { ApiError } from '../../../core/api/apiClient';
import { normalizeApiError } from '../../../core/api/errorCodes';
import {
  clearSessionAndSensitiveCache,
  useSessionStore,
} from '../../../core/session/sessionStore';
import { queryClient } from '../../../core/storage/QueryPersistProvider';
import { authRepository, type AuthMessageResult } from '../api/authRepository';

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.normalized?.message ?? error.message;
  }
  return normalizeApiError(error).message;
}

export function useLoginMutation() {
  const setSession = useSessionStore(state => state.setSession);

  return useMutation<AuthSessionPayload, Error, LoginRequestDto>(
    {
      mutationFn: async dto => {
        const session = await authRepository.login(dto);
        const refreshToken = session.refresh_token ?? session.refreshToken;
        await setSession({
          token: session.token,
          ...(refreshToken ? { refreshToken } : {}),
          role: session.role,
          user: session.user,
        });
        return session;
      },
    },
    queryClient,
  );
}

export function useSignupMutation() {
  const setSession = useSessionStore(state => state.setSession);

  return useMutation<AuthSessionPayload, Error, SignupRequestDto>(
    {
      mutationFn: async dto => {
        const session = await authRepository.signup(dto);
        const refreshToken = session.refresh_token ?? session.refreshToken;
        await setSession({
          token: session.token,
          ...(refreshToken ? { refreshToken } : {}),
          role: session.role,
          user: session.user,
        });
        return session;
      },
    },
    queryClient,
  );
}

export function useLogoutMutation() {
  return useMutation<void, Error, void>(
    {
      mutationFn: async () => {
        try {
          await authRepository.logout();
        } finally {
          await clearSessionAndSensitiveCache();
        }
      },
    },
    queryClient,
  );
}

export function useForgotPasswordMutation() {
  return useMutation<AuthMessageResult, Error, ForgotPasswordRequestDto>(
    {
      mutationFn: dto => authRepository.forgotPassword(dto),
    },
    queryClient,
  );
}

export function useResetPasswordMutation() {
  return useMutation<AuthMessageResult, Error, ResetPasswordRequestDto>(
    {
      mutationFn: dto => authRepository.resetPassword(dto),
    },
    queryClient,
  );
}

export function useChangePasswordMutation() {
  return useMutation<AuthMessageResult, Error, ChangePasswordRequestDto>(
    {
      mutationFn: async dto => {
        const result = await authRepository.changePassword(dto);
        await clearSessionAndSensitiveCache(
          'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.',
          'success',
        );
        return result;
      },
    },
    queryClient,
  );
}
