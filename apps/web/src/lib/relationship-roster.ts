import { RELATIONSHIP_STATE, type RelationshipState } from '@easyesg/contracts';
import { DEFAULT_PAGE_SIZE, toPageSize, type IndexPage, type PageSize } from '@easyesg/ui';
import { matchesSearch } from '@/lib/search-match';

/**
 * A relationship roster's view (tasks 118.1, 245.3): the state facet, the search over the client's name and the page,
 * held in the address (UX-4) — S-40's, and since task 245.3 S-44's too, the second reader that moved it here out of
 * `features/advisor/roster/tools/`. Both list the six relationship states of 182/140 in the api's order, client name A
 * to Z, so nothing here re-sorts.
 *
 * **Pure, with no `server-only`**: rules over data a section fetched, each a unit spec (`relationship-roster.spec.ts`).
 * What a row offers stays with each roster, since the two differ in it.
 */

/** What a row needs for the facet and the search: its client's name, absent on an advisor's legacy row, and its state. */
export interface RosterEntryShape {
  readonly clientName: string | null;
  readonly state: RelationshipState;
}

/** The facet's "no filter" member, a real value because the address has to be able to say it. */
export const ROSTER_FILTER_ANY = 'any';

/** The state facet: any, then the six states in the order S-40 lists them. */
export const ROSTER_STATE_FILTERS = [
  ROSTER_FILTER_ANY,
  RELATIONSHIP_STATE.PENDING,
  RELATIONSHIP_STATE.ACTIVE,
  RELATIONSHIP_STATE.REVOKED,
  RELATIONSHIP_STATE.EXPIRED,
  RELATIONSHIP_STATE.DECLINED,
  RELATIONSHIP_STATE.ENDED,
] as const;

export type RosterStateFilter = (typeof ROSTER_STATE_FILTERS)[number];

export interface RosterView {
  readonly state: RosterStateFilter;
  /** §4.7's search over the client's name, `?q=`, `''` for none. */
  readonly q: string;
  readonly page: number;
  readonly pageSize: PageSize;
}

export const DEFAULT_ROSTER_VIEW: RosterView = { state: ROSTER_FILTER_ANY, q: '', page: 1, pageSize: DEFAULT_PAGE_SIZE };

const oneOf = <T extends string>(values: readonly T[], value: string | undefined): T | undefined =>
  values.find((candidate) => candidate === value);

/** The view held in the address (UX-4). */
export const readRosterView = (params: Record<string, string | string[] | undefined>): RosterView => {
  const single = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const page = Number.parseInt(single('page') ?? '', 10);
  return {
    state: oneOf(ROSTER_STATE_FILTERS, single('state')) ?? DEFAULT_ROSTER_VIEW.state,
    q: single('q')?.trim() ?? '',
    page: Number.isFinite(page) && page > 0 ? page : DEFAULT_ROSTER_VIEW.page,
    pageSize: toPageSize(single('onpage')),
  };
};

/** The query string for a view, omitting whatever equals the default, so the bare path is the default view. */
export const rosterViewQuery = (view: RosterView): string => {
  const params = new URLSearchParams();
  if (view.state !== DEFAULT_ROSTER_VIEW.state) params.set('state', view.state);
  if (view.q !== '') params.set('q', view.q);
  if (view.page !== DEFAULT_ROSTER_VIEW.page) params.set('page', String(view.page));
  if (view.pageSize !== DEFAULT_ROSTER_VIEW.pageSize) params.set('onpage', String(view.pageSize));
  return params.toString();
};

export const applyRosterView = <T extends RosterEntryShape>(input: {
  readonly entries: readonly T[];
  readonly view: RosterView;
}): IndexPage<T> => {
  const { entries, view } = input;
  const matched = entries.filter(
    (entry) =>
      matchesSearch({ term: view.q, fields: [entry.clientName ?? ''] }) &&
      (view.state === ROSTER_FILTER_ANY || entry.state === view.state),
  );
  const pages = Math.max(1, Math.ceil(matched.length / view.pageSize));
  const page = Math.min(view.page, pages);
  const from = (page - 1) * view.pageSize;
  return {
    rows: matched.slice(from, from + view.pageSize),
    matched: matched.length,
    total: entries.length,
    page,
    pageSize: view.pageSize,
  };
};
