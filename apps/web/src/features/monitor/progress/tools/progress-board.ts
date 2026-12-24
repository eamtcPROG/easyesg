import { PROGRESS_STATE, type ProgressEntry, type ProgressState } from '@easyesg/contracts';
import { DEFAULT_PAGE_SIZE, STATUS_MEANING, toPageSize, type IndexPage, type PageSize, type StatusMeaning } from '@easyesg/ui';
import { matchesSearch } from '@/lib/search-match';

/**
 * S-47's read model (task 250.1; FR-223; `design_spec.md` §5.1's S-47 row): the state facet, the search over the client's
 * name and the page, held in the address (UX-4), and whether a row's report may be opened. **Pure, with no
 * `server-only`**, so each rule is a unit spec. **The order is the api's** — soonest due first, then client A to Z
 * (`GET /monitor/progress`) — so nothing here re-sorts, and the counts are the api's too, over every row the reader may
 * see (`architecture.md` §12.5.6's task-250 row (2)).
 */

/** The state facet: any, or one of the board's five places. */
export const STATE_FILTER_ANY = 'any' as const;

export type StateFilter = typeof STATE_FILTER_ANY | ProgressState;

/** The facet's choices in the board's own order, *any* first. */
export const STATE_FILTERS: readonly StateFilter[] = [STATE_FILTER_ANY, ...Object.values(PROGRESS_STATE)];

/** The five states in the order the counts above the list name them. */
export const PROGRESS_STATES: readonly ProgressState[] = Object.values(PROGRESS_STATE);

export interface ProgressView {
  readonly state: StateFilter;
  /** §4.7's search over the client's name, `?q=`, `''` for none. */
  readonly q: string;
  readonly page: number;
  readonly pageSize: PageSize;
}

export const DEFAULT_PROGRESS_VIEW: ProgressView = {
  state: STATE_FILTER_ANY,
  q: '',
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
};

/** The view held in the address. Untrusted like every parameter: an unknown state reads as none. */
export const readProgressView = (params: Record<string, string | string[] | undefined>): ProgressView => {
  const single = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const page = Number.parseInt(single('page') ?? '', 10);
  return {
    state: STATE_FILTERS.find((filter) => filter === single('state')) ?? DEFAULT_PROGRESS_VIEW.state,
    q: single('q')?.trim() ?? '',
    page: Number.isFinite(page) && page > 0 ? page : DEFAULT_PROGRESS_VIEW.page,
    pageSize: toPageSize(single('onpage')),
  };
};

/** The query string for a view, omitting whatever equals the default, so the bare path is the default view. */
export const progressViewQuery = (view: ProgressView): string => {
  const params = new URLSearchParams();
  if (view.state !== DEFAULT_PROGRESS_VIEW.state) params.set('state', view.state);
  if (view.q !== '') params.set('q', view.q);
  if (view.page !== DEFAULT_PROGRESS_VIEW.page) params.set('page', String(view.page));
  if (view.pageSize !== DEFAULT_PROGRESS_VIEW.pageSize) params.set('onpage', String(view.pageSize));
  return params.toString();
};

export const applyProgressView = (input: {
  readonly entries: readonly ProgressEntry[];
  readonly view: ProgressView;
}): IndexPage<ProgressEntry> => {
  const { entries, view } = input;
  const matched = entries.filter(
    (entry) =>
      matchesSearch({ term: view.q, fields: [entry.request.clientName] }) &&
      (view.state === STATE_FILTER_ANY || entry.state === view.state),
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
 * Whether a row's report can be opened (FR-225): once the company has named one. *Awaiting an answer* names none, so the
 * entry would land on nothing of this request's.
 */
export const mayOpenReport = (entry: ProgressEntry): boolean => entry.request.namedAt !== null;

/**
 * What each state means: an answer still to come is *waiting*, a report under way *attention*, a filed one *done*, a due
 * date passed a *problem*, and a report named but not begun *inactive* — the words carry the state, the colour repeats it.
 */
export const STATE_MEANING: Readonly<Record<ProgressState, StatusMeaning>> = {
  [PROGRESS_STATE.AWAITING_ANSWER]: STATUS_MEANING.WAITING,
  [PROGRESS_STATE.NOT_STARTED]: STATUS_MEANING.INACTIVE,
  [PROGRESS_STATE.IN_PROGRESS]: STATUS_MEANING.ATTENTION,
  [PROGRESS_STATE.FILED]: STATUS_MEANING.DONE,
  [PROGRESS_STATE.OVERDUE]: STATUS_MEANING.PROBLEM,
};

/** The board's workbook, through the token-attaching pass-through (task 250.3; FR-227). */
export const PROGRESS_EXPORT_PATH = '/api/v1/monitor/progress/export';
export const PROGRESS_EXPORT_NAME = 'easyesg-portfolio-progress.xlsx';
