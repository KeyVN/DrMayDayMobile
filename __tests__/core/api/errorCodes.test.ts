import {
  API_SUCCESS_CODES,
  SLIDE_ERROR_CODES,
  STANDARD_ERROR_CODES,
  isApiSuccessCode,
} from '../../../src/contracts/api.contract';
import {
  isAuthExpiredError,
  isNotFoundApiError,
  mapBackendErrorCode,
  normalizeApiError,
} from '../../../src/core/api/errorCodes';

describe('errorCodes', () => {
  describe('contracts', () => {
    it('exports only 1000 as API_SUCCESS_CODES and 1001..1012 as error codes', () => {
      expect(API_SUCCESS_CODES).toEqual(['1000']);
      expect(SLIDE_ERROR_CODES).toEqual([
        '1001',
        '1002',
        '1003',
        '1004',
        '1005',
        '1006',
        '1007',
        '1008',
        '1009',
        '1010',
        '1011',
        '1012',
      ]);
      expect(STANDARD_ERROR_CODES).toBe(SLIDE_ERROR_CODES);
    });
  });

  describe('isApiSuccessCode', () => {
    it.each([1000, '1000'])('treats %p as success code', code => {
      expect(isApiSuccessCode(code)).toBe(true);
    });

    it.each([
      1001,
      '1001',
      1002,
      '1002',
      1007,
      '1007',
      1008,
      '1008',
      1012,
      '1012',
      9998,
      '9998',
      2001,
      null,
      undefined,
      '',
    ])('treats %p as non-success code', code => {
      expect(isApiSuccessCode(code)).toBe(false);
    });
  });

  describe('mapBackendErrorCode', () => {
    it.each([
      ['1001', '1001'],
      [1001, '1001'],
      ['1002', '1002'],
      [1002, '1002'],
      ['1003', '1003'],
      ['1004', '1004'],
      ['1005', '1005'],
      ['1006', '1006'],
      ['1007', '1007'],
      [1007, '1007'],
      ['1008', '1008'],
      [1008, '1008'],
      ['1009', '1009'],
      ['1010', '1010'],
      ['1011', '1011'],
      ['1012', '1012'],
    ])('preserves standard team API code %p -> %p', (raw, expected) => {
      expect(mapBackendErrorCode(raw)).toBe(expected);
    });

    it.each([
      [2001, '1001'],
      ['2001', '1001'],
      [2002, '1001'],
      [2003, '1010'],
      [2004, '1001'],
      [2005, '1001'],
      [2006, '1004'],
      [3001, '1002'],
      [3002, '1002'],
      [3003, '1002'],
      ['3003', '1002'],
      [3006, '1005'],
      [3007, '1004'],
      [3008, '1007'],
      [3009, '1004'],
      [3010, '1004'],
      [3014, '1004'],
      [3021, '1008'],
      [3022, '1006'],
      [3102, '1003'],
      [3103, '1003'],
      [3106, '1003'],
      [4001, '1004'],
      [4006, '1005'],
      [5002, '1005'],
      [6001, '1001'],
      [6003, '1009'],
      [6005, '1004'],
      [6007, '1005'],
      [7001, '1004'],
      [8001, '1001'],
      [8003, '1004'],
    ])('maps legacy DrMayDayBackend code %p -> %p', (raw, expected) => {
      expect(mapBackendErrorCode(raw)).toBe(expected);
    });

    it('returns UNKNOWN for unmapped codes', () => {
      expect(mapBackendErrorCode(4242)).toBe('UNKNOWN');
      expect(mapBackendErrorCode(9998)).toBe('UNKNOWN');
      expect(mapBackendErrorCode(undefined)).toBe('UNKNOWN');
    });
  });

  describe('normalizeApiError', () => {
    it.each([
      [400, '1001', false, false],
      [401, '1002', true, false],
      [403, '1003', false, false],
      [404, '1004', false, false],
      [409, '1005', false, false],
      [413, '1009', false, false],
      [415, '1010', false, false],
      [429, '1006', false, true],
      [500, '1012', false, false],
      [503, '1011', false, true],
    ])(
      'falls back from HTTP %d to code %s (isAuthExpired=%s, retryable=%s)',
      (status, expectedCode, expectedAuthExpired, expectedRetryable) => {
        const normalized = normalizeApiError({
          response: {
            status,
            data: {},
          },
        });

        expect(normalized.code).toBe(expectedCode);
        expect(normalized.httpStatus).toBe(status);
        expect(normalized.isAuthExpired).toBe(expectedAuthExpired);
        expect(normalized.retryable).toBe(expectedRetryable);
      },
    );

    it('extracts validation errors from both response.data.data.errors and response.data.errors for 1001', () => {
      const nestedErrors = [{ field: 'email', reason: 'invalid format' }];
      const nestedNormalized = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Dữ liệu không hợp lệ',
            data: { errors: nestedErrors },
          },
        },
      });

      expect(nestedNormalized).toMatchObject({
        code: '1001',
        rawCode: '1001',
        httpStatus: 400,
        message: 'Dữ liệu không hợp lệ',
        isAuthExpired: false,
        retryable: false,
        details: nestedErrors,
      });

      const topLevelErrors = [{ field: 'phone', reason: 'required' }];
      const topLevelNormalized = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: 1001,
            message: 'Thiếu trường bắt buộc',
            errors: topLevelErrors,
          },
        },
      });

      expect(topLevelNormalized.details).toEqual(topLevelErrors);
    });

    it('normalizes 1002 and legacy 3003 with isAuthExpired=true', () => {
      const code1002 = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: '1002',
            message: 'TOKEN_EXPIRED',
          },
        },
      });

      expect(code1002).toMatchObject({
        code: '1002',
        rawCode: '1002',
        httpStatus: 401,
        isAuthExpired: true,
        retryable: false,
      });

      const legacy3003 = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: 3003,
            message: 'token_blacklist',
          },
        },
      });

      expect(legacy3003).toMatchObject({
        code: '1002',
        rawCode: 3003,
        httpStatus: 401,
        isAuthExpired: true,
        retryable: false,
      });
    });

    it('normalizes 1005 conflict preserving server message', () => {
      const normalized = normalizeApiError({
        response: {
          status: 409,
          data: {
            code: 1005,
            message: 'Đã chấm điểm UAS7 hôm nay',
          },
        },
      });

      expect(normalized).toMatchObject({
        code: '1005',
        rawCode: 1005,
        httpStatus: 409,
        message: 'Đã chấm điểm UAS7 hôm nay',
        isAuthExpired: false,
        retryable: false,
      });
    });

    it('keeps isAuthExpired=false for 1007, 1008, 3008, and 3021', () => {
      const wrongPassword = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: '1007',
            message: 'Mật khẩu hiện tại không đúng',
          },
        },
      });

      expect(wrongPassword).toMatchObject({
        code: '1007',
        rawCode: '1007',
        httpStatus: 401,
        isAuthExpired: false,
      });

      const verificationFailed = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: 1008,
            message: 'CODE_VERIFY_INCORRECT',
          },
        },
      });

      expect(verificationFailed).toMatchObject({
        code: '1008',
        rawCode: 1008,
        httpStatus: 401,
        isAuthExpired: false,
      });

      const legacyWrongPassword = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: '3008',
            message: 'Mật khẩu hiện tại không đúng',
          },
        },
      });

      expect(legacyWrongPassword).toMatchObject({
        code: '1007',
        rawCode: '3008',
        httpStatus: 401,
        isAuthExpired: false,
      });

      const legacyInvalidOtp = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: 3021,
            message: 'OTP không hợp lệ',
          },
        },
      });

      expect(legacyInvalidOtp).toMatchObject({
        code: '1008',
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

    it.each([
      [
        400,
        '1001',
        'Request contains invalid fields',
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ.',
        false,
      ],
      [
        400,
        '1001',
        '  request contains invalid fields.  ',
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ.',
        false,
      ],
      [
        409,
        '1005',
        'Request conflicts with the current resource state',
        'Thao tác bị xung đột hoặc dữ liệu đã tồn tại.',
        false,
      ],
      [
        404,
        '1004',
        'RESOURCE WAS NOT FOUND.',
        'Không tìm thấy dữ liệu hoặc hồ sơ đang hoạt động.',
        false,
      ],
      [
        401,
        '1007',
        'Verification failed or expired',
        'Thông tin đăng nhập hoặc mật khẩu không chính xác.',
        false,
      ],
      [
        401,
        '3008',
        'Verification failed or expired.',
        'Thông tin đăng nhập hoặc mật khẩu không chính xác.',
        false,
      ],
      [
        401,
        '1008',
        'verification failed or expired',
        'Mã xác thực hoặc phiên làm mới không hợp lệ.',
        false,
      ],
      [
        401,
        '1002',
        'Verification failed or expired',
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        true,
      ],
      [
        500,
        '1012',
        'An unexpected error occurred',
        'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.',
        false,
      ],
    ])(
      'localizes default English server message (status=%d, code=%s, msg=%p)',
      (
        status,
        rawCode,
        serverMessage,
        expectedMessage,
        expectedAuthExpired,
      ) => {
        const normalized = normalizeApiError({
          response: {
            status,
            data: {
              code: rawCode,
              message: serverMessage,
            },
          },
        });

        expect(normalized.message).toBe(expectedMessage);
        expect(normalized.message).not.toMatch(/Mã\s*\d+/i);
        expect(normalized.rawCode).toBe(rawCode);
        expect(normalized.httpStatus).toBe(status);
        expect(normalized.isAuthExpired).toBe(expectedAuthExpired);
      },
    );

    it('localizes known English messages on non-response errors while preserving custom messages', () => {
      const unexpected = normalizeApiError(
        new Error('  An unexpected error occurred.  '),
      );
      expect(unexpected).toMatchObject({
        code: 'UNKNOWN',
        message: 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.',
        isAuthExpired: false,
        retryable: false,
      });

      const custom = normalizeApiError(new Error('Lỗi xử lý cục bộ'));
      expect(custom.message).toBe('Lỗi xử lý cục bộ');

      const empty = normalizeApiError(null);
      expect(empty.message).toBe(
        'Đã xảy ra lỗi không xác định. Vui lòng thử lại.',
      );

      const prototypeKey = normalizeApiError({
        response: {
          status: 400,
          data: { code: '1001', message: 'toString' },
        },
      });
      expect(prototypeKey.message).toBe('toString');
    });

    it('preserves detailed Vietnamese server message verbatim for 1005/409', () => {
      const detailMessage =
        'Đợt tổn thương vẫn còn vị trí hoặc hình ảnh đính kèm';
      const normalized = normalizeApiError({
        response: {
          status: 409,
          data: {
            code: '1005',
            message: detailMessage,
          },
        },
      });

      expect(normalized).toMatchObject({
        code: '1005',
        rawCode: '1005',
        httpStatus: 409,
        message: detailMessage,
        isAuthExpired: false,
        retryable: false,
      });
    });

    it('appends readable validation details from errors/field_errors for generic 1001 errors', () => {
      const fromNestedObjects = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Request contains invalid fields',
            data: {
              errors: [
                { field: 'phone', message: 'Số điện thoại không hợp lệ' },
                { field: 'email', reason: 'invalid format' },
                { msg: 'Thiếu họ tên' },
                { field: 'ignored_fourth', message: 'should be capped' },
                { field: 'phone', message: 'Số điện thoại không hợp lệ' },
                { field: 'only_field' },
                null,
              ],
            },
          },
        },
      });
      expect(fromNestedObjects.message).toBe(
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ (phone: Số điện thoại không hợp lệ; email: invalid format; Thiếu họ tên).',
      );
      expect(fromNestedObjects.message).not.toContain('ignored_fourth');
      expect(fromNestedObjects.message).not.toMatch(/Mã\s*\d+/i);

      const fromStringArray = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Request contains invalid fields.',
            field_errors: ['Ngày sinh không hợp lệ', '   ', 'Thiếu giới tính'],
          },
        },
      });
      expect(fromStringArray.message).toBe(
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ (Ngày sinh không hợp lệ; Thiếu giới tính).',
      );

      const fromObjectMap = normalizeApiError({
        response: {
          status: 422,
          data: {
            code: '1001',
            data: {
              field_errors: {
                full_name: 'Không được để trống',
                symptoms: ['Cần chọn ít nhất 1 triệu chứng', '  '],
                empty_arr: [],
                ignored_obj: { nested: true },
              },
            },
          },
        },
      });
      expect(fromObjectMap.message).toBe(
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ (full_name: Không được để trống; symptoms: Cần chọn ít nhất 1 triệu chứng).',
      );

      const fromStringDetail = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Request contains invalid fields',
            errors: 'Thiếu ngày tái khám',
          },
        },
      });
      expect(fromStringDetail.message).toBe(
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ (Thiếu ngày tái khám).',
      );

      const fromMalformed = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Request contains invalid fields',
            errors: 12345,
          },
        },
      });
      expect(fromMalformed.message).toBe(
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ.',
      );

      const fromEmptyArray = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Request contains invalid fields',
            errors: [],
          },
        },
      });
      expect(fromEmptyArray.message).toBe(
        'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ.',
      );

      const nonGenericServerError = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Dữ liệu đầu vào chưa đúng định dạng ngày',
            errors: [{ field: 'dob', reason: 'invalid' }],
          },
        },
      });
      expect(nonGenericServerError.message).toBe(
        'Dữ liệu đầu vào chưa đúng định dạng ngày',
      );
      expect(nonGenericServerError.details).toEqual([
        { field: 'dob', reason: 'invalid' },
      ]);
    });
  });

  describe('isAuthExpiredError', () => {
    it('detects 401, 1002, 3001, 3002, and 3003 as auth expired while excluding 1007/1008/3008/3021', () => {
      expect(isAuthExpiredError({ status: 401 })).toBe(true);
      expect(isAuthExpiredError({ code: 1002 })).toBe(true);
      expect(isAuthExpiredError({ code: '1002' })).toBe(true);
      expect(isAuthExpiredError({ code: 3001 })).toBe(true);
      expect(isAuthExpiredError({ code: '3002' })).toBe(true);
      expect(isAuthExpiredError({ code: 3003 })).toBe(true);
      expect(isAuthExpiredError({ code: '3003' })).toBe(true);
      expect(isAuthExpiredError({ status: 401, code: 1007 })).toBe(false);
      expect(isAuthExpiredError({ status: 401, code: '1007' })).toBe(false);
      expect(isAuthExpiredError({ status: 401, code: 1008 })).toBe(false);
      expect(isAuthExpiredError({ status: 400, code: '1008' })).toBe(false);
      expect(isAuthExpiredError({ status: 401, code: 3008 })).toBe(false);
      expect(isAuthExpiredError({ status: 401, code: ' 3021 ' })).toBe(false);
      expect(isAuthExpiredError({ status: 400, code: 1001 })).toBe(false);
    });
  });

  describe('isNotFoundApiError', () => {
    it('detects canonical 1004 and HTTP 404 while rejecting non-404 errors', () => {
      expect(isNotFoundApiError({ code: '1004' })).toBe(true);
      expect(isNotFoundApiError({ code: 1004 })).toBe(true);
      expect(isNotFoundApiError({ status: 404 })).toBe(true);
      expect(isNotFoundApiError({ response: { status: 404 } })).toBe(true);
      expect(isNotFoundApiError({ normalized: { code: '1004' } })).toBe(true);
      expect(isNotFoundApiError({ normalized: { httpStatus: 404 } })).toBe(
        true,
      );
      expect(isNotFoundApiError({ code: '1005', status: 409 })).toBe(false);
      expect(isNotFoundApiError(null)).toBe(false);
      expect(isNotFoundApiError('not-an-object')).toBe(false);
    });
  });

  describe('P2-8 localized wrong password', () => {
    it('maps English invalid credential message to Vietnamese 1007 copy', () => {
      const normalized = normalizeApiError({
        response: {
          status: 401,
          data: {
            code: '1007',
            message: 'Invalid username/phone number or password',
          },
        },
      });
      expect(normalized.code).toBe('1007');
      expect(normalized.message).toBe(
        'Thông tin đăng nhập hoặc mật khẩu không chính xác.',
      );
      expect(normalized.isAuthExpired).toBe(false);
    });

    it('localizes "Access is denied" message to Vietnamese 1003 copy', () => {
      const normalized = normalizeApiError({
        response: {
          status: 403,
          data: {
            code: '1003',
            message: 'Access is denied',
          },
        },
      });
      expect(normalized.code).toBe('1003');
      expect(normalized.message).toBe(
        'Bạn không có quyền thực hiện thao tác này.',
      );
    });

    it('Bug 2: localizes raw password: too_long / too_short validation codes into Vietnamese', () => {
      const normalized = normalizeApiError({
        response: {
          status: 400,
          data: {
            code: '1001',
            message: 'Request contains invalid fields',
            data: {
              field_errors: [{ field: 'password', reason: 'too_long' }],
            },
          },
        },
      });
      expect(normalized.code).toBe('1001');
      expect(normalized.message).toContain(
        'Mật khẩu phải có từ 8 đến 72 ký tự',
      );
      expect(normalized.message).not.toContain('too_long');
    });
  });
});
