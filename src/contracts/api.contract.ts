/**
 * Canonical API envelope, pagination, and normalized error contracts
 * aligned with team backend error codes 1000-1012 and ADR-0002.
 */

export const API_SUCCESS_CODES = ['1000'] as const;

export const SLIDE_ERROR_CODES = [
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
] as const;

export const STANDARD_ERROR_CODES = SLIDE_ERROR_CODES;

export type StandardSlideErrorCode = (typeof SLIDE_ERROR_CODES)[number];

/** @deprecated Kept for compile compatibility until Wave 2 migrates feature mocks. */
export type LegacySlideErrorCode = '9992' | '9994' | '9995' | '9996' | '9998';

export type StandardErrorCode =
  | StandardSlideErrorCode
  | LegacySlideErrorCode
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNKNOWN';

export interface SlideApiEnvelope<T = unknown> {
  code: number | string;
  message?: string;
  data: T;
  errors?: unknown;
  timestamp?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total_records: number;
  total_pages?: number;
}

export interface NormalizedApiError {
  code: StandardErrorCode;
  rawCode?: string | number;
  httpStatus?: number;
  message: string;
  isAuthExpired: boolean;
  retryable: boolean;
  details?: unknown;
}

export function isApiSuccessCode(
  code: string | number | null | undefined,
): boolean {
  return code === 1000 || code === '1000';
}
