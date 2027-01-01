import { z } from 'zod';
import { ApiError } from '../../../core/api/apiClient';
import { normalizeApiError } from '../../../core/api/errorCodes';

export const VN_PHONE_REGEX = /^(0|\+84)[0-9]{9}$/;
export const DATE_YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const DOB_INVALID_ERROR =
  'Vui lòng nhập đầy đủ ngày/tháng/năm sinh hợp lệ (DD/MM/YYYY).';
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const PASSWORD_LENGTH_ERROR = 'Mật khẩu phải có từ 8 đến 72 ký tự.';
export const PASSWORD_RULE_HINT = 'Yêu cầu mật khẩu: từ 8 đến 72 ký tự.';
export const PHONE_REQUIRED_ERROR = 'Vui lòng nhập số điện thoại.';
export const PHONE_INVALID_ERROR =
  'Số điện thoại không hợp lệ (10 chữ số, bắt đầu bằng 0 hoặc +84).';

export function formatBirthDateInput(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-');
    return `${d}/${m}/${y}`;
  }
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function formatYmdToDisplayDob(ymd?: string | null): string {
  const trimmed = ymd?.trim() ?? '';
  if (!DATE_YMD_REGEX.test(trimmed)) {
    return '';
  }
  const [y, m, d] = trimmed.split('-');
  return `${d}/${m}/${y}`;
}

export function isValidCalendarYmd(
  ymd: string,
  currentDate: Date = new Date(),
): boolean {
  if (!DATE_YMD_REGEX.test(ymd)) {
    return false;
  }
  const [yStr, mStr, dStr] = ymd.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const currentYear = currentDate.getFullYear();
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1900 ||
    year > currentYear ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return false;
  }
  const todayUtc = Date.UTC(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate(),
  );
  return candidate.getTime() <= todayUtc;
}

export function parseBirthDateInputToYmd(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  if (DATE_YMD_REGEX.test(trimmed)) {
    return trimmed;
  }
  const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${year}-${month}-${day}`;
  }
  return trimmed;
}

const FRIENDLY_SERVER_500_MESSAGE =
  'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.';

export function getAuthRecoveryErrorMessage(error: unknown): string {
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
    return FRIENDLY_SERVER_500_MESSAGE;
  }

  return error instanceof ApiError
    ? error.normalized?.message ?? error.message
    : normalized.message;
}

export function isPhoneIdentifier(value: string): boolean {
  return VN_PHONE_REGEX.test(value.trim());
}

export function parseAuthIdentifier(rawIdentifier: string): {
  phone: string;
} {
  return { phone: rawIdentifier.trim() };
}

export const loginFormSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, PHONE_REQUIRED_ERROR)
    .refine(val => isPhoneIdentifier(val), PHONE_INVALID_ERROR),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const signupFormSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Vui lòng nhập họ và tên đầy đủ.'),
    phone: z
      .string()
      .trim()
      .regex(
        VN_PHONE_REGEX,
        'Số điện thoại không hợp lệ (bắt đầu bằng 0 hoặc +84 và gồm 10 chữ số).',
      ),
    date_of_birth: z
      .string()
      .trim()
      .optional()
      .refine(val => !val || isValidCalendarYmd(val), DOB_INVALID_ERROR),
    gender: z.enum(['Nam', 'Nữ']).optional(),
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, PASSWORD_LENGTH_ERROR)
      .max(PASSWORD_MAX_LENGTH, PASSWORD_LENGTH_ERROR),
    confirm_password: z.string().min(1, 'Vui lòng nhập lại mật khẩu xác nhận.'),
    role: z.literal('PATIENT'),
  })
  .refine(data => data.password === data.confirm_password, {
    path: ['confirm_password'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export type SignupFormValues = z.infer<typeof signupFormSchema>;

export const forgotPasswordFormSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, PHONE_REQUIRED_ERROR)
    .refine(val => isPhoneIdentifier(val), PHONE_INVALID_ERROR),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export const otpResetPasswordFormSchema = z
  .object({
    identifier: z
      .string()
      .trim()
      .min(1, PHONE_REQUIRED_ERROR)
      .refine(val => isPhoneIdentifier(val), PHONE_INVALID_ERROR),
    otp: z.string().trim().min(4, 'Vui lòng nhập mã OTP hợp lệ.'),
    new_password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, PASSWORD_LENGTH_ERROR)
      .max(PASSWORD_MAX_LENGTH, PASSWORD_LENGTH_ERROR),
    confirm_password: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới.'),
  })
  .refine(data => data.new_password === data.confirm_password, {
    path: ['confirm_password'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export type OtpResetPasswordFormValues = z.infer<
  typeof otpResetPasswordFormSchema
>;

export const changePasswordFormSchema = z
  .object({
    old_password: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    new_password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, PASSWORD_LENGTH_ERROR)
      .max(PASSWORD_MAX_LENGTH, PASSWORD_LENGTH_ERROR),
    confirm_password: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới.'),
  })
  .refine(data => data.new_password === data.confirm_password, {
    path: ['confirm_password'],
    message: 'Mật khẩu xác nhận không khớp.',
  })
  .refine(data => data.new_password !== data.old_password, {
    path: ['new_password'],
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;
