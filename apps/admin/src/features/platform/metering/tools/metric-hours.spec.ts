import { describe, expect, it } from 'vitest';
import { metricHours } from './metric-hours';

describe('metricHours (task 69)', () => {
  it.each([
    [72 * 3_600_000, 72],
    [18 * 60_000, 0.3],
    [0, 0],
  ])('shows %i ms as %d hours', (ms, hours) => {
    expect(metricHours(ms)).toBe(hours);
  });
});
