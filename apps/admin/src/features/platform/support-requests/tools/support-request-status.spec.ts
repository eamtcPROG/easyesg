import { marksFrom } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';

/**
 * `marksFrom` lives beside the vocabulary in `@easyesg/contracts`, which runs no suite of its own; A-22 reads it, so it is
 * specified here.
 */

describe('A-22’s marks (task 239)', () => {
  it('offers every status but the one a request stands at, in the vocabulary’s order', () => {
    expect(marksFrom('open')).toEqual(['answered', 'closed']);
    expect(marksFrom('answered')).toEqual(['open', 'closed']);
    expect(marksFrom('closed')).toEqual(['open', 'answered']);
  });
});
