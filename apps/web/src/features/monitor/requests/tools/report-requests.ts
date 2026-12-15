import {
  RELATIONSHIP_STATE,
  type AskForReportRequest,
  type MonitorRelationship,
  type ReportRequest,
  type ReportScope,
  type ReportTermsRequest,
} from '@easyesg/contracts';
import { DEFAULT_PAGE_SIZE, toPageSize, type IndexPage, type PageSize } from '@easyesg/ui';
import { matchesSearch } from '@/lib/search-match';

/**
 * S-46's read model (task 247.2; FR-221; `design_spec.md` §5.1's S-46 row): the answer facet, the search over the
 * client's name and the page, held in the address (UX-4); which clients an ask may name; what an ask or a change sends;
 * and the dialogue the address names. **Pure, with no `server-only`**, so each rule is a unit spec. **The order is the
 * api's** — soonest due first, then client A to Z (`GET /monitor/requests`) — so nothing here re-sorts.
 */

/** The answer facet: any, a request the company has not answered, or one it named a report for. */
export const ANSWER_FILTER = { ANY: 'any', AWAITING: 'awaiting', NAMED: 'named' } as const;

export type AnswerFilter = (typeof ANSWER_FILTER)[keyof typeof ANSWER_FILTER];

export const ANSWER_FILTERS: readonly AnswerFilter[] = Object.values(ANSWER_FILTER);

export interface RequestsView {
  readonly answer: AnswerFilter;
  /** §4.7's search over the client's name, `?q=`, `''` for none. */
  readonly q: string;
  readonly page: number;
  readonly pageSize: PageSize;
}

export const DEFAULT_REQUESTS_VIEW: RequestsView = {
  answer: ANSWER_FILTER.ANY,
  q: '',
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
};

export type RequestsPage = IndexPage<ReportRequest>;

/** The view held in the address. Untrusted like every parameter: an unknown facet reads as none. */
export const readRequestsView = (params: Record<string, string | string[] | undefined>): RequestsView => {
  const single = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const page = Number.parseInt(single('page') ?? '', 10);
  return {
    answer: ANSWER_FILTERS.find((filter) => filter === single('answer')) ?? DEFAULT_REQUESTS_VIEW.answer,
    q: single('q')?.trim() ?? '',
    page: Number.isFinite(page) && page > 0 ? page : DEFAULT_REQUESTS_VIEW.page,
    pageSize: toPageSize(single('onpage')),
  };
};

/** The query string for a view, omitting whatever equals the default, so the bare path is the default view. */
export const requestsViewQuery = (view: RequestsView): string => {
  const params = new URLSearchParams();
  if (view.answer !== DEFAULT_REQUESTS_VIEW.answer) params.set('answer', view.answer);
  if (view.q !== '') params.set('q', view.q);
  if (view.page !== DEFAULT_REQUESTS_VIEW.page) params.set('page', String(view.page));
  if (view.pageSize !== DEFAULT_REQUESTS_VIEW.pageSize) params.set('onpage', String(view.pageSize));
  return params.toString();
};

/** Whether the company has named a report in answer — all S-46 says of the report (§12.5.6's task-247 row (e)). */
export const isAnswered = (request: ReportRequest): boolean => request.namedAt !== null;

export const applyRequestsView = (input: {
  readonly requests: readonly ReportRequest[];
  readonly view: RequestsView;
}): RequestsPage => {
  const { requests, view } = input;
  const matched = requests.filter(
    (request) =>
      matchesSearch({ term: view.q, fields: [request.clientName] }) &&
      (view.answer === ANSWER_FILTER.ANY || (view.answer === ANSWER_FILTER.NAMED) === isAnswered(request)),
  );
  const pages = Math.max(1, Math.ceil(matched.length / view.pageSize));
  const page = Math.min(view.page, pages);
  const from = (page - 1) * view.pageSize;
  return {
    rows: matched.slice(from, from + view.pageSize),
    matched: matched.length,
    total: requests.length,
    page,
    pageSize: view.pageSize,
  };
};

/** A client an ask may name: one whose access is granted — the only relationship a request is asked of (row (c)). */
export interface AskableClient {
  readonly relationshipId: string;
  readonly name: string;
}

/**
 * The clients an ask offers, in the roster's order: granted access alone. A pending request, a decline, an ending or an
 * expiry names nothing that could be asked, and the api would refuse it 409.
 */
export const askableClients = (clients: readonly MonitorRelationship[]): readonly AskableClient[] =>
  clients
    .filter((client) => client.state === RELATIONSHIP_STATE.ACTIVE)
    .map((client) => ({ relationshipId: client.id, name: client.clientName }));

/** A scope not chosen yet — the select's empty value, which no request carries. */
export const NO_SCOPE = '' as const;

/** The dialogue's fields as typed: the year as text until it is read, the due date a calendar day. */
export interface TermsFields {
  readonly fiscalYear: string;
  readonly scope: ReportScope | typeof NO_SCOPE;
  readonly dueDate: string;
}

/**
 * The one form the ask and the change both are: the terms, and for the ask each offered client by relationship, ticked
 * or not — empty in a change, which is about one request already.
 */
export interface RequestFormFields extends TermsFields {
  readonly chosen: Readonly<Record<string, boolean>>;
}

/** A year as typed, or none — four digits and nothing else, which the api's bounds then judge. */
export const typedYear = (value: string): number | null => (/^\d{4}$/u.test(value.trim()) ? Number(value.trim()) : null);

/**
 * What a change sends: the year, the scope and the due date, the day alone — **the api records it in Chișinău**
 * (§12.5.6's task-247 row (3)), so the browser's zone is not consulted. `null` where the fields do not yet say all three,
 * which the form's own rules refuse before anything is sent.
 */
export const termsRequest = (fields: TermsFields): ReportTermsRequest | null => {
  const fiscalYear = typedYear(fields.fiscalYear);
  if (fiscalYear === null || fields.scope === NO_SCOPE || fields.dueDate === '') return null;
  return { fiscalYear, scope: fields.scope, dueDate: fields.dueDate };
};

/**
 * What an ask sends: the terms, and the relationships of the clients ticked, in the order they were offered. `null`
 * where the terms are incomplete or no client is ticked.
 */
export const askRequest = (input: {
  readonly fields: TermsFields;
  readonly clients: readonly AskableClient[];
  readonly chosen: Readonly<Record<string, boolean>>;
}): AskForReportRequest | null => {
  const terms = termsRequest(input.fields);
  const relationshipIds = input.clients
    .filter((client) => input.chosen[client.relationshipId] === true)
    .map((client) => client.relationshipId);
  return terms === null || relationshipIds.length === 0 ? null : { ...terms, relationshipIds };
};

/** The fields a change opens with: the request as it stands. */
export const fieldsOf = (request: ReportRequest): TermsFields => ({
  fiscalYear: String(request.fiscalYear),
  scope: request.scope,
  dueDate: request.dueDate.date,
});

/**
 * S-46's dialogues in the address (`design_spec.md` S-46, composed 7 Dec 2026): `?panel=ask` the ask, and
 * `?panel=change|withdraw&request=<id>` a change of one request or its withdrawal — so a reload or a pasted link reopens
 * any (UX-4), S-16's spelling. The browser opens and closes them without a request: nothing the server reads changes.
 */
export const REQUEST_PANEL_PARAM = 'panel';
export const REQUEST_ID_PARAM = 'request';

export const REQUEST_PANEL = { ASK: 'ask', CHANGE: 'change', WITHDRAW: 'withdraw' } as const;

export type RequestPanel = (typeof REQUEST_PANEL)[keyof typeof REQUEST_PANEL];

const REQUEST_PANELS: readonly string[] = Object.values(REQUEST_PANEL);

/** The dialogue the address names, or none. */
export const readRequestPanel = (params: Pick<URLSearchParams, 'get'>): RequestPanel | null => {
  const value = params.get(REQUEST_PANEL_PARAM);
  return value !== null && REQUEST_PANELS.includes(value) ? (value as RequestPanel) : null;
};

/** The request a change or a withdrawal is about, or none — and none beside the ask, which is about no one request. */
export const readPanelRequest = (params: Pick<URLSearchParams, 'get'>): string | null => {
  const panel = readRequestPanel(params);
  if (panel === null || panel === REQUEST_PANEL.ASK) return null;
  const request = params.get(REQUEST_ID_PARAM);
  return request === null || request === '' ? null : request;
};

/** The address with a dialogue opened or closed, the view kept; `request` travels with a change or a withdrawal alone. */
export const requestPanelHref = (input: {
  readonly pathname: string;
  readonly search: string;
  readonly panel: RequestPanel | null;
  readonly request?: string | null;
}): string => {
  const params = new URLSearchParams(input.search);
  if (input.panel === null) params.delete(REQUEST_PANEL_PARAM);
  else params.set(REQUEST_PANEL_PARAM, input.panel);
  const request = input.panel === null || input.panel === REQUEST_PANEL.ASK ? null : (input.request ?? null);
  if (request === null) params.delete(REQUEST_ID_PARAM);
  else params.set(REQUEST_ID_PARAM, request);
  const query = params.toString();
  return query ? `${input.pathname}?${query}` : input.pathname;
};
