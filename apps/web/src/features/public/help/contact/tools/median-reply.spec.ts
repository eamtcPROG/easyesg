import { describe, expect, it } from 'vitest';
import { medianPartsOf } from './median-reply';

describe('S-34’s median reply time, worded (task 239)', () => {
  it.each([
    [260, { shape: 'both', hours: 4, minutes: 20 }],
    [60, { shape: 'hours', hours: 1, minutes: 0 }],
    [15, { shape: 'minutes', hours: 0, minutes: 15 }],
    [0, { shape: 'minutes', hours: 0, minutes: 0 }],
    [1_500, { shape: 'hours', hours: 25, minutes: 0 }],
  ])('%i working minutes', (minutes, parts) => {
    expect(medianPartsOf(minutes)).toEqual(parts);
  });
});
