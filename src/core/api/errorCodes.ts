import {
  SLIDE_ERROR_CODES,
  type NormalizedApiError,
  type StandardErrorCode,
  type StandardSlideErrorCode,
} from '../../contracts/api.contract';

const SLIDE_CODE_SET = new Set<string>(SLIDE_ERROR_CODES);

/**
 * Maps DrMayDayBackend 2xxx/3xxx codes to canonical Slide APIs error codes (ADR-0002).
 */
const BACKEND_TO_SLIDE_CODE_MAP: Record<string, StandardSlideErrorCode> = {
  '2001': '1002',
  '2003': '1003',
  '2004': '1004',
  '2006': '1006',
  '3003': '9998',
  '3006': '1009',
  '3007': '9994',
  '3102': '1010',
};

const HTTP_STATUS_TO_SLIDE_CODE: Record<number, StandardSlideErrorCode> = {
  400: '1002',
  401: '9998',
  403: '1009',
  404: '9994',
  409: '1010',
  413: '1006',
  422: '1004',
  429: '9995',
  500: '9996',
  502: '9992',
  503: '9992',
  504: '9992',
};

const DEFAULT_ERROR_MESSAGES: Record<StandardErrorCode, string> = {
  '1002': 'Thiếu thông tin bắt buộc hoặc tham số không hợp lệ.',
  '1003': 'Định dạng dữ liệu hoặc tệp tin không hợp lệ.',
  '1004': 'Dữ liệu xác thực không hợp lệ.',
  '1006': 'Kích thước tệp vượt quá giới hạn cho phép (10MB).',
  '1008': 'Vượt quá số lượng tệp đính kèm cho phép.',
  '1009': 'Bạn không có quyền thực hiện thao tác này.',
  '1010': 'Thao tác bị xung đột hoặc hồ sơ đã hoàn tất.',
  '9992': 'Dịch vụ tạm thời gián đoạn. Vui lòng thử lại sau.',
  '9994': 'Không tìm thấy dữ liệu hoặc hồ sơ đang hoạt động.',
  '9995': 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.',
  '9996': 'Lỗi hệ thống máy chủ. Vui lòng thử lại sau.',
  '9998': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  NETWORK_ERROR: 'Không có kết nối mạng. Vui lòng kiểm tra kết nối.',
  TIMEOUT: 'Kết nối quá thời gian chờ. Vui lòng thử lại.',
  UNKNOWN: 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.',
};

const RETRYABLE_CODES = new Set<StandardErrorCode>([
  'NETWORK_ERROR',
  'TIMEOUT',
  '9992',
  '9995',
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

export function isAuthExpiredError(input: {
  status?: number;
  code?: string | number | null;
}): boolean {
  if (input.status === 401) {
    return true;
  }
  return mapBackendErrorCode(input.code) === '9998';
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

    return {
      code: mappedCode,
      rawCode,
      httpStatus,
      message: serverMessage ?? DEFAULT_ERROR_MESSAGES[mappedCode],
      isAuthExpired: httpStatus === 401 || mappedCode === '9998',
      retryable: RETRYABLE_CODES.has(mappedCode),
      details: response.data?.errors,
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
