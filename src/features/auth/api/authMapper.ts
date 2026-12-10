import {
  normalizeUserRole,
  type AuthSessionPayload,
  type ChangePasswordRequestDto,
  type ForgotPasswordRequestDto,
  type LoginRequestDto,
  type LogoutRequestDto,
  type RefreshTokenRequestDto,
  type ResetPasswordRequestDto,
  type SignupRequestDto,
  type UserRole,
} from '../../../contracts/auth.contract';

export interface BackendLoginPayload {
  phone?: string;
  email?: string;
  password: string;
}

export interface BackendForgotPasswordPayload {
  phone?: string;
  email?: string;
}

export interface BackendResetPasswordPayload {
  phone?: string;
  email?: string;
  reset_token: string;
  new_password: string;
  confirm_password: string;
}

export interface BackendChangePasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface BackendRefreshTokenPayload {
  refresh_token: string;
}

export type BackendLogoutPayload = LogoutRequestDto;

interface RawUserRecord {
  id?: string | number;
  user_id?: string | number;
  full_name?: string;
  fullName?: string;
  phone?: string;
  phone_number?: string;
  email?: string | null;
  role?: string;
  role_name?: string;
  role_id?: string | number;
}

interface RawAuthData {
  token?: string;
  access_token?: string;
  refresh_token?: string;
  refreshToken?: string;
  role?: string;
  role_id?: string | number;
  user?: RawUserRecord;
  user_info?: RawUserRecord;
}

const BACKEND_ROLE_ID_TO_RAW_ROLE: Record<string, string> = {
  '2': 'BAC_SI',
  '4': 'BENH_NHAN',
};

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64UrlToString(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);

    let bits = 0;
    let bitCount = 0;
    const bytes: number[] = [];

    for (let i = 0; i < padded.length; i += 1) {
      const ch = padded[i];
      if (ch === '=') {
        break;
      }
      const idx = BASE64_ALPHABET.indexOf(ch);
      if (idx === -1) {
        return null;
      }
      bits = bits * 64 + idx;
      bitCount += 6;
      if (bitCount >= 8) {
        bitCount -= 8;
        const divisor = Math.pow(2, bitCount);
        bytes.push(Math.floor(bits / divisor) % 256);
        bits %= divisor;
      }
    }

    let result = '';
    for (let i = 0; i < bytes.length; i += 1) {
      result += String.fromCharCode(bytes[i]);
    }
    return result;
  } catch {
    return null;
  }
}

function extractRoleFromJwt(token?: string | null): string | undefined {
  if (!token) {
    return undefined;
  }
  const parts = token.split('.');
  if (parts.length < 2) {
    return undefined;
  }
  const decoded = decodeBase64UrlToString(parts[1]);
  if (!decoded) {
    return undefined;
  }
  try {
    const payload = JSON.parse(decoded) as Record<string, unknown>;
    const claim = payload.role ?? payload.role_name ?? payload.authority;
    return typeof claim === 'string' ? claim : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Normalizes any Backend or Slide API role variant into canonical `UserRole`.
 * Checks explicit role string first, then DrMayDayBackend `role_id` (2=BAC_SI, 4=BENH_NHAN),
 * then JWT `role` claim. Throws on unsupported roles (e.g. admin) to prevent misrouting.
 */
export function normalizeAuthRole(
  rawRole?: string | null,
  roleId?: string | number | null,
  jwtToken?: string | null,
): UserRole {
  if (rawRole && rawRole.trim().length > 0) {
    return normalizeUserRole(rawRole);
  }

  if (roleId !== undefined && roleId !== null) {
    const mappedById = BACKEND_ROLE_ID_TO_RAW_ROLE[String(roleId).trim()];
    if (mappedById) {
      return normalizeUserRole(mappedById);
    }
    throw new Error(`Unsupported user role_id: "${String(roleId)}"`);
  }

  const jwtRole = extractRoleFromJwt(jwtToken);
  if (jwtRole) {
    return normalizeUserRole(jwtRole);
  }

  return normalizeUserRole(rawRole);
}

export function mapLoginRequestToBackendPayload(
  dto: LoginRequestDto,
): BackendLoginPayload {
  const payload: BackendLoginPayload = {
    password: dto.password,
  };

  const phone = dto.phone?.trim();
  const email = dto.email?.trim();

  if (phone) {
    payload.phone = phone;
  }
  if (email) {
    payload.email = email;
  }

  return payload;
}

export function mapSignupRequestToBackendPayload(
  dto: SignupRequestDto,
): SignupRequestDto {
  const cleanEmail = dto.email?.trim();
  const payload: SignupRequestDto = {
    full_name: dto.full_name.trim(),
    phone: dto.phone.trim(),
    password: dto.password,
    ...(dto.confirm_password !== undefined
      ? { confirm_password: dto.confirm_password }
      : {}),
    ...(dto.role ? { role: dto.role } : {}),
  };

  if (cleanEmail) {
    payload.email = cleanEmail;
  }

  return payload;
}

export function mapRefreshTokenToBackendPayload(
  input: RefreshTokenRequestDto | string,
): BackendRefreshTokenPayload {
  const token = typeof input === 'string' ? input : input.refresh_token;
  return {
    refresh_token: token.trim(),
  };
}

export function mapLogoutToBackendPayload(
  refreshToken?: string | null,
): BackendLogoutPayload | undefined {
  const trimmed = refreshToken?.trim();
  return trimmed ? { refresh_token: trimmed } : undefined;
}

export function mapForgotPasswordToBackendPayload(
  dto: ForgotPasswordRequestDto,
): BackendForgotPasswordPayload {
  const payload: BackendForgotPasswordPayload = {};
  const phone = dto.phone?.trim();
  const email = dto.email?.trim();

  if (phone) {
    payload.phone = phone;
  }
  if (email) {
    payload.email = email;
  }

  return payload;
}

export function mapResetPasswordToBackendPayload(
  dto: ResetPasswordRequestDto,
): BackendResetPasswordPayload {
  const payload: BackendResetPasswordPayload = {
    reset_token: dto.otp.trim(),
    new_password: dto.new_password,
    confirm_password: dto.confirm_password ?? dto.new_password,
  };

  const phone = dto.phone?.trim();
  const email = dto.email?.trim();

  if (phone) {
    payload.phone = phone;
  }
  if (email) {
    payload.email = email;
  }

  return payload;
}

/**
 * Bidirectional change-password mapper (SLIDE 2 `old_password` <-> DrMayDayBackend `current_password`).
 */
export function mapChangePasswordToBackendPayload(
  dto: ChangePasswordRequestDto & { oldPassword?: string },
): BackendChangePasswordPayload {
  const currentPassword =
    dto.current_password ?? dto.old_password ?? dto.oldPassword ?? '';

  return {
    current_password: currentPassword,
    new_password: dto.new_password,
    confirm_password: dto.confirm_password ?? dto.new_password,
  };
}

export function mapBackendChangePasswordToSlideDto(
  payload: BackendChangePasswordPayload,
): ChangePasswordRequestDto {
  return {
    old_password: payload.current_password,
    current_password: payload.current_password,
    new_password: payload.new_password,
    confirm_password: payload.confirm_password,
  };
}

function unwrapEnvelopeData(raw: unknown): RawAuthData {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Invalid auth response payload.');
  }
  const record = raw as Record<string, unknown>;
  if (
    'data' in record &&
    typeof record.data === 'object' &&
    record.data !== null
  ) {
    return record.data as RawAuthData;
  }
  return record as RawAuthData;
}

/**
 * Maps either DrMayDayBackend (`user_info` + `role_id`) or Slide API (`user` + `role`)
 * login/signup response into canonical `AuthSessionPayload`.
 */
export function mapAuthResponseToSession(raw: unknown): AuthSessionPayload {
  const data = unwrapEnvelopeData(raw);
  const token = data.token ?? data.access_token;

  if (typeof token !== 'string' || token.trim().length === 0) {
    throw new Error('Auth response is missing JWT token.');
  }

  const rawUser = data.user ?? data.user_info ?? {};
  const role = normalizeAuthRole(
    data.role ?? rawUser.role ?? rawUser.role_name,
    rawUser.role_id ?? data.role_id,
    token,
  );

  const rawId = rawUser.id ?? rawUser.user_id;
  const userId =
    rawId !== undefined && rawId !== null ? String(rawId) : 'unknown';

  const rawEmail =
    typeof rawUser.email === 'string' && rawUser.email.trim().length > 0
      ? rawUser.email.trim()
      : undefined;

  const session: AuthSessionPayload = {
    token,
    role,
    user: {
      id: userId,
      role,
      fullName: rawUser.full_name ?? rawUser.fullName,
      phone: rawUser.phone ?? rawUser.phone_number,
      email: rawEmail,
    },
  };

  const refreshToken = data.refresh_token ?? data.refreshToken;
  if (typeof refreshToken === 'string' && refreshToken.trim().length > 0) {
    session.refresh_token = refreshToken.trim();
  }

  return session;
}

export const mapAuthSessionResponse = mapAuthResponseToSession;
