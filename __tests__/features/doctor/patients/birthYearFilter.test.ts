import {
  matchesBirthYearFilter,
  normalizeBirthYearFilter,
  toBirthYearQueryParams,
} from '../../../../src/features/doctor/patients/utils/birthYearFilter';

describe('birthYearFilter', () => {
  it('returns mode none when both minYear and maxYear are empty or 0', () => {
    const emptyResult = normalizeBirthYearFilter({});
    expect(emptyResult).toEqual({
      isValid: true,
      mode: 'none',
    });
    expect(toBirthYearQueryParams(emptyResult)).toEqual({});
    expect(matchesBirthYearFilter(1990, emptyResult)).toBe(true);

    const zeroResult = normalizeBirthYearFilter({ minYear: 0, maxYear: '0' });
    expect(zeroResult).toEqual({
      isValid: true,
      mode: 'none',
    });
  });

  it('case 1: treats min == max as exact year match', () => {
    const result = normalizeBirthYearFilter({ minYear: 1990, maxYear: '1990' });
    expect(result).toEqual({
      isValid: true,
      mode: 'exact',
      minYear: 1990,
      maxYear: 1990,
      exactYear: 1990,
    });
    expect(toBirthYearQueryParams(result)).toEqual({
      min_year: 1990,
      max_year: 1990,
    });
    expect(matchesBirthYearFilter(1990, result)).toBe(true);
    expect(matchesBirthYearFilter(1991, result)).toBe(false);
  });

  it('case 2: treats min > 0 and max = 0 or empty as exact year match on min', () => {
    const withEmptyMax = normalizeBirthYearFilter({
      minYear: '1985',
      maxYear: '',
    });
    expect(withEmptyMax).toEqual({
      isValid: true,
      mode: 'exact',
      minYear: 1985,
      maxYear: 1985,
      exactYear: 1985,
    });
    expect(matchesBirthYearFilter(1985, withEmptyMax)).toBe(true);
    expect(matchesBirthYearFilter(1986, withEmptyMax)).toBe(false);

    const withZeroMax = normalizeBirthYearFilter({ minYear: 1985, maxYear: 0 });
    expect(withZeroMax.mode).toBe('exact');
    expect(withZeroMax.exactYear).toBe(1985);
    expect(toBirthYearQueryParams(withZeroMax)).toEqual({
      min_year: 1985,
      max_year: 1985,
    });
  });

  it('case 3: treats min = 0 or empty and max > 0 as exact year match on max', () => {
    const withEmptyMin = normalizeBirthYearFilter({
      minYear: '',
      maxYear: 2000,
    });
    expect(withEmptyMin).toEqual({
      isValid: true,
      mode: 'exact',
      minYear: 2000,
      maxYear: 2000,
      exactYear: 2000,
    });
    expect(matchesBirthYearFilter(2000, withEmptyMin)).toBe(true);
    expect(matchesBirthYearFilter(1999, withEmptyMin)).toBe(false);

    const withZeroMin = normalizeBirthYearFilter({
      minYear: '0',
      maxYear: '2000',
    });
    expect(withZeroMin.mode).toBe('exact');
    expect(withZeroMin.exactYear).toBe(2000);
    expect(toBirthYearQueryParams(withZeroMin)).toEqual({
      min_year: 2000,
      max_year: 2000,
    });
  });

  it('case 4: treats min < max as inclusive range and rejects min > max', () => {
    const validRange = normalizeBirthYearFilter({
      minYear: 1985,
      maxYear: 1995,
    });
    expect(validRange).toEqual({
      isValid: true,
      mode: 'range',
      minYear: 1985,
      maxYear: 1995,
    });
    expect(toBirthYearQueryParams(validRange)).toEqual({
      min_year: 1985,
      max_year: 1995,
    });
    expect(matchesBirthYearFilter(1984, validRange)).toBe(false);
    expect(matchesBirthYearFilter(1985, validRange)).toBe(true);
    expect(matchesBirthYearFilter(1990, validRange)).toBe(true);
    expect(matchesBirthYearFilter(1995, validRange)).toBe(true);
    expect(matchesBirthYearFilter(1996, validRange)).toBe(false);

    const invalidRange = normalizeBirthYearFilter({
      minYear: 2001,
      maxYear: 1995,
    });
    expect(invalidRange.isValid).toBe(false);
    expect(invalidRange.mode).toBe('invalid');
    expect(invalidRange.errorMessage).toBeTruthy();
    expect(toBirthYearQueryParams(invalidRange)).toEqual({});
    expect(matchesBirthYearFilter(1998, invalidRange)).toBe(false);
  });

  it('rejects non-numeric or negative birth year inputs', () => {
    expect(normalizeBirthYearFilter({ minYear: 'abc' }).isValid).toBe(false);
    expect(normalizeBirthYearFilter({ maxYear: -1990 }).isValid).toBe(false);
  });
});
