import { describe, expect, it } from 'vitest';
import {
  NUMBER_FAULT,
  decimalTyped,
  isUnreadNumber,
  numberFault,
  percentOf,
  proportionOf,
  sameNumber,
  twoReadings,
  typedDecimal,
} from './typed-decimal';
import { ROMANIAN } from '~/test/romanian-format';

const typed = (text: string) => ({ text, format: ROMANIAN });

describe('a number typed into a table', () => {
  it('goes out as the decimal a set stores and comes back as it is typed', () => {
    expect(decimalTyped(typed('0,594645'))).toBe('0.594645');
    expect(typedDecimal({ value: '0.594645', format: ROMANIAN })).toBe('0,594645');
    expect(typedDecimal({ value: undefined, format: ROMANIAN })).toBe('');
    expect(decimalTyped(typed('abc'))).toBeNull();
  });

  it('says what is wrong with one', () => {
    expect(numberFault({ ...typed(''), above: false })).toBe(NUMBER_FAULT.MISSING);
    expect(numberFault({ ...typed('abc'), above: false })).toBe(NUMBER_FAULT.UNREAD);
    expect(numberFault({ ...typed('1.700'), above: false })).toBe(NUMBER_FAULT.TWO_WAYS);
    expect(numberFault({ ...typed('-1'), above: false })).toBe(NUMBER_FAULT.NEGATIVE);
    expect(numberFault({ ...typed('0'), above: false })).toBeNull();
    expect(numberFault({ ...typed('0,0'), above: true })).toBe(NUMBER_FAULT.NOT_POSITIVE);
    expect(numberFault({ ...typed('0,01'), above: true })).toBeNull();
  });

  it('keeps out of a draft only what could not be read back', () => {
    expect(Object.values(NUMBER_FAULT).filter(isUnreadNumber)).toEqual([NUMBER_FAULT.UNREAD, NUMBER_FAULT.TWO_WAYS]);
  });

  it('writes both readings of a number that has two', () => {
    expect(twoReadings(typed('1.700'))).toEqual({ thousands: '1700', decimal: '1,7' });
    expect(twoReadings(typed('1,7'))).toBeNull();
  });

  it('knows one number spelled twice', () => {
    expect(sameNumber({ a: '0,20', b: '0,2', format: ROMANIAN })).toBe(true);
    expect(sameNumber({ a: '100', b: '1', format: ROMANIAN })).toBe(false);
    expect(sameNumber({ a: '', b: '0', format: ROMANIAN })).toBe(false);
    expect(sameNumber({ a: 'abc', b: 'abc ', format: ROMANIAN })).toBe(true);
  });
});

describe('a proportion as a percentage', () => {
  it.each([
    ['0.5', '50'],
    ['1', '100'],
    ['0.05', '5'],
    ['0.125', '12.5'],
    ['1.5', '150'],
    ['0.005', '0.5'],
    ['0.0001', '0.01'],
  ])('%s is %s per cent, and back', (proportion, percent) => {
    expect(percentOf(proportion)).toBe(percent);
    expect(proportionOf(percent)).toBe(proportion);
  });

  it('shows nothing for what is no proportion', () => {
    expect(percentOf(undefined)).toBe('');
    expect(percentOf('half')).toBe('');
  });
});
