import {
  SLIDE_ERROR_CODES,
  type NormalizedApiError,
  type StandardErrorCode,
  type StandardSlideErrorCode,
} from '../../contracts/api.contract';

const SLIDE_CODE_SET = new Set<string>(SLIDE_ERROR_CODES);

/**
 * Maps DrMayDayBackend 2xxx/3xxx/4xxx/5xxx/6xxx/7xxx/8xxx codes to canonical Slide APIs error codes (ADR-0002).
 */
const BACKEND_TO_SLIDE_CODE_MAP: Record<string, StandardSlideErrorCode> = {
  '2001': '1001',
  '2002': '1001',
  '2003': '1010',
  '2004': '1001',
  '2005': '1001',
  '2006': '1004',
  '3001': '1002',
  '3002': '1002',
  '3003': '1002',
  '3006': '1005',
  '3007': '1004',
  '3008': '1007',
  '3009': '1004',
  '3010': '1004',
  '3014': '1004',
  '3021': '1008',
  '3022': '1006',
  '3102': '1003',
  '3103': '1003',
  '3106': '1003',
  '4001': '1004',
  '4006': '1005',
  '5002': '1005',
  '6001': '1001',
  '6003': '1009',
  '6005': '1004',
  '6007': '1005',
  '7001': '1004',
  '8001': '1001',
  '8003': '1004',
};

const NON_SESSION_401_RAW_CODES = new Set(['1007', '1008', '3008', '3021']);

const HTTP_STATUS_TO_SLIDE_CODE: Record<number, StandardSlideErrorCode> = {
  400: '1001',
  401: '1002',
  403: '1003',
  404: '1004',
  409: '1005',
  413: '1009',
  415: '1010',
  422: '1001',
  429: '1006',
  500: '1012',
  502: '1011',
  503: '1011',
  504: '1011',
};

const DEFAULT_ERROR_MESSAGES: Record<
  StandardSlideErrorCode | 'NETWORK_ERROR' | 'TIMEOUT' | 'UNKNOWN',
  string
> = {
  '1001': 'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ.',
  '1002': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  '1003': 'Bạn không có quyền thực hiện thao tác này.',
  '1004': 'Không tìm thấy dữ liệu hoặc hồ sơ đang hoạt động.',
  '1005': 'Thao tác bị xung đột hoặc dữ liệu đã tồn tại.',
  '1006': 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.',
  '1007': 'Thông tin đăng nhập hoặc mật khẩu không chính xác.',
  '1008': 'Mã xác thực hoặc phiên làm mới không hợp lệ.',
  '1009': 'Kích thước tệp vượt quá giới hạn cho phép.',
  '1010': 'Định dạng dữ liệu hoặc tệp tin không được hỗ trợ.',
  '1011': 'Dịch vụ tạm thời gián đoạn. Vui lòng thử lại sau.',
  '1012': 'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.',
  NETWORK_ERROR: 'Không có kết nối mạng. Vui lòng kiểm tra kết nối.',
  TIMEOUT: 'Kết nối quá thời gian chờ. Vui lòng thử lại.',
  UNKNOWN: 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.',
};

const RETRYABLE_CODES = new Set<StandardErrorCode>([
  'NETWORK_ERROR',
  'TIMEOUT',
  '1006',
  '1011',
]);

export function mapBackendErrorCode(
  rawCode: string | number | null | undefined,
): StandardErrorCode {
  if (rawCode === null || rawCode === undefined) {
    return 'UNKNOWN';
  }
  const key = String(rawCode).trim();
  if (SLIDE_CODE_SET.has(key)) {
    return key as StandardSlideErrorCode;
  }
  if (key in BACKEND_TO_SLIDE_CODE_MAP) {
    return BACKEND_TO_SLIDE_CODE_MAP[key];
  }
  return 'UNKNOWN';
}

function isNonSession401RawCode(
  rawCode: string | number | null | undefined,
): boolean {
  if (rawCode === null || rawCode === undefined) {
    return false;
  }
  return NON_SESSION_401_RAW_CODES.has(String(rawCode).trim());
}

export function isAuthExpiredError(input: {
  status?: number;
  code?: string | number | null;
}): boolean {
  if (isNonSession401RawCode(input.code)) {
    return false;
  }
  const mappedCode = mapBackendErrorCode(input.code);
  if (mappedCode === '1007' || mappedCode === '1008') {
    return false;
  }
  if (mappedCode === '1002') {
    return true;
  }
  return input.status === 401;
}

interface ErrorLike {
  isAxiosError?: boolean;
  code?: string | number;
  message?: string;
  response?: {
    status?: number;
    data?: {
      code?: string | number;
      message?: string;
      data?: {
        errors?: unknown;
      };
      errors?: unknown;
    };
  };
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  const err = (error ?? {}) as ErrorLike;
  const response = err.response;

  if (response) {
    const httpStatus = response.status;
    const rawCode = response.data?.code;
    let mappedCode = mapBackendErrorCode(rawCode);

    if (mappedCode === 'UNKNOWN' && httpStatus !== undefined) {
      mappedCode = HTTP_STATUS_TO_SLIDE_CODE[httpStatus] ?? 'UNKNOWN';
    }

    const serverMessage =
      typeof response.data?.message === 'string' &&
      response.data.message.trim().length > 0
        ? response.data.message
        : undefined;

    const nestedErrors =
      response.data?.data &&
      typeof response.data.data === 'object' &&
      !Array.isArray(response.data.data)
        ? response.data.data.errors
        : undefined;

    return {
      code: mappedCode,
      rawCode,
      httpStatus,
      message:
        serverMessage ??
        DEFAULT_ERROR_MESSAGES[
          mappedCode as
            | StandardSlideErrorCode
            | 'NETWORK_ERROR'
            | 'TIMEOUT'
            | 'UNKNOWN'
        ] ??
        DEFAULT_ERROR_MESSAGES.UNKNOWN,
      isAuthExpired:
        !isNonSession401RawCode(rawCode) &&
        mappedCode !== '1007' &&
        mappedCode !== '1008' &&
        (httpStatus === 401 || mappedCode === '1002'),
      retryable: RETRYABLE_CODES.has(mappedCode),
      details: nestedErrors ?? response.data?.errors,
    };
  }

  const axiosCode = err.code !== undefined ? String(err.code) : '';
  if (axiosCode === 'ECONNABORTED' || axiosCode === 'ETIMEDOUT') {
    return {
      code: 'TIMEOUT',
      rawCode: err.code,
      message: DEFAULT_ERROR_MESSAGES.TIMEOUT,
      isAuthExpired: false,
      retryable: true,
    };
  }

  if (err.isAxiosError) {
    return {
      code: 'NETWORK_ERROR',
      rawCode: err.code,
      message: DEFAULT_ERROR_MESSAGES.NETWORK_ERROR,
      isAuthExpired: false,
      retryable: true,
    };
  }

  const fallbackMessage =
    typeof err.message === 'string' && err.message.trim().length > 0
      ? err.message
      : DEFAULT_ERROR_MESSAGES.UNKNOWN;

  return {
    code: 'UNKNOWN',
    rawCode: err.code,
    message: fallbackMessage,
    isAuthExpired: false,
    retryable: false,
  };
}

/**
 * Shared predicate identifying canonical Not-Found (`1004` / HTTP `404`) errors.
 */
export function isNotFoundApiError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as {
    code?: string | number;
    status?: number;
    normalized?: { code?: string; httpStatus?: number };
    response?: { status?: number };
  };
  return (
    err.status === 404 ||
    err.response?.status === 404 ||
    String(err.code ?? '') === '1004' ||
    err.normalized?.code === '1004' ||
    err.normalized?.httpStatus === 404
  );
}
