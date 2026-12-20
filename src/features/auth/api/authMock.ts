import type {
  AuthSessionPayload,
  ChangePasswordRequestDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  RegisterPatientRequest,
  RegisterPatientResponse,
  ResetPasswordRequestDto,
  SignupRequestDto,
} from '../../../contracts/auth.contract';
import { ApiError } from '../../../core/api/apiClient';
import { normalizeApiError } from '../../../core/api/errorCodes';
import {
  mapAuthResponseToSession,
  mapChangePasswordToBackendPayload,
} from './authMapper';

interface MockAccount {
  id: string;
  phone: string;
  email?: string;
  password: string;
  fullName: string;
  rawRole: string;
}

const MOCK_OTP_CODE = '123456';

const INITIAL_MOCK_ACCOUNTS: MockAccount[] = [
  {
    id: '2',
    phone: '0912345678',
    email: 'patient@drmayday.vn',
    password: 'Patient@123',
    fullName: 'Nguyễn Văn A',
    rawRole: 'BENH_NHAN',
  },
  {
    id: 'doc-001',
    phone: '0988776656',
    email: 'doctor@drmayday.vn',
    password: 'Doctor@123',
    fullName: 'BS. Nguyễn Văn C',
    rawRole: 'BAC_SI',
  },
];

let mockAccounts: MockAccount[] = INITIAL_MOCK_ACCOUNTS.map(account => ({
  ...account,
}));
let mockRefreshTokens = new Map<string, string>();
let mockTokenCounter = 0;

export function resetAuthMockState(): void {
  mockAccounts = INITIAL_MOCK_ACCOUNTS.map(account => ({ ...account }));
  mockRefreshTokens.clear();
  mockTokenCounter = 0;
}

function issueMockSession(
  account: MockAccount,
  code: number,
): AuthSessionPayload {
  mockTokenCounter += 1;
  const stamp = `${Date.now()}-${mockTokenCounter}`;
  const refreshToken = `mock-refresh-${account.id}-${stamp}`;
  mockRefreshTokens.set(refreshToken, account.id);

  return mapAuthResponseToSession({
    code,
    data: {
      token: `mock-jwt-${account.id}-${stamp}`,
      refresh_token: refreshToken,
      role: account.rawRole,
      user: {
        id: account.id,
        full_name: account.fullName,
        phone: account.phone,
        email: account.email,
      },
    },
  });
}

function createMockApiError(
  code: string,
  message: string,
  httpStatus = 400,
): ApiError {
  const normalized = normalizeApiError({
    response: {
      status: httpStatus,
      data: { code, message },
    },
  });
  return new ApiError(normalized.message, {
    code: normalized.code,
    status: httpStatus,
    normalized,
  });
}

function findAccountByIdentifier(
  phone?: string,
  email?: string,
): MockAccount | undefined {
  const cleanPhone = phone?.trim();
  const cleanEmail = email?.trim().toLowerCase();

  return mockAccounts.find(account => {
    if (cleanPhone && account.phone === cleanPhone) {
      return true;
    }
    if (cleanEmail && account.email?.toLowerCase() === cleanEmail) {
      return true;
    }
    return false;
  });
}

export async function mockLogin(
  dto: LoginRequestDto,
): Promise<AuthSessionPayload> {
  const identifier = dto.login_identifier?.trim();
  const account = findAccountByIdentifier(
    dto.phone ?? identifier,
    dto.email ?? identifier,
  );
  if (!account || account.password !== dto.password) {
    throw createMockApiError(
      '1007',
      'Số điện thoại/email hoặc mật khẩu không chính xác.',
      401,
    );
  }

  return issueMockSession(account, 1000);
}

export async function mockRegister(
  dto: RegisterPatientRequest | SignupRequestDto,
): Promise<RegisterPatientResponse> {
  const cleanPhone = (
    dto.phone_number ?? ('phone' in dto ? dto.phone : '')
  ).trim();
  const cleanEmail =
    'email' in dto && typeof dto.email === 'string'
      ? dto.email.trim().toLowerCase()
      : undefined;
  const cleanUsername = dto.username?.trim() || cleanEmail || cleanPhone;

  if (!cleanPhone || !dto.password || !dto.full_name.trim()) {
    throw createMockApiError(
      '1001',
      'Vui lòng điền đầy đủ thông tin bắt buộc.',
      400,
    );
  }

  if (
    dto.confirm_password !== undefined &&
    dto.confirm_password !== dto.password
  ) {
    throw createMockApiError('1001', 'Mật khẩu xác nhận không khớp.', 400);
  }

  const duplicate = findAccountByIdentifier(cleanPhone, cleanEmail);
  if (duplicate) {
    throw createMockApiError(
      '1005',
      'Số điện thoại hoặc email đã được đăng ký.',
      409,
    );
  }

  const nextId = mockAccounts.length + 10;
  const newAccount: MockAccount = {
    id: String(nextId),
    phone: cleanPhone,
    email: cleanEmail,
    password: dto.password,
    fullName: dto.full_name.trim(),
    rawRole: 'role' in dto && dto.role === 'DOCTOR' ? 'BAC_SI' : 'BENH_NHAN',
  };

  mockAccounts.push(newAccount);

  return {
    user_id: nextId,
    person_id: nextId,
    username: cleanUsername,
    full_name: newAccount.fullName,
    phone_number: cleanPhone,
    role_name: newAccount.rawRole,
    is_active: true,
    created_at: new Date().toISOString(),
  };
}

export async function mockSignup(
  dto: SignupRequestDto,
): Promise<AuthSessionPayload> {
  const cleanPhone = (dto.phone_number ?? dto.phone).trim();
  const cleanEmail = dto.email?.trim().toLowerCase();

  if (!cleanPhone || !dto.password || !dto.full_name.trim()) {
    throw createMockApiError(
      '1001',
      'Vui lòng điền đầy đủ thông tin bắt buộc.',
      400,
    );
  }

  if (
    dto.confirm_password !== undefined &&
    dto.confirm_password !== dto.password
  ) {
    throw createMockApiError('1001', 'Mật khẩu xác nhận không khớp.', 400);
  }

  const duplicate = findAccountByIdentifier(cleanPhone, cleanEmail);
  if (duplicate) {
    throw createMockApiError(
      '1005',
      'Số điện thoại hoặc email đã được đăng ký.',
      409,
    );
  }

  const newAccount: MockAccount = {
    id: String(mockAccounts.length + 10),
    phone: cleanPhone,
    email: cleanEmail,
    password: dto.password,
    fullName: dto.full_name.trim(),
    rawRole: dto.role === 'DOCTOR' ? 'BAC_SI' : 'BENH_NHAN',
  };

  mockAccounts.push(newAccount);

  return issueMockSession(newAccount, 1000);
}

export async function mockRefreshSession(
  refreshToken?: string | null,
): Promise<AuthSessionPayload> {
  const trimmed = refreshToken?.trim();
  const accountId = trimmed ? mockRefreshTokens.get(trimmed) : undefined;
  const account = accountId
    ? mockAccounts.find(item => item.id === accountId)
    : undefined;

  if (!trimmed || !account) {
    throw createMockApiError(
      '1008',
      'Refresh token không hợp lệ hoặc đã hết hạn.',
      401,
    );
  }

  mockRefreshTokens.delete(trimmed);
  return issueMockSession(account, 1000);
}

export async function mockLogout(refreshToken?: string | null): Promise<void> {
  const trimmed = refreshToken?.trim();
  if (trimmed) {
    mockRefreshTokens.delete(trimmed);
  }
  return undefined;
}

export async function mockForgotPassword(
  dto: ForgotPasswordRequestDto,
): Promise<{ message: string }> {
  const account = findAccountByIdentifier(dto.phone, dto.email);
  if (!account) {
    throw createMockApiError(
      '1004',
      'Không tìm thấy tài khoản tương ứng.',
      404,
    );
  }

  return {
    message: 'Đã gửi mã OTP khôi phục mật khẩu.',
  };
}

export async function mockResetPassword(
  dto: ResetPasswordRequestDto,
): Promise<{ message: string }> {
  const account = findAccountByIdentifier(dto.phone, dto.email);
  if (!account) {
    throw createMockApiError(
      '1004',
      'Không tìm thấy tài khoản tương ứng.',
      404,
    );
  }

  if (dto.otp.trim() !== MOCK_OTP_CODE) {
    throw createMockApiError(
      '1001',
      'Mã OTP không hợp lệ hoặc đã hết hạn.',
      400,
    );
  }

  if (
    dto.confirm_password !== undefined &&
    dto.confirm_password !== dto.new_password
  ) {
    throw createMockApiError('1001', 'Mật khẩu xác nhận không khớp.', 400);
  }

  account.password = dto.new_password;

  return {
    message: 'Đặt lại mật khẩu thành công.',
  };
}

export async function mockChangePassword(
  dto: ChangePasswordRequestDto,
  currentUserPhone?: string,
): Promise<{ message: string }> {
  const payload = mapChangePasswordToBackendPayload(dto);

  if (!payload.current_password || !payload.new_password) {
    throw createMockApiError('1001', 'Vui lòng nhập đầy đủ mật khẩu.', 400);
  }

  if (payload.new_password !== payload.confirm_password) {
    throw createMockApiError('1001', 'Mật khẩu xác nhận không khớp.', 400);
  }

  if (currentUserPhone) {
    const account = findAccountByIdentifier(currentUserPhone);
    if (account) {
      if (account.password !== payload.current_password) {
        throw createMockApiError(
          '1007',
          'Mật khẩu hiện tại không chính xác.',
          401,
        );
      }
      account.password = payload.new_password;
    }
  }

  return {
    message: 'Đổi mật khẩu thành công.',
  };
}
