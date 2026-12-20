import { Platform } from 'react-native';

const IS_TEST_RUNTIME = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.JEST_WORKER_ID,
);

/**
 * Per-module USE_MOCK flags (ADR-0002).
 * Runtime connects 14/15 modules to live Backend (`auth`/`profile`: `false`,
 * other 12 modules: `IS_TEST_RUNTIME` so Jest suites keep mock defaults);
 * only `aiPredict` stays mocked until the AI service is deployed.
 */
export const USE_MOCK = {
  auth: false,
  signup: IS_TEST_RUNTIME,
  profile: false,
  notificationSettings: IS_TEST_RUNTIME,
  media: IS_TEST_RUNTIME,
  template: IS_TEST_RUNTIME,
  medicalRecord: IS_TEST_RUNTIME,
  triage: IS_TEST_RUNTIME,
  uas7: IS_TEST_RUNTIME,
  lesion: IS_TEST_RUNTIME,
  aiPredict: true,
  doctor: IS_TEST_RUNTIME,
  doctorClinical: IS_TEST_RUNTIME,
  clinical: IS_TEST_RUNTIME,
  notifications: IS_TEST_RUNTIME,
} as const;

export type MockModuleKey = keyof typeof USE_MOCK;

export function isMockEnabled(module: MockModuleKey): boolean {
  return USE_MOCK[module];
}

export const PRODUCTION_API_BASE_URL =
  'https://drmaydaybackend-production.up.railway.app';

export const TEAM_API_BASE_URL = 'http://160.191.46.107:8090';

const DEFAULT_LOCAL_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

export const LOCAL_API_BASE_URL = `http://${DEFAULT_LOCAL_HOST}:8080`;

export const API_BASE_URL = TEAM_API_BASE_URL;

export const AI_PREDICT_BASE_URL = `http://${DEFAULT_LOCAL_HOST}:8000`;

export const API_TIMEOUT_MS = 15000;

export const AI_PREDICT_TIMEOUT_MS = 5000;
