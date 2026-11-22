import axios, { type AxiosInstance } from 'axios';

export class ApiError extends Error {
  code?: string | number;
  status?: number;
  raw?: unknown;

  constructor(
    message: string,
    options?: { code?: string | number; status?: number; raw?: unknown },
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options?.code;
    this.status = options?.status;
    this.raw = options?.raw;
  }
}

export function isApiSuccessCode(
  code: string | number | null | undefined,
): boolean {
  return code === 1000 || code === 1001 || code === '1000' || code === '1001';
}

/**
 * Thin Wave 0.0 stub. Replaced in Wave 0 / EPIC-01b.
 */
export const apiClient: AxiosInstance = axios.create({
  timeout: 15000,
});
