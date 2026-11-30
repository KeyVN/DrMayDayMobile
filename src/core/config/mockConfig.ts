import { Platform } from 'react-native';

const IS_TEST_RUNTIME = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.JEST_WORKER_ID,
);

/**
 * Per-module USE_MOCK flags (ADR-0002).
 * Standalone demo runtime enables mock Auth & Profile when Backend is offline,
 * while Jest test suites preserve real-API contract defaults (`false`).
 */
export const USE_MOCK = {
  auth: !IS_TEST_RUNTIME,
  signup: true,
  profile: !IS_TEST_RUNTIME,
  notificationSettings: true,
  media: true,
  template: true,
  medicalRecord: true,
  uas7: true,
  lesion: true,
  aiPredict: true,
  doctor: true,
  clinical: true,
  notifications: true,
} as const;

export type MockModuleKey = keyof typeof USE_MOCK;

export function isMockEnabled(module: MockModuleKey): boolean {
  return USE_MOCK[module];
}

const DEFAULT_LOCAL_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

export const API_BASE_URL = `http://${DEFAULT_LOCAL_HOST}:8080`;

export const AI_PREDICT_BASE_URL = `http://${DEFAULT_LOCAL_HOST}:8000`;

export const API_TIMEOUT_MS = 15000;

export const AI_PREDICT_TIMEOUT_MS = 5000;
