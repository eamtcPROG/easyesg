import { describe, expect, it } from 'vitest';
import {
  TAXONOMY_VIEW,
  diffLocaleOf,
  openPair,
  readTaxonomySearch,
  taxonomyViewOf,
  withTaxonomyView,
} from './taxonomy-search';

const PAIR = { from: '2026-02-01', to: '2026-05-01' } as const;

describe('A-04’s address (task 67.6)', () => {
  it('keeps a well-formed pair that moves forward, and a known locale', () => {
    expect(readTaxonomySearch({ view: 'mapping', ...PAIR, locale: 'en' })).toEqual({
      view: 'mapping',
      ...PAIR,
      locale: 'en',
    });
  });

  it('reads a malformed or backward pair, or an unknown locale, as no choice', () => {
    expect(readTaxonomySearch({ view: 'mapping', from: '2026-05-01', to: '2026-02-01' })).toEqual({ view: 'mapping' });
    expect(readTaxonomySearch({ view: 'mapping', from: 'x', to: '2026-02-01', locale: 'de' })).toEqual({
      view: 'mapping',
    });
  });

  it('opens on the versions, whose view is never written and which hold neither a pair nor a locale (task 294)', () => {
    expect(readTaxonomySearch({ ...PAIR, locale: 'en' })).toEqual({});
    expect(readTaxonomySearch({ view: 'versions' })).toEqual({});
    expect(readTaxonomySearch({ view: 'drafts' })).toEqual({});
    expect(taxonomyViewOf({})).toBe('versions');
    expect(taxonomyViewOf({ view: 'runs' })).toBe('runs');
  });

  it('keeps the open pair between the mapping and the runs, and the diff’s locale in neither move', () => {
    const mapping = { view: 'mapping' as const, ...PAIR, locale: 'en' as const };
    expect(withTaxonomyView(mapping, TAXONOMY_VIEW.RUNS)).toEqual({ view: 'runs', ...PAIR });
    expect(withTaxonomyView({ view: 'runs', ...PAIR }, TAXONOMY_VIEW.MAPPING)).toEqual({ view: 'mapping', ...PAIR });
    expect(withTaxonomyView(mapping, TAXONOMY_VIEW.VERSIONS)).toEqual({});
    expect(readTaxonomySearch({ view: 'runs', ...PAIR, locale: 'en' })).toEqual({ view: 'runs', ...PAIR });
  });

  it('opens the address’s pair, or the latest two versions, or none', () => {
    expect(openPair({ search: PAIR, versions: [] })).toEqual(PAIR);
    expect(openPair({ search: {}, versions: ['2026-05-01', '2025-01-01', '2026-02-01'] })).toEqual(PAIR);
    expect(openPair({ search: {}, versions: ['2026-05-01'] })).toBeNull();
    expect(diffLocaleOf({})).toBe('ro');
  });
});
