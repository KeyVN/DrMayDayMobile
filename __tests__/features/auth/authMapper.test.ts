import {
  mapAuthResponseToSession,
  mapBackendChangePasswordToSlideDto,
  mapChangePasswordToBackendPayload,
  mapForgotPasswordToBackendPayload,
  mapLoginRequestToBackendPayload,
  mapLogoutToBackendPayload,
  mapRefreshTokenToBackendPayload,
  mapResetPasswordToBackendPayload,
  mapSignupRequestToBackendPayload,
  normalizeAuthRole,
} from '../../../src/features/auth/api/authMapper';

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBase64Url(input: string): string {
  let output = '';
  for (let i = 0; i < input.length; i += 3) {
    const b1 = input.charCodeAt(i);
    const hasB2 = i + 1 < input.length;
    const hasB3 = i + 2 < input.length;
    const b2 = hasB2 ? input.charCodeAt(i + 1) : 0;
    const b3 = hasB3 ? input.charCodeAt(i + 2) : 0;

    const triplet = b1 * 65536 + b2 * 256 + b3;
    output += BASE64_ALPHABET[Math.floor(triplet / 262144) % 64];
    output += BASE64_ALPHABET[Math.floor(triplet / 4096) % 64];
    output += hasB2 ? BASE64_ALPHABET[Math.floor(triplet / 64) % 64] : '';
    output += hasB3 ? BASE64_ALPHABET[triplet % 64] : '';
  }
  return output.replace(/\+/g, '-').replace(/\//g, '_');
}

function createUnsignedJwt(payload: Record<string, unknown>): string {
  return `${encodeBase64Url(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
  )}.${encodeBase64Url(JSON.stringify(payload))}.mock-signature`;
}

describe('authMapper', () => {
  describe('change-password bidirectional mapping (old_password <-> current_password)', () => {
    it('maps Slide API old_password to DrMayDayBackend current_password', () => {
      const payload = mapChangePasswordToBackendPayload({
        old_password: 'OldPassword@123',
        new_password: 'NewPassword@456',
      });

      expect(payload).toEqual({
        current_password: 'OldPassword@123',
        new_password: 'NewPassword@456',
        confirm_password: 'NewPassword@456',
      });
    });

    it('preserves current_password and explicit confirm_password when provided', () => {
      const payload = mapChangePasswordToBackendPayload({
        current_password: 'Admin@123',
        new_password: 'Admin@456',
        confirm_password: 'Admin@456',
      });

      expect(payload).toEqual({
        current_password: 'Admin@123',
        new_password: 'Admin@456',
        confirm_password: 'Admin@456',
      });
    });

    it('maps DrMayDayBackend current_password back to Slide API old_password', () => {
      const slideDto = mapBackendChangePasswordToSlideDto({
        current_password: 'Admin@123',
        new_password: 'Admin@456',
        confirm_password: 'Admin@456',
      });

      expect(slideDto).toEqual({
        old_password: 'Admin@123',
        current_password: 'Admin@123',
        new_password: 'Admin@456',
        confirm_password: 'Admin@456',
      });
    });
  });

  describe('role normalization', () => {
    it.each([
      ['BAC_SI', 'DOCTOR'],
      ['bac_si', 'DOCTOR'],
      ['DOCTOR', 'DOCTOR'],
      ['doctor', 'DOCTOR'],
      ['BENH_NHAN', 'PATIENT'],
      ['benh_nhan', 'PATIENT'],
      ['PATIENT', 'PATIENT'],
      ['patient', 'PATIENT'],
    ] as const)('normalizes raw role %s to %s', (rawRole, expected) => {
      expect(normalizeAuthRole(rawRole)).toBe(expected);
    });

    it('falls back to DrMayDayBackend role_id when role string is absent', () => {
      expect(normalizeAuthRole(undefined, 2)).toBe('DOCTOR');
      expect(normalizeAuthRole(undefined, '2')).toBe('DOCTOR');
      expect(normalizeAuthRole(undefined, 4)).toBe('PATIENT');
      expect(normalizeAuthRole(undefined, '4')).toBe('PATIENT');
    });

    it('extracts and normalizes role claim from JWT when role string and role_id are absent', () => {
      const doctorJwt = createUnsignedJwt({ sub: '2', role: 'bac_si' });
      const patientJwt = createUnsignedJwt({ sub: '4', role: 'benh_nhan' });

      expect(normalizeAuthRole(undefined, undefined, doctorJwt)).toBe('DOCTOR');
      expect(normalizeAuthRole(undefined, undefined, patientJwt)).toBe(
        'PATIENT',
      );
    });

    it('throws on unsupported roles like admin to prevent silent misrouting', () => {
      expect(() => normalizeAuthRole('admin')).toThrow();
      expect(() => normalizeAuthRole(undefined, 1)).toThrow();
    });
  });

  describe('login & reset-password request mapping', () => {
    it('trims phone/email/login_identifier in login payload', () => {
      expect(
        mapLoginRequestToBackendPayload({
          phone: ' 0912345678 ',
          password: 'Patient@123',
        }),
      ).toEqual({
        login_identifier: '0912345678',
        password: 'Patient@123',
      });

      expect(
        mapLoginRequestToBackendPayload({
          email: ' patient@drmayday.vn ',
          password: 'Patient@123',
        }),
      ).toEqual({
        login_identifier: 'patient@drmayday.vn',
        password: 'Patient@123',
      });

      expect(
        mapLoginRequestToBackendPayload({
          login_identifier: ' user01 ',
          password: 'Patient@123',
        }),
      ).toEqual({
        login_identifier: 'user01',
        password: 'Patient@123',
      });
    });

    it('maps ForgotPasswordRequestDto phone to phone_number without legacy phone key', () => {
      const phonePayload = mapForgotPasswordToBackendPayload({
        phone: ' 0912345678 ',
      });
      expect(phonePayload).toEqual({
        phone_number: '0912345678',
      });
      expect('phone' in phonePayload).toBe(false);

      expect(
        mapForgotPasswordToBackendPayload({
          email: ' patient@drmayday.vn ',
        }),
      ).toEqual({
        email: 'patient@drmayday.vn',
      });
    });

    it('maps ResetPasswordRequestDto phone to phone_number and otp to reset_token', () => {
      const phonePayload = mapResetPasswordToBackendPayload({
        phone: ' 0912345678 ',
        otp: ' 123456 ',
        new_password: 'NewPassword@123',
      });
      expect(phonePayload).toEqual({
        phone_number: '0912345678',
        reset_token: '123456',
        new_password: 'NewPassword@123',
        confirm_password: 'NewPassword@123',
      });
      expect('phone' in phonePayload).toBe(false);

      expect(
        mapResetPasswordToBackendPayload({
          email: ' patient@drmayday.vn ',
          otp: ' 654321 ',
          new_password: 'NewPassword@123',
          confirm_password: 'NewPassword@123',
        }),
      ).toEqual({
        email: 'patient@drmayday.vn',
        reset_token: '654321',
        new_password: 'NewPassword@123',
        confirm_password: 'NewPassword@123',
      });
    });
  });

  describe('auth response mapping', () => {
    it('maps DrMayDayBackend LoginResponse envelope with user_info and role_id', () => {
      const token = createUnsignedJwt({ sub: '2', role: 'benh_nhan' });
      const session = mapAuthResponseToSession({
        code: 1000,
        message: 'Success',
        data: {
          token,
          user_info: {
            user_id: 2,
            full_name: 'Nguyễn Văn A',
            phone: '0912345678',
            role_id: 4,
          },
        },
      });

      expect(session).toEqual({
        token,
        role: 'PATIENT',
        user: {
          id: '2',
          role: 'PATIENT',
          fullName: 'Nguyễn Văn A',
          phone: '0912345678',
          email: undefined,
        },
      });
    });

    it('maps Slide API login response with explicit role and user object', () => {
      const session = mapAuthResponseToSession({
        code: '1001',
        data: {
          token: 'slide-jwt-token',
          refresh_token: 'slide-refresh-token',
          role: 'BAC_SI',
          user: {
            id: 'doc-99',
            full_name: 'BS. Trần Thị B',
            phone: '0988776656',
            email: 'doctor@drmayday.vn',
          },
        },
      });

      expect(session).toEqual({
        token: 'slide-jwt-token',
        refresh_token: 'slide-refresh-token',
        role: 'DOCTOR',
        user: {
          id: 'doc-99',
          role: 'DOCTOR',
          fullName: 'BS. Trần Thị B',
          phone: '0988776656',
          email: 'doctor@drmayday.vn',
        },
      });
    });

    it('maps real backend payload with access_token and user.phone_number', () => {
      const accessToken = createUnsignedJwt({ sub: '15', role: 'BENH_NHAN' });
      const session = mapAuthResponseToSession({
        code: 1000,
        data: {
          access_token: accessToken,
          user: {
            user_id: 15,
            full_name: 'Lê Thị C',
            phone_number: '0901122334',
            role_id: 4,
          },
        },
      });

      expect(session).toEqual({
        token: accessToken,
        role: 'PATIENT',
        user: {
          id: '15',
          role: 'PATIENT',
          fullName: 'Lê Thị C',
          phone: '0901122334',
          email: undefined,
        },
      });
    });

    it('maps refresh_token and trimmed user.email from backend LoginResponse', () => {
      const session = mapAuthResponseToSession({
        code: 1000,
        data: {
          access_token: 'backend-access-jwt',
          refresh_token: 'backend-refresh-jwt',
          user: {
            user_id: 21,
            full_name: 'Phạm Minh D',
            phone_number: '0909888777',
            email: '  minhd@drmayday.vn  ',
            role_id: 4,
            role_name: 'BENH_NHAN',
          },
        },
      });

      expect(session).toEqual({
        token: 'backend-access-jwt',
        refresh_token: 'backend-refresh-jwt',
        role: 'PATIENT',
        user: {
          id: '21',
          role: 'PATIENT',
          fullName: 'Phạm Minh D',
          phone: '0909888777',
          email: 'minhd@drmayday.vn',
        },
      });
    });

    it('maps refresh, logout, and signup email payloads cleanly', () => {
      expect(mapRefreshTokenToBackendPayload('  ref-123  ')).toEqual({
        refresh_token: 'ref-123',
      });
      expect(
        mapRefreshTokenToBackendPayload({ refresh_token: 'ref-456' }),
      ).toEqual({
        refresh_token: 'ref-456',
      });
      expect(mapLogoutToBackendPayload('  ref-789  ')).toEqual({
        refresh_token: 'ref-789',
      });
      expect(mapLogoutToBackendPayload('   ')).toEqual({});
      expect(mapLogoutToBackendPayload(null)).toEqual({});

      expect(
        mapSignupRequestToBackendPayload({
          full_name: '  Nguyễn Thị E  ',
          phone: ' 0912345678 ',
          email: '   ',
          password: 'Password@123',
          confirm_password: 'Password@123',
          role: 'PATIENT',
        }),
      ).toEqual({
        full_name: 'Nguyễn Thị E',
        phone_number: '0912345678',
        username: '0912345678',
        password: 'Password@123',
        confirm_password: 'Password@123',
      });

      expect(
        mapSignupRequestToBackendPayload({
          full_name: 'Nguyễn Thị E',
          phone: '0912345678',
          email: '  e@drmayday.vn  ',
          password: 'Password@123',
          confirm_password: 'Password@123',
          gender: 'Nữ',
          role: 'PATIENT',
        }),
      ).toEqual({
        full_name: 'Nguyễn Thị E',
        phone_number: '0912345678',
        username: 'e@drmayday.vn',
        password: 'Password@123',
        confirm_password: 'Password@123',
        gender: 'Nu',
      });
    });

    it('P1-1: preserves personId from backend login response user.person_id', () => {
      const session = mapAuthResponseToSession({
        code: '1000',
        data: {
          access_token: 'jwt-patient-94',
          user: {
            user_id: 94,
            person_id: 113,
            full_name: 'Tran Thi Angio',
            phone_number: '0987290128',
            role_name: 'benh_nhan',
          },
        },
      });
      expect(session.user.id).toBe('94');
      expect(session.user.personId).toBe('113');
    });

    it('normalizes +84 Vietnam phone numbers to 0xxxxxxxxx for live OpenAPI endpoints', () => {
      expect(
        mapLoginRequestToBackendPayload({
          phone: '+84912345678',
          password: 'Password@123',
        }),
      ).toEqual({
        login_identifier: '0912345678',
        password: 'Password@123',
      });

      expect(
        mapSignupRequestToBackendPayload({
          full_name: 'Nguyễn Văn F',
          phone: '+84912345678',
          password: 'Password@123',
          confirm_password: 'Password@123',
          gender: 'Nam',
          role: 'PATIENT',
        }),
      ).toEqual({
        full_name: 'Nguyễn Văn F',
        phone_number: '0912345678',
        username: '0912345678',
        password: 'Password@123',
        confirm_password: 'Password@123',
        gender: 'Nam',
      });

      expect(
        mapForgotPasswordToBackendPayload({ phone: '+84912345678' }),
      ).toEqual({ phone_number: '0912345678' });

      expect(
        mapResetPasswordToBackendPayload({
          phone: '+84912345678',
          otp: '123456',
          new_password: 'NewPassword@123',
          confirm_password: 'NewPassword@123',
        }),
      ).toEqual({
        phone_number: '0912345678',
        reset_token: '123456',
        new_password: 'NewPassword@123',
        confirm_password: 'NewPassword@123',
      });
    });
  });
});
