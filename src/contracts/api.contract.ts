/**
 * Canonical API envelope, pagination, and normalized error contracts
 * aligned with Slide APIs (SLIDE 2-11) and ADR-0002.
 */

export const API_SUCCESS_CODES = ['1000', '1001'] as const;

export const SLIDE_ERROR_CODES = [
  '1002',
  '1003',
  '1004',
  '1006',
  '1008',
  '1009',
  '1010',
  '9992',
  '9994',
  '9995',
  '9996',
  '9998',
] as const;

export type StandardSlideErrorCode = (typeof SLIDE_ERROR_CODES)[number];

export type StandardErrorCode =
  | StandardSlideErrorCode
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
  return code === 1000 || code === 1001 || code === '1000' || code === '1001';
}
