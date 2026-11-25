export type BirthYearRawInput = number | string | null | undefined;

export interface BirthYearFilterInput {
  minYear?: BirthYearRawInput;
  maxYear?: BirthYearRawInput;
}

export type BirthYearFilterMode = 'none' | 'exact' | 'range' | 'invalid';

export interface NormalizedBirthYearFilter {
  isValid: boolean;
  mode: BirthYearFilterMode;
  minYear?: number;
  maxYear?: number;
  exactYear?: number;
  errorMessage?: string;
}

export interface BirthYearQueryParams {
  min_year?: number;
  max_year?: number;
}

type ParsedYear = number | null | 'invalid';

function parseBirthYearInput(value: BirthYearRawInput): ParsedYear {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (!/^\d+$/.test(trimmed)) {
      return 'invalid';
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed)) {
      return 'invalid';
    }
    return parsed === 0 ? null : parsed;
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
      return 'invalid';
    }
    return value === 0 ? null : value;
  }

  return 'invalid';
}

/**
 * Normalizes doctor patient search birth year filter per SLIDE 5 (`docpat01`):
 * - Both empty / 0 -> no filter (`mode: 'none'`).
 * - `min == max` (both > 0) -> exact year match.
 * - `min > 0` and `max` is 0 / empty -> exact year match on `min`.
 * - `min` is 0 / empty and `max > 0` -> exact year match on `max`.
 * - `min > 0` and `max > 0` and `min < max` -> inclusive range `[min, max]`.
 * - `min > 0` and `max > 0` and `min > max` -> invalid range error.
 */
export function normalizeBirthYearFilter(
  input: BirthYearFilterInput,
): NormalizedBirthYearFilter {
  const minParsed = parseBirthYearInput(input.minYear);
  const maxParsed = parseBirthYearInput(input.maxYear);

  if (minParsed === 'invalid' || maxParsed === 'invalid') {
    return {
      isValid: false,
      mode: 'invalid',
      errorMessage: 'Năm sinh phải là số nguyên dương hợp lệ.',
    };
  }

  if (minParsed === null && maxParsed === null) {
    return {
      isValid: true,
      mode: 'none',
    };
  }

  if (minParsed !== null && maxParsed === null) {
    return {
      isValid: true,
      mode: 'exact',
      minYear: minParsed,
      maxYear: minParsed,
      exactYear: minParsed,
    };
  }

  if (minParsed === null && maxParsed !== null) {
    return {
      isValid: true,
      mode: 'exact',
      minYear: maxParsed,
      maxYear: maxParsed,
      exactYear: maxParsed,
    };
  }

  if (minParsed !== null && maxParsed !== null) {
    if (minParsed > maxParsed) {
      return {
        isValid: false,
        mode: 'invalid',
        errorMessage: 'Năm sinh từ không được lớn hơn năm sinh đến.',
      };
    }

    if (minParsed === maxParsed) {
      return {
        isValid: true,
        mode: 'exact',
        minYear: minParsed,
        maxYear: maxParsed,
        exactYear: minParsed,
      };
    }

    return {
      isValid: true,
      mode: 'range',
      minYear: minParsed,
      maxYear: maxParsed,
    };
  }

  return {
    isValid: true,
    mode: 'none',
  };
}

export function matchesBirthYearFilter(
  yearOfBirth: number | null | undefined,
  filter: NormalizedBirthYearFilter,
): boolean {
  if (!filter.isValid) {
    return false;
  }
  if (filter.mode === 'none') {
    return true;
  }
  if (typeof yearOfBirth !== 'number' || !Number.isFinite(yearOfBirth)) {
    return false;
  }
  if (filter.mode === 'exact' && filter.exactYear !== undefined) {
    return yearOfBirth === filter.exactYear;
  }
  if (
    filter.mode === 'range' &&
    filter.minYear !== undefined &&
    filter.maxYear !== undefined
  ) {
    return yearOfBirth >= filter.minYear && yearOfBirth <= filter.maxYear;
  }
  return true;
}

export function toBirthYearQueryParams(
  filter: NormalizedBirthYearFilter,
): BirthYearQueryParams {
  if (!filter.isValid || filter.mode === 'none') {
    return {};
  }
  return {
    min_year: filter.minYear,
    max_year: filter.maxYear,
  };
}
