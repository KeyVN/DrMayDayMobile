import axios, { type AxiosInstance } from 'axios';
import { isApiSuccessCode } from '../../contracts/api.contract';
import { API_BASE_URL, API_TIMEOUT_MS } from '../config/mockConfig';
import { ApiError, attachApiInterceptors } from './interceptors';

export { ApiError, isApiSuccessCode };

export function createApiClient(): AxiosInstance {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: API_TIMEOUT_MS,
    headers: {
      Accept: 'application/json',
    },
  });

  return attachApiInterceptors(instance);
}

export const apiClient: AxiosInstance = createApiClient();
