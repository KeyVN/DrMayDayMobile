import {
  zodJsonStringArray,
  zodOptionalStringNumber,
  zodStringBoolean,
  zodStringNumber,
} from '../../../src/core/api/zodCoercion';

describe('zodCoercion', () => {
  describe('zodStringBoolean', () => {
    it.each([
      ['true', true],
      ['false', false],
      ['TRUE', true],
      ['FALSE', false],
      [' 1 ', true],
      ['0', false],
      ['1', true],
      [true, true],
      [false, false],
      [1, true],
      [0, false],
    ])('coerces %p to %p', (input, expected) => {
      expect(zodStringBoolean.parse(input)).toBe(expected);
    });

    it.each(['yes', 'no', 'abc', '', 2, -1, null, undefined, {}, []])(
      'rejects invalid boolean input %p',
      input => {
        expect(() => zodStringBoolean.parse(input)).toThrow();
      },
    );
  });

  describe('zodStringNumber', () => {
    it.each([
      ['5', 5],
      ['0', 0],
      ['-3.5', -3.5],
      [' 42 ', 42],
      [5, 5],
      [0, 0],
      [3.14, 3.14],
    ])('coerces %p to %p', (input, expected) => {
      expect(zodStringNumber.parse(input)).toBe(expected);
    });

    it.each([
      '',
      '   ',
      'abc',
      NaN,
      Infinity,
      -Infinity,
      true,
      null,
      undefined,
      {},
    ])('rejects invalid number input %p', input => {
      expect(() => zodStringNumber.parse(input)).toThrow();
    });
  });

  describe('zodOptionalStringNumber', () => {
    it.each([
      [undefined, undefined],
      [null, undefined],
      ['', undefined],
      ['   ', undefined],
      ['5', 5],
      [10, 10],
    ])('coerces %p to %p', (input, expected) => {
      expect(zodOptionalStringNumber.parse(input)).toBe(expected);
    });

    it.each(['abc', NaN, Infinity, false, {}])(
      'rejects invalid optional number input %p',
      input => {
        expect(() => zodOptionalStringNumber.parse(input)).toThrow();
      },
    );
  });

  describe('zodJsonStringArray', () => {
    it('parses a JSON array string of strings', () => {
      expect(zodJsonStringArray.parse('["after_meal","exercise"]')).toEqual([
        'after_meal',
        'exercise',
      ]);
    });

    it('accepts a native string array', () => {
      expect(zodJsonStringArray.parse(['sunlight', 'stress'])).toEqual([
        'sunlight',
        'stress',
      ]);
    });

    it('accepts an empty JSON array string', () => {
      expect(zodJsonStringArray.parse('[]')).toEqual([]);
    });

    it.each([
      'not-json',
      '',
      '{"a":1}',
      '123',
      '[1, 2]',
      [1, 2],
      null,
      undefined,
    ])('rejects invalid input %p', input => {
      expect(() => zodJsonStringArray.parse(input)).toThrow();
    });
  });
});
