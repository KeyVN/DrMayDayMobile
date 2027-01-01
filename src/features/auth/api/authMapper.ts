import {
  normalizeUserRole,
  type AuthSessionPayload,
  type ChangePasswordRequestDto,
  type ForgotPasswordRequestDto,
  type LoginRequest,
  type LoginRequestDto,
  type LogoutRequestDto,
  type RefreshTokenRequestDto,
  type RegisterPatientRequest,
  type RegisterPatientResponse,
  type ResetPasswordRequestDto,
  type SignupRequestDto,
  type UserRole,
} from '../../../contracts/auth.contract';

export interface BackendLoginPayload {
  login_identifier: string;
  password: string;
}

export type BackendRegisterPayload = RegisterPatientRequest;

export interface BackendForgotPasswordPayload {
  phone_number?: string;
  email?: string;
}

export interface BackendResetPasswordPayload {
  phone_number?: string;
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
  person_id?: string | number;
  personId?: string | number;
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

export function normalizeBackendPhoneNumber(raw?: string | null): string {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) {
    return '';
  }
  const compact = trimmed.replace(/\s+/g, '');
  const intlMatch = /^\+84(\d{9})$/.exec(compact);
  if (intlMatch) {
    return `0${intlMatch[1]}`;
  }
  return compact;
}

export function mapLoginRequestToBackendPayload(
  dto: LoginRequestDto | LoginRequest,
): BackendLoginPayload {
  const rawIdentifier =
    ('login_identifier' in dto ? dto.login_identifier?.trim() : undefined) ||
    ('phone' in dto ? dto.phone?.trim() : undefined) ||
    ('email' in dto ? dto.email?.trim() : undefined) ||
    '';
  const loginIdentifier = normalizeBackendPhoneNumber(rawIdentifier);

  return {
    login_identifier: loginIdentifier,
    password: dto.password,
  };
}

export function mapRegisterRequestToBackendPayload(
  dto: RegisterPatientRequest | SignupRequestDto,
): RegisterPatientRequest {
  const rawPhone = dto.phone_number ?? ('phone' in dto ? dto.phone : '');
  const phoneNumber = normalizeBackendPhoneNumber(rawPhone);
  const cleanEmail =
    'email' in dto && typeof dto.email === 'string'
      ? dto.email.trim()
      : undefined;
  const rawUsername = dto.username?.trim();
  const username = rawUsername
    ? normalizeBackendPhoneNumber(rawUsername)
    : cleanEmail || phoneNumber;

  const payload: RegisterPatientRequest = {
    full_name: dto.full_name.trim(),
    phone_number: phoneNumber,
    username,
    password: dto.password,
    confirm_password: dto.confirm_password ?? dto.password,
  };

  const optionalKeys = [
    'date_of_birth',
    'gender',
    'province_city',
    'ward_commune',
    'street_address',
    'his_code',
  ] as const;

  for (const key of optionalKeys) {
    const rawValue = dto[key];
    if (typeof rawValue === 'string' && rawValue.trim().length > 0) {
      const trimmed = rawValue.trim();
      if (key === 'gender') {
        const normalizedGender = trimmed
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (normalizedGender === 'nu' || normalizedGender === 'female') {
          payload[key] = 'Nu';
        } else if (normalizedGender === 'nam' || normalizedGender === 'male') {
          payload[key] = 'Nam';
        }
      } else {
        payload[key] = trimmed;
      }
    }
  }

  return payload;
}

export const mapSignupRequestToBackendPayload =
  mapRegisterRequestToBackendPayload;

export function mapRegisterResponseToDomain(
  raw: unknown,
): RegisterPatientResponse {
  const record = unwrapEnvelopeData(raw) as unknown as RegisterPatientResponse;
  return {
    user_id: Number(record.user_id),
    person_id: Number(record.person_id),
    username: String(record.username ?? ''),
    full_name: String(record.full_name ?? ''),
    phone_number: String(record.phone_number ?? ''),
    role_name: String(record.role_name ?? 'BENH_NHAN'),
    is_active: Boolean(record.is_active ?? true),
    created_at: String(record.created_at ?? ''),
  };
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
): BackendLogoutPayload {
  const trimmed = refreshToken?.trim();
  return trimmed ? { refresh_token: trimmed } : {};
}

export function mapForgotPasswordToBackendPayload(
  dto: ForgotPasswordRequestDto,
): BackendForgotPasswordPayload {
  const payload: BackendForgotPasswordPayload = {};
  const phone = normalizeBackendPhoneNumber(dto.phone);
  const email = dto.email?.trim();

  if (phone) {
    payload.phone_number = phone;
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

  const phone = normalizeBackendPhoneNumber(dto.phone);
  const email = dto.email?.trim();

  if (phone) {
    payload.phone_number = phone;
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
export function mapAuthResponseToSession(
  raw: unknown,
  fallback?: {
    role?: UserRole | null;
    user?: AuthSessionPayload['user'] | null;
  },
): AuthSessionPayload {
  const data = unwrapEnvelopeData(raw);
  const token = data.token ?? data.access_token;

  if (typeof token !== 'string' || token.trim().length === 0) {
    throw new Error('Auth response is missing JWT token.');
  }

  const rawUser = data.user ?? data.user_info ?? {};
  const hasExplicitRole =
    data.role !== undefined ||
    rawUser.role !== undefined ||
    rawUser.role_name !== undefined ||
    rawUser.role_id !== undefined ||
    data.role_id !== undefined;
  let role: UserRole;
  try {
    role = normalizeAuthRole(
      data.role ?? rawUser.role ?? rawUser.role_name,
      rawUser.role_id ?? data.role_id,
      token,
    );
  } catch (err) {
    if (!hasExplicitRole && fallback?.role) {
      role = fallback.role;
    } else {
      throw err;
    }
  }

  const rawId = rawUser.id ?? rawUser.user_id;
  const userId =
    rawId !== undefined && rawId !== null
      ? String(rawId)
      : fallback?.user?.id ?? 'unknown';

  const rawPersonId = rawUser.person_id ?? rawUser.personId;
  const personId =
    rawPersonId !== undefined &&
    rawPersonId !== null &&
    String(rawPersonId).trim().length > 0
      ? String(rawPersonId).trim()
      : fallback?.user?.personId;

  const rawEmail =
    typeof rawUser.email === 'string' && rawUser.email.trim().length > 0
      ? rawUser.email.trim()
      : fallback?.user?.email;

  const session: AuthSessionPayload = {
    token,
    role,
    user: {
      id: userId,
      ...(personId ? { personId } : {}),
      role,
      fullName:
        rawUser.full_name ?? rawUser.fullName ?? fallback?.user?.fullName,
      phone: rawUser.phone ?? rawUser.phone_number ?? fallback?.user?.phone,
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
