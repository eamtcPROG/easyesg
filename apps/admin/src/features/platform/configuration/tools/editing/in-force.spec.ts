import type { RuleRevision } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { inForceOf } from './in-force';

const revision = (number: number): RuleRevision => ({
  revision: number,
  validFrom: null,
  validTo: null,
  publishedAt: 1,
  revertsTo: null,
  payload: {},
});

describe('the revision in force', () => {
  it('is the last published, in whatever order they arrive', () => {
    expect(inForceOf({ revisions: [revision(2), revision(10), revision(9)] })?.revision).toBe(10);
  });

  it('is none for a set never published', () => {
    expect(inForceOf({ revisions: [] })).toBeNull();
  });
});
