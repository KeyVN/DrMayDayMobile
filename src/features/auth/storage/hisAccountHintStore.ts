import { getPreferencesMmkv } from '../../../core/storage/mmkvStorage';

const HIS_ACCOUNT_HINTS_KEY = 'auth:his-account-hints:v1';

export interface HisAccountHint {
  hisCode: string;
  identifier: string;
  fullName: string;
  updatedAt: string;
}

function normalizeHisKey(raw: string): string {
  return raw.trim().toUpperCase();
}

function readHintsMap(): Record<string, HisAccountHint> {
  try {
    const raw = getPreferencesMmkv().getString(HIS_ACCOUNT_HINTS_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, HisAccountHint>;
  } catch {
    return {};
  }
}

/**
 * Persists a minimal, non-PHI device lookup mapping `hisCode` -> login phone/email
 * so returning patients who enter their previously created HIS code are routed straight
 * to Login instead of being forced to re-fill the full registration form.
 * Never stores passwords or clinical/medical data.
 */
export function saveHisAccountHint(input: {
  hisCode: string;
  identifier: string;
  fullName: string;
}): void {
  const hisCode = input.hisCode.trim();
  const identifier = input.identifier.trim();
  if (!hisCode || !identifier) {
    return;
  }
  const key = normalizeHisKey(hisCode);
  const map = readHintsMap();
  map[key] = {
    hisCode,
    identifier,
    fullName: input.fullName.trim(),
    updatedAt: new Date().toISOString(),
  };
  try {
    getPreferencesMmkv().set(HIS_ACCOUNT_HINTS_KEY, JSON.stringify(map));
  } catch {
    // Non-critical convenience cache.
  }
}

export function findHisAccountHint(hisCode: string): HisAccountHint | null {
  const trimmed = hisCode.trim();
  if (!trimmed) {
    return null;
  }
  const map = readHintsMap();
  return map[normalizeHisKey(trimmed)] ?? null;
}

export function findHisAccountHintByIdentifier(
  identifier: string,
): HisAccountHint | null {
  const normalized = identifier.trim().replace(/\s+/g, '').toLowerCase();
  if (!normalized) {
    return null;
  }
  const map = readHintsMap();
  for (const hint of Object.values(map)) {
    const candidate = hint.identifier.trim().replace(/\s+/g, '').toLowerCase();
    if (candidate && candidate === normalized) {
      return hint;
    }
  }
  return null;
}

export function clearHisAccountHints(): void {
  try {
    getPreferencesMmkv().remove(HIS_ACCOUNT_HINTS_KEY);
  } catch {
    // Ignore storage cleanup errors.
  }
}
