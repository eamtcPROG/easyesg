import {
  RELATIONSHIP_STATE,
  type AdvisorRosterEntry,
  type RelationshipState,
} from '@easyesg/contracts';
import { DEFAULT_PAGE_SIZE, toPageSize, type IndexPage, type PageSize } from '@easyesg/ui';
import { matchesSearch } from '@/lib/search-match';

/**
 * S-40's read model (task 118.1; UC-199, UC-200, UC-205; `design_spec.md` S-40) — the firm's clients in all six states,
 * filtered, searched and paged in the address (UX-4).
 *
 * **Pure, with no `server-only`**, `reports.ts`'s split: the facet, the search and the page arithmetic are rules over
 * data the section fetched, so each is a unit spec. **The order is the api's** — client name A to Z, newest first within
 * one (`GET /advisor/roster`) — which is S-40's one default sort, so nothing here re-sorts it.
 */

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

export type RosterPage = IndexPage<AdvisorRosterEntry>;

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

export const applyRosterView = (input: {
  readonly entries: readonly AdvisorRosterEntry[];
  readonly view: RosterView;
}): RosterPage => {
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

/**
 * What a row offers (S-40): *enter* on an active entry; the ⋯ menu's one act — UC-200's, which ends the relationship
 * either way (FR-194 beh. 4) — named *end engagement* on an active entry and *withdraw request* on a pending one.
 * Declined, revoked, expired and ended entries are records and offer neither (182/146).
 */
export const ROSTER_ENDING = { END: 'end', WITHDRAW: 'withdraw' } as const;

export type RosterEnding = (typeof ROSTER_ENDING)[keyof typeof ROSTER_ENDING];

export interface RosterRowActions {
  readonly enter: boolean;
  readonly ending: RosterEnding | null;
}

export const rosterRowActions = (state: RelationshipState): RosterRowActions => {
  if (state === RELATIONSHIP_STATE.ACTIVE) return { enter: true, ending: ROSTER_ENDING.END };
  if (state === RELATIONSHIP_STATE.PENDING) return { enter: false, ending: ROSTER_ENDING.WITHDRAW };
  return { enter: false, ending: null };
};
