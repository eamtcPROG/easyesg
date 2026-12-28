import { describe, expect, it } from 'vitest';
import { digitsOf } from './typed-figure';

describe('digitsOf', () => {
  it.each([
    ['48200', '48200'],
    ['48,200', '48200'],
    ['48.200 kWh', '48200'],
    ['48\u00a0200', '48200'],
    ['a lot', ''],
    ['12345678901', '123456789'],
  ])('reads %j as %j', (typed, digits) => {
    expect(digitsOf(typed)).toBe(digits);
  });
});
