import { isApiSuccessCode } from '../../../src/contracts/api.contract';
import {
  isAuthExpiredError,
  mapBackendErrorCode,
  normalizeApiError,
} from '../../../src/core/api/errorCodes';

describe('errorCodes', () => {
  describe('isApiSuccessCode', () => {
    it.each([1000, 1001, '1000', '1001'])('treats %p as success code', code => {
      expect(isApiSuccessCode(code)).toBe(true);
    });

    it.each([1002, '1002', 9998, '9998', 2001, null, undefined, ''])(
      'treats %p as non-success code',
      code => {
        expect(isApiSuccessCode(code)).toBe(false);
      },
    );
  });

  describe('mapBackendErrorCode', () => {
    it.each([
      ['1002', '1002'],
      [1002, '1002'],
      ['1003', '1003'],
      ['1004', '1004'],
      ['1006', '1006'],
      ['1008', '1008'],
      ['1009', '1009'],
      ['1010', '1010'],
      ['9992', '9992'],
      ['9994', '9994'],
      ['9995', '9995'],
      ['9996', '9996'],
      ['9998', '9998'],
      [9998, '9998'],
    ])('preserves standard Slide API code %p -> %p', (raw, expected) => {
      expect(mapBackendErrorCode(raw)).toBe(expected);
    });

    it.each([
      [2001, '1002'],
      ['2001', '1002'],
      [2002, '1002'],
      [2003, '1003'],
      [2004, '1004'],
      [2005, '1002'],
      [2006, '9994'],
      [3001, '9998'],
      [3002, '9998'],
      [3003, '9998'],
      ['3003', '9998'],
      [3006, '1010'],
      [3007, '9994'],
      [3008, '1004'],
      [3009, '9994'],
      [3010, '9994'],
      [3014, '9994'],
      [3021, '1004'],
      [3022, '9995'],
      [3102, '1009'],
      [3103, '1009'],
      [3106, '1009'],
      [4001, '9994'],
      [4006, '1010'],
      [5002, '1010'],
      [6001, '1002'],
      [6003, '1006'],
      [6005, '9994'],
      [6007, '1010'],
      [7001, '9994'],
      [8001, '1002'],
      [8003, '9994'],
    ])('maps DrMayDayBackend code %p -> %p', (raw, expected) => {
      expect(mapBackendErrorCode(raw)).toBe(expected);
    });

    it('returns UNKNOWN for unmapped codes', () => {
      expect(mapBackendErrorCode(4242)).toBe('UNKNOWN');
      expect(mapBackendErrorCode(undefined)).toBe('UNKNOWN');
    });
  });

  describe('normalizeApiError', () => {
    it('normalizes Slide API business error preserving server message', () => {
      const normalized = normalizeApiError({
        response: {
          status: 409,
          data: {
            code: 1010,
            message: 'Đã chấm điểm UAS7 hôm nay',
          },
        },
      });

      expect(normalized).toMatchObject({
        code: '1010',
        rawCode: 1010,
        httpStatus: 409,
        message: 'Đã chấm điểm UAS7 hôm nay',
        isAuthExpired: false,
        retryable: false,
      });
    });

    it('normalizes backend 3003 as 9998 with isAuthExpired=true', () => {
      const normalized = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: 3003,
            message: 'token_blacklist',
          },
        },
      });

      expect(normalized).toMatchObject({
        code: '9998',
        rawCode: 3003,
        httpStatus: 401,
        isAuthExpired: true,
        retryable: false,
      });
    });

    it('falls back to HTTP 401 when response body has no code', () => {
      const normalized = normalizeApiError({
        response: {
          status: 401,
          data: {},
        },
      });

      expect(normalized.code).toBe('9998');
      expect(normalized.isAuthExpired).toBe(true);
      expect(normalized.httpStatus).toBe(401);
    });

    it('keeps isAuthExpired=false for HTTP 401 with non-session raw codes 3008 and 3021', () => {
      const wrongPassword = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: '3008',
            message: 'Mật khẩu hiện tại không đúng',
          },
        },
      });

      expect(wrongPassword).toMatchObject({
        code: '1004',
        rawCode: '3008',
        httpStatus: 401,
        isAuthExpired: false,
      });

      const invalidOtp = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: 3021,
            message: 'OTP không hợp lệ',
          },
        },
      });

      expect(invalidOtp).toMatchObject({
        code: '1004',
        rawCode: 3021,
        httpStatus: 401,
        isAuthExpired: false,
      });
    });

    it('marks timeout errors as retryable TIMEOUT', () => {
      const normalized = normalizeApiError({
        isAxiosError: true,
        code: 'ECONNABORTED',
        message: 'timeout of 15000ms exceeded',
      });

      expect(normalized.code).toBe('TIMEOUT');
      expect(normalized.retryable).toBe(true);
      expect(normalized.isAuthExpired).toBe(false);
    });

    it('marks network errors without response as retryable NETWORK_ERROR', () => {
      const normalized = normalizeApiError({
        isAxiosError: true,
        message: 'Network Error',
      });

      expect(normalized.code).toBe('NETWORK_ERROR');
      expect(normalized.retryable).toBe(true);
      expect(normalized.isAuthExpired).toBe(false);
    });
  });

  describe('isAuthExpiredError', () => {
    it('detects 401, 9998, 3001, 3002, and 3003 as auth expired while excluding 3008/3021', () => {
      expect(isAuthExpiredError({ status: 401 })).toBe(true);
      expect(isAuthExpiredError({ code: 9998 })).toBe(true);
      expect(isAuthExpiredError({ code: '9998' })).toBe(true);
      expect(isAuthExpiredError({ code: 3001 })).toBe(true);
      expect(isAuthExpiredError({ code: '3002' })).toBe(true);
      expect(isAuthExpiredError({ code: 3003 })).toBe(true);
      expect(isAuthExpiredError({ code: '3003' })).toBe(true);
      expect(isAuthExpiredError({ status: 401, code: 3008 })).toBe(false);
      expect(isAuthExpiredError({ status: 401, code: '3008' })).toBe(false);
      expect(isAuthExpiredError({ status: 401, code: ' 3021 ' })).toBe(false);
      expect(isAuthExpiredError({ status: 400, code: 1004 })).toBe(false);
    });
  });
});
