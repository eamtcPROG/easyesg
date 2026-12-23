import type { RuleRevision } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROMANIAN } from '~/test/romanian-format';
import { WINDOW_EFFECT, comparedRevision, nextFactors, revisionsByStart, shownRevision, windowEffect } from './factor-revision';

const revision = (input: { readonly revision: number; readonly from: string | null; readonly to: string | null }): RuleRevision => ({
  revision: input.revision,
  validFrom: input.from,
  validTo: input.to,
  publishedAt: 1,
  revertsTo: null,
  payload: { label: `${input.revision}`, sources: [{ key: 'coal', ghgScope: 'scope_1', emissionFactor: '0.3', units: {}, reference: 'r' }] },
});
const FIRST = revision({ revision: 1, from: null, to: '2027-01-01' });
const NEXT = revision({ revision: 2, from: '2027-01-01', to: null });
const effect = (window: { readonly validFrom: string; readonly validTo: string }, revisions = [FIRST, NEXT]) =>
  windowEffect({ revisions, window });

describe('what publishing a factor revision will do', () => {
  it('replaces the revision of the same periods', () => {
    expect(effect({ validFrom: '', validTo: '2027-01-01' })).toEqual({ kind: WINDOW_EFFECT.REPLACES, revision: 1 });
    expect(effect({ validFrom: '2027-01-01', validTo: '' })).toEqual({ kind: WINDOW_EFFECT.REPLACES, revision: 2 });
  });

  it('ends an open one where it starts', () => {
    expect(effect({ validFrom: '2028-01-01', validTo: '' })).toEqual({ kind: WINDOW_EFFECT.ENDS, revision: 2, uncoveredFrom: null });
  });

  it('says from which day no revision has factors, where the one ending an open one ends too', () => {
    expect(effect({ validFrom: '2028-01-01', validTo: '2029-01-01' })).toEqual({
      kind: WINDOW_EFFECT.ENDS,
      revision: 2,
      uncoveredFrom: '2029-01-01',
    });
  });

  it('joins where nothing in force applies', () => {
    expect(effect({ validFrom: '2027-01-01', validTo: '' }, [FIRST])).toEqual({ kind: WINDOW_EFFECT.JOINS });
  });

  it('names the first revision it may neither replace nor end', () => {
    expect(effect({ validFrom: '2026-07-01', validTo: '' })).toEqual({ kind: WINDOW_EFFECT.OVERLAPS, revision: 1 });
    expect(effect({ validFrom: '2026-07-01', validTo: '2027-01-01' })).toEqual({ kind: WINDOW_EFFECT.OVERLAPS, revision: 1 });
    expect(effect({ validFrom: '2027-01-01', validTo: '2028-01-01' })).toEqual({ kind: WINDOW_EFFECT.OVERLAPS, revision: 2 });
    expect(effect({ validFrom: '', validTo: '' })).toEqual({ kind: WINDOW_EFFECT.OVERLAPS, revision: 1 });
  });
});

describe('the revision a draft is compared with', () => {
  it('is the one its first period would otherwise use', () => {
    const compared = (validFrom: string) => comparedRevision({ revisions: [NEXT, FIRST], validFrom })?.revision;
    expect(compared('2028-01-01')).toBe(2);
    expect(compared('2027-01-01')).toBe(2);
    expect(compared('2026-01-01')).toBe(1);
    expect(compared('')).toBe(1);
    expect(comparedRevision({ revisions: [NEXT], validFrom: '2020-01-01' })?.revision).toBe(2);
    expect(comparedRevision({ revisions: [], validFrom: '' })).toBeNull();
  });
});

describe('the revision the screen reads', () => {
  const shown = (address: string | undefined, drafted: boolean, revisions = [FIRST, NEXT]) =>
    shownRevision({ set: { scope: 'md', revisions }, address, drafted })?.revision ?? null;

  it('is the one its address names, a draft or none', () => {
    expect(shown('md-1', true)).toBe(1);
    expect(shown('md-1', false)).toBe(1);
  });

  it('is otherwise the draft, or the last published', () => {
    expect(shown(undefined, true)).toBeNull();
    expect(shown(undefined, false)).toBe(2);
    expect(shown('ro-1', false)).toBe(2);
    expect(shown(undefined, false, [])).toBeNull();
  });
});

it('starts a year on from a revision with no end, never where it starts', () => {
  const from = (validFrom: string | null) =>
    nextFactors({ from: revision({ revision: 2, from: validFrom, to: null }), format: ROMANIAN }).header.validFrom;
  expect(from('2027-01-01')).toBe('2028-01-01');
  expect(from('2028-02-29')).toBe('2029-03-01');
  expect(from(null)).toBe('');
});

it('stands the latest periods first', () => {
  expect(revisionsByStart([FIRST, NEXT]).map((each) => each.revision)).toEqual([2, 1]);
});

it('starts the next revision where one ends, with its factors and no label', () => {
  const next = nextFactors({ from: FIRST, format: ROMANIAN });
  expect(next.header).toEqual({ label: '', validFrom: '2027-01-01', validTo: '' });
  expect(next.items.map((item) => item.id)).toEqual(['coal']);
});
