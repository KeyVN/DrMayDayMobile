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

const KNOWN_ENGLISH_MESSAGE_FALLBACKS: Record<string, string> = {
  'request contains invalid fields': DEFAULT_ERROR_MESSAGES['1001'],
  'request conflicts with the current resource state':
    DEFAULT_ERROR_MESSAGES['1005'],
  'resource was not found': DEFAULT_ERROR_MESSAGES['1004'],
  'invalid username/phone number or password': DEFAULT_ERROR_MESSAGES['1007'],
  'invalid credentials': DEFAULT_ERROR_MESSAGES['1007'],
  'wrong password': DEFAULT_ERROR_MESSAGES['1007'],
  'verification failed or expired': DEFAULT_ERROR_MESSAGES['1008'],
  'access is denied': DEFAULT_ERROR_MESSAGES['1003'],
  'an unexpected error occurred': DEFAULT_ERROR_MESSAGES.UNKNOWN,
};

const MAX_VALIDATION_DETAIL_ITEMS = 3;

const RETRYABLE_CODES = new Set<StandardErrorCode>([
  'NETWORK_ERROR',
  'TIMEOUT',
  '1006',
  '1011',
]);

function getDefaultErrorMessage(code: StandardErrorCode): string {
  return DEFAULT_ERROR_MESSAGES[code] ?? DEFAULT_ERROR_MESSAGES.UNKNOWN;
}

function resolveLocalizedMessage(
  serverMessage: string | undefined,
  mappedCode: StandardErrorCode,
): { message: string; isLocalizedDefault: boolean } {
  if (!serverMessage) {
    return {
      message: getDefaultErrorMessage(mappedCode),
      isLocalizedDefault: true,
    };
  }

  const normalizedKey = serverMessage.trim().replace(/\.+$/, '').toLowerCase();
  if (
    Object.prototype.hasOwnProperty.call(
      KNOWN_ENGLISH_MESSAGE_FALLBACKS,
      normalizedKey,
    )
  ) {
    return {
      message:
        mappedCode !== 'UNKNOWN'
          ? getDefaultErrorMessage(mappedCode)
          : KNOWN_ENGLISH_MESSAGE_FALLBACKS[normalizedKey],
      isLocalizedDefault: true,
    };
  }

  return {
    message: serverMessage,
    isLocalizedDefault: false,
  };
}

const PASSWORD_FIELD_NAMES = new Set([
  'password',
  'new_password',
  'confirm_password',
  'current_password',
]);

const PASSWORD_LENGTH_REASONS = new Set([
  'too_long',
  'too_short',
  'size',
  'invalid_length',
  'length',
]);

const PASSWORD_REQUIRED_REASONS = new Set(['required', 'not_blank', 'blank']);

function localizeFieldError(field: string, reason: string): string | undefined {
  const normField = field.trim().toLowerCase();
  const normReason = reason.trim().toLowerCase();
  if (PASSWORD_FIELD_NAMES.has(normField)) {
    if (PASSWORD_LENGTH_REASONS.has(normReason)) {
      return 'Mật khẩu phải có từ 8 đến 72 ký tự';
    }
    if (PASSWORD_REQUIRED_REASONS.has(normReason)) {
      return 'Vui lòng nhập mật khẩu';
    }
  }
  return undefined;
}

function extractErrorItemText(item: unknown): string | undefined {
  if (typeof item === 'string') {
    const trimmed = item.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return undefined;
  }
  const record = item as Record<string, unknown>;
  const field = typeof record.field === 'string' ? record.field.trim() : '';
  const reason = [record.message, record.reason, record.msg].find(
    (value): value is string =>
      typeof value === 'string' && value.trim().length > 0,
  );
  const trimmedReason = reason?.trim();
  if (field && trimmedReason) {
    return (
      localizeFieldError(field, trimmedReason) ?? `${field}: ${trimmedReason}`
    );
  }
  return trimmedReason || field || undefined;
}

function formatValidationDetails(details: unknown): string | undefined {
  if (details === null || details === undefined) {
    return undefined;
  }

  const items: string[] = [];
  const pushUnique = (text: string | undefined) => {
    if (
      !text ||
      items.includes(text) ||
      items.length >= MAX_VALIDATION_DETAIL_ITEMS
    ) {
      return;
    }
    items.push(text);
  };

  if (typeof details === 'string') {
    pushUnique(details.trim());
  } else if (Array.isArray(details)) {
    for (const entry of details) {
      pushUnique(extractErrorItemText(entry));
    }
  } else if (typeof details === 'object') {
    for (const [rawField, rawValue] of Object.entries(
      details as Record<string, unknown>,
    )) {
      const field = rawField.trim();
      if (typeof rawValue === 'string') {
        const trimmed = rawValue.trim();
        if (trimmed) {
          pushUnique(
            field
              ? localizeFieldError(field, trimmed) ?? `${field}: ${trimmed}`
              : trimmed,
          );
        }
      } else if (Array.isArray(rawValue)) {
        const reasons = rawValue
          .filter(
            (v): v is string => typeof v === 'string' && v.trim().length > 0,
          )
          .map(v => v.trim());
        if (reasons.length > 0) {
          const joined = reasons
            .map(reason =>
              field ? localizeFieldError(field, reason) ?? reason : reason,
            )
            .join(', ');
          const hasOnlyLocalized =
            field &&
            reasons.every(reason => Boolean(localizeFieldError(field, reason)));
          pushUnique(
            field && !hasOnlyLocalized ? `${field}: ${joined}` : joined,
          );
        }
      }
    }
  }

  return items.length > 0 ? items.join('; ') : undefined;
}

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
  if (Object.prototype.hasOwnProperty.call(BACKEND_TO_SLIDE_CODE_MAP, key)) {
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
        field_errors?: unknown;
      };
      errors?: unknown;
      field_errors?: unknown;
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

    const nestedData =
      response.data?.data &&
      typeof response.data.data === 'object' &&
      !Array.isArray(response.data.data)
        ? response.data.data
        : undefined;

    const details =
      nestedData?.errors ??
      nestedData?.field_errors ??
      response.data?.errors ??
      response.data?.field_errors;

    const resolved = resolveLocalizedMessage(serverMessage, mappedCode);
    const detailSummary =
      mappedCode === '1001' && resolved.isLocalizedDefault
        ? formatValidationDetails(details)
        : undefined;
    const message = detailSummary
      ? `${resolved.message.replace(/\.+$/, '')} (${detailSummary}).`
      : resolved.message;

    return {
      code: mappedCode,
      rawCode,
      httpStatus,
      message,
      isAuthExpired:
        !isNonSession401RawCode(rawCode) &&
        mappedCode !== '1007' &&
        mappedCode !== '1008' &&
        (httpStatus === 401 || mappedCode === '1002'),
      retryable: RETRYABLE_CODES.has(mappedCode),
      details,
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

  const rawFallbackMessage =
    typeof err.message === 'string' && err.message.trim().length > 0
      ? err.message
      : undefined;
  const fallbackMessage = resolveLocalizedMessage(
    rawFallbackMessage,
    'UNKNOWN',
  ).message;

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
