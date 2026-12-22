import type { ReviewedField } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { kindsPresent } from './touched-fields';

const field = (change: ReviewedField['change'], label: string): ReviewedField => ({ change, label });

/** Which of the three sentences S-49 says about its list (task 291). */
describe('kindsPresent', () => {
  it('names each kind once, what is to be read again first and what asks nothing last', () => {
    expect(
      kindsPresent([field('removed', 'a'), field('altered', 'b'), field('added', 'c'), field('altered', 'd')]),
    ).toEqual(['altered', 'added', 'removed']);
  });

  it('says nothing of a kind no field has', () => {
    expect(kindsPresent([field('added', 'a')])).toEqual(['added']);
    expect(kindsPresent([])).toEqual([]);
  });
});
