/**
 * A-06's address (task 69; UX-4; `design_spec.md` §5's A-06 row): the period's two days and the three segment filters,
 * each in the URL, each absent until chosen — absent meaning the api's default, the rolling 90 days ending today, and
 * no narrowing.
 */
export interface MetricsSearch {
  /** `YYYY-MM-DD`, in Chișinău; with `to`, or neither. */
  readonly from?: string;
  readonly to?: string;
  readonly plan?: string;
  readonly locale?: string;
  readonly legalForm?: string;
}

/** The filter fields' value for *every*, which is no narrowing. */
export const ANY_SEGMENT = '';

const CALENDAR_DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/u;
const KEY = /^[a-z][a-z0-9_]{0,63}$/u;

const day = (value: unknown): string | undefined =>
  typeof value === 'string' && CALENDAR_DAY.test(value) ? value : undefined;
const key = (value: unknown): string | undefined => (typeof value === 'string' && KEY.test(value) ? value : undefined);

/** Only what is well formed survives, and a period only whole: one end alone reads as none. */
export const readMetricsSearch = (search: Record<string, unknown>): MetricsSearch => {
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

/** The filter row's submission as an address: an empty field is no narrowing, and a period needs both days. */
export const metricsSearchFromForm = (data: FormData): MetricsSearch => {
  const field = (name: string): string => {
    const value = data.get(name);
    return typeof value === 'string' ? value.trim() : ANY_SEGMENT;
  };
  return readMetricsSearch({
    from: field('from'),
    to: field('to'),
    plan: field('plan'),
    locale: field('locale'),
    legalForm: field('legalForm'),
  });
};

export const metricsIsFiltered = (search: MetricsSearch): boolean => Object.keys(search).length > 0;

/** The query string the api reads, the same five names. */
export const metricsQueryString = (search: MetricsSearch): string => {
  const params = new URLSearchParams(
    Object.entries(search).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
  const query = params.toString();
  return query === '' ? '' : `?${query}`;
};
