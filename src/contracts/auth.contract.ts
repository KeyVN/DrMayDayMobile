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

export interface LoginRequest {
  login_identifier: string;
  password: string;
}

export interface LoginResponseUserInfo {
  user_id?: number | string;
  id?: number | string;
  person_id?: number | string;
  personId?: number | string;
  username?: string;
  full_name?: string;
  phone_number?: string;
  phone?: string;
  email?: string | null;
  role_name?: string;
  role?: string;
  role_id?: number | string;
}

export interface LoginResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
  refresh_expires_in?: number;
  user?: LoginResponseUserInfo;
}

export interface RegisterPatientRequest {
  full_name: string;
  phone_number: string;
  username: string;
  password: string;
  confirm_password: string;
  date_of_birth?: string;
  gender?: string;
  province_city?: string;
  ward_commune?: string;
  street_address?: string;
  his_code?: string;
}

export interface RegisterPatientResponse {
  user_id: number;
  person_id: number;
  username: string;
  full_name: string;
  phone_number: string;
  role_name: string;
  is_active: boolean;
  created_at: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface LogoutRequest {
  refresh_token?: string;
}

export interface LoginRequestDto {
  login_identifier?: string;
  phone?: string;
  email?: string;
  password: string;
}

export interface SignupRequestDto {
  phone: string;
  phone_number?: string;
  username?: string;
  email?: string;
  password: string;
  confirm_password?: string;
  full_name: string;
  date_of_birth?: string;
  gender?: string;
  province_city?: string;
  ward_commune?: string;
  street_address?: string;
  his_code?: string;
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
  personId?: string;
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
