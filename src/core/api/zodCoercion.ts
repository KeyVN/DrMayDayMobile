import { z } from 'zod';

/**
 * Zod coercion helpers for Slide APIs string-encoded primitives (ADR-0005).
 */

function parseBooleanValue(value: unknown): boolean | null {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    if (value === 1) {
      return true;
    }
    if (value === 0) {
      return false;
    }
    return null;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') {
      return true;
    }
    if (normalized === 'false' || normalized === '0') {
      return false;
    }
  }
  return null;
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export const zodStringBoolean: z.ZodType<boolean> = z
  .unknown()
  .transform((value, ctx) => {
    const parsed = parseBooleanValue(value);
    if (parsed === null) {
      ctx.addIssue({
        code: 'custom',
        message: `Expected boolean or "true"/"false"/"1"/"0", received ${String(
          value,
        )}`,
      });
      return z.NEVER;
    }
    return parsed;
  });

export const zodStringNumber: z.ZodType<number> = z
  .unknown()
  .transform((value, ctx) => {
    const parsed = parseFiniteNumber(value);
    if (parsed === null) {
      ctx.addIssue({
        code: 'custom',
        message: `Expected finite number or numeric string, received ${String(
          value,
        )}`,
      });
      return z.NEVER;
    }
    return parsed;
  });

export const zodOptionalStringNumber: z.ZodType<number | undefined> = z
  .unknown()
  .transform((value, ctx) => {
    if (value === undefined || value === null) {
      return undefined;
    }
    if (typeof value === 'string' && value.trim().length === 0) {
      return undefined;
    }
    const parsed = parseFiniteNumber(value);
    if (parsed === null) {
      ctx.addIssue({
        code: 'custom',
        message: `Expected optional finite number or numeric string, received ${String(
          value,
        )}`,
      });
      return z.NEVER;
    }
    return parsed;
  });

export const zodJsonStringArray: z.ZodType<string[]> = z
  .unknown()
  .transform((value, ctx) => {
    let candidate: unknown = value;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length === 0) {
        ctx.addIssue({
          code: 'custom',
          message: 'Expected JSON string array, received empty string',
        });
        return z.NEVER;
      }
      try {
        candidate = JSON.parse(trimmed);
      } catch {
        ctx.addIssue({
          code: 'custom',
          message: 'Expected valid JSON string array',
        });
        return z.NEVER;
      }
    }

    if (
      !Array.isArray(candidate) ||
      !candidate.every(item => typeof item === 'string')
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Expected array of strings',
      });
      return z.NEVER;
    }

    return candidate;
  });
