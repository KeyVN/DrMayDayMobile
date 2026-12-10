import { z } from 'zod';

/**
 * Canonical domain user role for DrMayDayMobile.
 * Raw backend variants (e.g. `BAC_SI`, `BENH_NHAN`) must be normalized
 * via `normalizeUserRole` at the Auth adapter seam.
 */
export type UserRole = 'PATIENT' | 'DOCTOR';

const DOCTOR_ROLE_ALIASES = new Set(['DOCTOR', 'BAC_SI', 'BACSI']);
const PATIENT_ROLE_ALIASES = new Set(['PATIENT', 'BENH_NHAN', 'BENHNHAN']);

/**
 * Normalizes backend/slide role variants into canonical `UserRole`.
 * Throws if the role is missing or unrecognized to prevent silent misrouting.
 */
export function normalizeUserRole(
  rawRole: string | null | undefined,
): UserRole {
  const normalized = rawRole?.trim().toUpperCase() ?? '';
  if (DOCTOR_ROLE_ALIASES.has(normalized)) {
    return 'DOCTOR';
  }
  if (PATIENT_ROLE_ALIASES.has(normalized)) {
    return 'PATIENT';
  }
  throw new Error(`Unsupported user role: "${String(rawRole)}"`);
}

export const userRoleSchema: z.ZodType<UserRole> = z
  .string()
  .transform((value, ctx) => {
    try {
      return normalizeUserRole(value);
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: `Unsupported user role: "${value}"`,
      });
      return z.NEVER;
    }
  });

export interface LoginRequestDto {
  phone?: string;
  email?: string;
  password: string;
}

export interface SignupRequestDto {
  phone: string;
  email?: string;
  password: string;
  confirm_password?: string;
  full_name: string;
  role?: UserRole;
}

export interface ForgotPasswordRequestDto {
  phone?: string;
  email?: string;
}

export interface ResetPasswordRequestDto {
  phone?: string;
  email?: string;
  otp: string;
  new_password: string;
  confirm_password?: string;
}

/**
 * Supports both Slide API (`old_password`) and DrMayDayBackend (`current_password`).
 */
export interface ChangePasswordRequestDto {
  old_password?: string;
  current_password?: string;
  new_password: string;
  confirm_password?: string;
}

export interface RefreshTokenRequestDto {
  refresh_token: string;
}

export interface LogoutRequestDto {
  refresh_token?: string;
}

export interface AuthUserSummary {
  id: string;
  role: UserRole;
  fullName?: string;
  phone?: string;
  email?: string;
}

export interface AuthSessionPayload {
  token: string;
  refresh_token?: string;
  refreshToken?: string | null;
  role: UserRole;
  user: AuthUserSummary;
}
