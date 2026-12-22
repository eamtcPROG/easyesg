import { createFormatter } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { formats } from '@/i18n/formats';
import { figureText } from './figure-text';

/** S-48's figures as they read (task 293; FR-29 behaviour 4). */
const format = createFormatter({ locale: 'en', formats, timeZone: 'UTC' });

describe('figureText', () => {
  it('rounds once, half-up, to the places the api serves', () => {
    expect(figureText({ value: '1.005', places: 2, kind: 'numeric', format })).toBe('1.01');
    expect(figureText({ value: '4', places: 2, kind: 'numeric', format })).toBe('4.00');
  });

  it('keeps every digit where no places are served', () => {
    expect(figureText({ value: '1.0051', places: null, kind: 'monetary', format })).toBe('1.0051');
  });

  it('writes a share as the percentage it is, its places counting decimals of the percent', () => {
    expect(figureText({ value: '0.1020408163', places: 1, kind: 'percent', format })).toBe('10.2%');
    expect(figureText({ value: '-0.05', places: 1, kind: 'percent', format })).toBe('-5.0%');
  });
});
