import { RELATIONSHIP_STATE, type RelationshipState } from '@easyesg/contracts';
import { searchFolded } from '@easyesg/i18n';
import {
  DEFAULT_PAGE_SIZE,
  STATUS_MEANING,
  toPageSize,
  type IndexPage,
  type PageSize,
  type StatusMeaning,
} from '@easyesg/ui';
import { matchesSearch } from '@/lib/search-match';

/**
 * A relationship roster's view (tasks 118.1, 245.3): the state facet, the search over the client's name and the page,
 * held in the address (UX-4) — S-40's, and since task 245.3 S-44's too, the second reader that moved it here out of
 * `features/advisor/roster/tools/`. Both list the six relationship states of 182/140 in the api's order, client name A
 * to Z, so nothing here re-sorts.
 *
 * **Pure, with no `server-only`**: rules over data a section fetched, each a unit spec (`relationship-roster.spec.ts`).
 * What a row offers stays with each roster, since the two differ in it; whether a closed entry may be asked again does
 * not differ, and is here (task 293).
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

/**
 * What each state means, as the pill's colour (task 293; `design_spec.md` §11.5): an answer still to come is *waiting*,
 * access in force *done*, and every ending *inactive* — a decline and a revocation are over, not something to put right.
 */
export const RELATIONSHIP_STATE_MEANING: Readonly<Record<RelationshipState, StatusMeaning>> = {
  [RELATIONSHIP_STATE.PENDING]: STATUS_MEANING.WAITING,
  [RELATIONSHIP_STATE.ACTIVE]: STATUS_MEANING.DONE,
  [RELATIONSHIP_STATE.REVOKED]: STATUS_MEANING.INACTIVE,
  [RELATIONSHIP_STATE.EXPIRED]: STATUS_MEANING.INACTIVE,
  [RELATIONSHIP_STATE.DECLINED]: STATUS_MEANING.INACTIVE,
  [RELATIONSHIP_STATE.ENDED]: STATUS_MEANING.INACTIVE,
};

/** An entry that is over: neither waiting for an answer nor in force. */
export const isClosed = (state: RelationshipState): boolean =>
  state !== RELATIONSHIP_STATE.PENDING && state !== RELATIONSHIP_STATE.ACTIVE;

/** What *ask again* needs of an entry: whom it is with, by its organization or, before one exists, by its name. */
interface AskableEntry extends RosterEntryShape {
  /** Null while a monitor's request waits for a company that is not on easyESG yet. */
  readonly clientOrganizationId: string | null;
}

// A company's name as the api compares it, folded; Romanian because the names are.
const foldedName = (entry: RosterEntryShape): string => searchFolded({ text: entry.clientName ?? '', locale: 'ro' });

/**
 * The closed entries whose client may be asked again (task 293; `design_spec.md` S-40, S-44; FR-192, FR-215) — those
 * whose client has **no waiting or granted entry**, which the api would refuse as already open. Their ids.
 *
 * **A client is its organization where both entries name one, and its name otherwise**: a monitor's request to a company
 * not yet on easyESG names none, and its withdrawn record and a new request share only the name typed.
 */
export const askableAgain = <T extends AskableEntry & { readonly id: string }>(
  entries: readonly T[],
): ReadonlySet<string> => {
  const live = entries.filter((entry) => !isClosed(entry.state));
  const organizations = new Set(live.map((entry) => entry.clientOrganizationId));
  const names = new Set(live.map(foldedName));
  const unregistered = new Set(live.filter((entry) => entry.clientOrganizationId === null).map(foldedName));

  const hasLiveEntry = (entry: T): boolean =>
    entry.clientOrganizationId === null
      ? names.has(foldedName(entry))
      : organizations.has(entry.clientOrganizationId) || unregistered.has(foldedName(entry));

  return new Set(entries.filter((entry) => isClosed(entry.state) && !hasLiveEntry(entry)).map((entry) => entry.id));
};
