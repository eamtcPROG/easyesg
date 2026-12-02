import { describe, expect, it } from 'vitest';
import { marksFrom } from './support-request-status';

describe('A-22’s marks (task 239)', () => {
  it('offers every status but the one a request stands at, in the vocabulary’s order', () => {
    expect(marksFrom('open')).toEqual(['answered', 'closed']);
    expect(marksFrom('answered')).toEqual(['open', 'closed']);
    expect(marksFrom('closed')).toEqual(['open', 'answered']);
  });
});
