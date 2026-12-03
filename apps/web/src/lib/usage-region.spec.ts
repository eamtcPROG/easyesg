import { USAGE_STANDING } from '@easyesg/ui';
import { describe, expect, it } from 'vitest';
import { usageRegion } from './usage-region';

describe('usageRegion (tasks 142, 54.2; UX-50, UX-52)', () => {
  it('is within the ceiling while more than one seat remains', () => {
    expect(usageRegion({ allowance: 10, used: 4 })).toEqual({
      bounded: true,
      standing: USAGE_STANDING.WITHIN,
      used: 4,
      limit: 10,
      remaining: 6,
    });
  });

  /** UX-52's threshold: the warning shows before the limit, when one seat is left. */
  it('approaches the ceiling with exactly one seat left', () => {
    expect(usageRegion({ allowance: 10, used: 9 }).standing).toBe(USAGE_STANDING.APPROACHING);
  });

  it('reaches it with none left', () => {
    expect(usageRegion({ allowance: 10, used: 10 })).toMatchObject({
      standing: USAGE_STANDING.REACHED,
      remaining: 0,
    });
  });

  /** An organization whose ceiling was lowered below its count: full, with nothing negative drawn. */
  it('reads an organization over its ceiling as full, with none remaining', () => {
    expect(usageRegion({ allowance: 10, used: 12 })).toMatchObject({
      standing: USAGE_STANDING.REACHED,
      remaining: 0,
    });
  });

  /** A ceiling of one is full as soon as its founder holds it, and never "approaching" first. */
  it('treats a ceiling of one held by one person as reached', () => {
    expect(usageRegion({ allowance: 1, used: 1 }).standing).toBe(USAGE_STANDING.REACHED);
  });

  /** Task 54.2: a plan setting no ceiling — the null implementation's answer — leaves the count alone, with room. */
  it('reads no allowance as no ceiling, keeping the count', () => {
    expect(usageRegion({ used: 40 })).toEqual({ bounded: false, standing: USAGE_STANDING.WITHIN, used: 40 });
  });
});
