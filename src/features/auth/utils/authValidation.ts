import { z } from 'zod';

export const VN_PHONE_REGEX = /^(0|\+84)[0-9]{9}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isPhoneIdentifier(value: string): boolean {
  return VN_PHONE_REGEX.test(value.trim());
}

export function isEmailIdentifier(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function parseAuthIdentifier(rawIdentifier: string): {
  phone?: string;
  email?: string;
} {
  const trimmed = rawIdentifier.trim();
  if (isPhoneIdentifier(trimmed)) {
    return { phone: trimmed };
  }
  if (isEmailIdentifier(trimmed)) {
    return { email: trimmed };
  }
  return { phone: trimmed };
}

export const loginFormSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập số điện thoại hoặc email.')
    .refine(
      val => isPhoneIdentifier(val) || isEmailIdentifier(val),
      'Số điện thoại (10 số, bắt đầu bằng 0 hoặc +84) hoặc email không hợp lệ.',
    ),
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
    email: z
      .string()
      .trim()
      .optional()
      .refine(
        val => !val || isEmailIdentifier(val),
        'Địa chỉ email không hợp lệ.',
      ),
    password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự.'),
    confirm_password: z.string().min(1, 'Vui lòng nhập lại mật khẩu xác nhận.'),
    role: z.enum(['PATIENT', 'DOCTOR']),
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
    .min(1, 'Vui lòng nhập số điện thoại hoặc email.')
    .refine(
      val => isPhoneIdentifier(val) || isEmailIdentifier(val),
      'Số điện thoại hoặc email không hợp lệ.',
    ),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export const otpResetPasswordFormSchema = z
  .object({
    identifier: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập số điện thoại hoặc email.')
      .refine(
        val => isPhoneIdentifier(val) || isEmailIdentifier(val),
        'Số điện thoại hoặc email không hợp lệ.',
      ),
    otp: z.string().trim().min(4, 'Vui lòng nhập mã OTP hợp lệ.'),
    new_password: z.string().min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự.'),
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
    new_password: z.string().min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự.'),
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
