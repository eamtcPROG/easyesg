/**
 * The two views beneath A-06's figures (task 294; `design_spec.md` §4.7): the funnel, which is the screen's own
 * address, and the rule firings.
 */
export const METRICS_VIEW = {
  FUNNEL: 'funnel',
  RULES: 'rules',
} as const;

export type MetricsView = (typeof METRICS_VIEW)[keyof typeof METRICS_VIEW];

/**
 * What A-06 reads by (task 69; UX-4; `design_spec.md` §5's A-06 row): the period's two days and the three segment
 * filters, each in the URL, each absent until chosen — absent meaning the api's default, the rolling 90 days ending
 * today, and no narrowing.
 */
export interface MetricsFilters {
  /** `YYYY-MM-DD`, in Chișinău; with `to`, or neither. */
  readonly from?: string;
  readonly to?: string;
  readonly plan?: string;
  readonly locale?: string;
  readonly legalForm?: string;
}

/**
 * The whole address: the filters and which view is open. **The view is no part of the read** — one answer holds both,
 * and each read of it is recorded, so a tab must not ask for it again.
 */
export interface MetricsSearch extends MetricsFilters {
  /** Absent is the funnel — a default is never written. */
  readonly view?: typeof METRICS_VIEW.RULES;
}

/** The filter fields' value for *every*, which is no narrowing. */
export const ANY_SEGMENT = '';

const CALENDAR_DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/u;
const KEY = /^[a-z][a-z0-9_]{0,63}$/u;

const day = (value: unknown): string | undefined =>
  typeof value === 'string' && CALENDAR_DAY.test(value) ? value : undefined;
const key = (value: unknown): string | undefined => (typeof value === 'string' && KEY.test(value) ? value : undefined);

/** Only what is well formed survives, and a period only whole: one end alone reads as none. */
export const metricsFiltersOf = (search: { readonly [name in keyof MetricsFilters]?: unknown }): MetricsFilters => {
  const from = day(search.from);
  const to = day(search.to);
  const plan = key(search.plan);
  const locale = key(search.locale);
  const legalForm = key(search.legalForm);
  return {
    ...(from === undefined || to === undefined ? {} : { from, to }),
    ...(plan === undefined ? {} : { plan }),
    ...(locale === undefined ? {} : { locale }),
    ...(legalForm === undefined ? {} : { legalForm }),
  };
};

/** What the router hands `validateSearch`, narrowed. */
export const readMetricsSearch = (search: Record<string, unknown>): MetricsSearch => ({
  ...(search.view === METRICS_VIEW.RULES ? { view: METRICS_VIEW.RULES } : {}),
  ...metricsFiltersOf(search),
});

export const metricsViewOf = (search: MetricsSearch): MetricsView => search.view ?? METRICS_VIEW.FUNNEL;

/** The other view over the same figures: the period and the segment stay, which are the whole screen's. */
export const withMetricsView = (search: MetricsSearch, view: MetricsView): MetricsSearch =>
  readMetricsSearch({ ...search, view });

/** New filters, and none, leave the open view as it was. */
export const withMetricsFilters = (search: MetricsSearch, filters: MetricsFilters): MetricsSearch =>
  withMetricsView(filters, metricsViewOf(search));

/** The filter row's submission: an empty field is no narrowing, and a period needs both days. */
export const metricsFiltersFromForm = (data: FormData): MetricsFilters => {
  const field = (name: string): string => {
    const value = data.get(name);
    return typeof value === 'string' ? value.trim() : ANY_SEGMENT;
  };
  return metricsFiltersOf({
    from: field('from'),
    to: field('to'),
    plan: field('plan'),
    locale: field('locale'),
    legalForm: field('legalForm'),
  });
};

export const metricsIsFiltered = (filters: MetricsFilters): boolean => Object.keys(metricsFiltersOf(filters)).length > 0;

/** The query string the api reads, the same five names. */
export const metricsQueryString = (filters: MetricsFilters): string => {
  const params = new URLSearchParams(
    Object.entries(metricsFiltersOf(filters)).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
  const query = params.toString();
  return query === '' ? '' : `?${query}`;
};
