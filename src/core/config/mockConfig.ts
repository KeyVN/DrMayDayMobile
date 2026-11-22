import { Platform } from 'react-native';

/**
 * Per-module USE_MOCK flags (ADR-0002).
 * Auth and Profile connect to real DrMayDayBackend by default;
 * unimplemented Slide APIs modules default to mock mode.
 */
export const USE_MOCK = {
  auth: false,
  signup: true,
  profile: false,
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
