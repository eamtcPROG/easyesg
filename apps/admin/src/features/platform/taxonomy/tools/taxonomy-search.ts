import { isLocale, SOURCE_LOCALE, type Locale } from '@easyesg/i18n';

/**
 * A-04's three views (task 294; `design_spec.md` §4.7): the versions and their adoption, which are the screen's own
 * address; a pair's mapping; and what still stands on older versions, with the runs that move it.
 */
export const TAXONOMY_VIEW = {
  VERSIONS: 'versions',
  MAPPING: 'mapping',
  RUNS: 'runs',
} as const;

export type TaxonomyView = (typeof TAXONOMY_VIEW)[keyof typeof TAXONOMY_VIEW];

/**
 * A-04's addressable state (UX-4; task 67.6): the view, the pair that is open, and the label diff's locale. Read
 * leniently — a malformed value is no choice, and the screen picks the pair it would show first.
 *
 * **The pair is two views'** — the one whose mapping is open is the one a run starts over — so it is kept between them;
 * the versions hold none, and the locale is the mapping view's alone.
 */
export interface TaxonomySearch {
  /** Absent is the versions — a default is never written. */
  readonly view?: Exclude<TaxonomyView, typeof TAXONOMY_VIEW.VERSIONS>;
  readonly from?: string;
  readonly to?: string;
  readonly locale?: Locale;
}

const VERSION = /^\d{4}-\d{2}-\d{2}$/u;

export function readTaxonomySearch(raw: Record<string, unknown>): TaxonomySearch {
  const version = (value: unknown) => (typeof value === 'string' && VERSION.test(value) ? value : undefined);
  if (raw.view !== TAXONOMY_VIEW.MAPPING && raw.view !== TAXONOMY_VIEW.RUNS) return {};
  const from = version(raw.from);
  const to = version(raw.to);
  const locale =
    raw.view === TAXONOMY_VIEW.MAPPING && typeof raw.locale === 'string' && isLocale(raw.locale) ? raw.locale : undefined;
  return {
    view: raw.view,
    ...(from === undefined || to === undefined || from >= to ? {} : { from, to }),
    ...(locale === undefined ? {} : { locale }),
  };
}

export const taxonomyViewOf = (search: TaxonomySearch): TaxonomyView => search.view ?? TAXONOMY_VIEW.VERSIONS;

/** Another view opens as it first stands, but for the pair, where both have one. */
export const withTaxonomyView = (search: TaxonomySearch, view: TaxonomyView): TaxonomySearch =>
  readTaxonomySearch({ view, from: search.from, to: search.to });

/** The pair to open: the address's, or the latest two registered versions, or none while fewer than two exist. */
export function openPair(input: {
  readonly search: TaxonomySearch;
  readonly versions: readonly string[];
}): { readonly from: string; readonly to: string } | null {
  if (input.search.from !== undefined && input.search.to !== undefined) return { from: input.search.from, to: input.search.to };
  const sorted = [...input.versions].sort();
  return sorted.length < 2 ? null : { from: sorted[sorted.length - 2], to: sorted[sorted.length - 1] };
}

export const diffLocaleOf = (search: TaxonomySearch): Locale => search.locale ?? SOURCE_LOCALE;
