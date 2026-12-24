import { DEFAULT_PAGE_SIZE, readPageSize, type PageSize } from '@easyesg/ui';

/**
 * A-07's two views (task 294; `design_spec.md` §4.7): the access — the request being written, what runs, the grants
 * given with a request and the reports under one — which is the screen's own address, and the log.
 */
export const SUPPORT_ACCESS_VIEW = {
  ACCESS: 'access',
  LOG: 'log',
} as const;

export type SupportAccessView = (typeof SUPPORT_ACCESS_VIEW)[keyof typeof SUPPORT_ACCESS_VIEW];

/**
 * A-07's addressable state (task 67.9; UX-4): the view, the organization a request is being written for, the grant being
 * read with the report and module open under it, the log's open entry, and the log's page and page size — each in
 * the URL, so a link pasted into a support ticket reopens what the operator was looking at.
 *
 * **Each view holds what is its own and nothing of the other's**, and an address naming a log entry is the log's: the
 * links pasted into tickets before the screen had views still open what they named.
 *
 * **Opening one thing closes what it replaces**: a request form and a grant's reports are one panel, a module
 * belongs to the report it was opened from, and the log's open entry belongs to the page it was opened from. The
 * `with…` functions below are where that is decided, once.
 */

export interface SupportAccessSearch {
  /** Absent is the access — a default is never written. */
  readonly view?: typeof SUPPORT_ACCESS_VIEW.LOG;
  /** The organization the request form is for — A-02's exit. */
  readonly organization?: string;
  /** The running grant whose reports are open. */
  readonly request?: string;
  /** The report open under that grant. */
  readonly report?: string;
  /** The module open in that report. */
  readonly module?: string;
  /** The log entry whose record is open — found on the log's current page, so it closes when the page moves. */
  readonly entry?: string;
  readonly page?: number;
  /** Log entries per page, one of `lib/pagination.ts`'s sizes; absent is the default (task 170). */
  readonly onpage?: PageSize;
}

/** One page of the log, as the api is asked for it. */
export interface LogView {
  readonly page: number;
  readonly pageSize: PageSize;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
/** A module is a letter and a number — `B3`, `C9` — which is the whole of what this screen may put in a path. */
const MODULE = /^[A-Z]\d{1,2}$/u;

const uuidOf = (value: unknown): string | null => (typeof value === 'string' && UUID.test(value) ? value : null);

const pageOf = (value: unknown): number | null => {
  const page = typeof value === 'number' ? value : typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isInteger(page) && page > 1 ? page : null;
};

/**
 * What the router hands `validateSearch`, narrowed. **A value this screen does not understand is dropped**, and so
 * is anything whose parent is missing — a module without its report, a report without its grant — so a hand-edited
 * address opens the nearest view that makes sense rather than a read that cannot. A default is never written.
 */
export const readSupportAccessSearch = (raw: Record<string, unknown>): SupportAccessSearch => {
  const entry = uuidOf(raw.entry);
  if (raw.view === SUPPORT_ACCESS_VIEW.LOG || entry !== null) {
    const page = pageOf(raw.page);
    return {
      view: SUPPORT_ACCESS_VIEW.LOG,
      ...(entry === null ? {} : { entry }),
      ...(page === null ? {} : { page }),
      ...readPageSize(raw.onpage),
    };
  }

  const request = uuidOf(raw.request);
  const report = request === null ? null : uuidOf(raw.report);
  const module = report !== null && typeof raw.module === 'string' && MODULE.test(raw.module) ? raw.module : null;
  // One panel: a grant being read wins over a request form, since the form can be reopened from A-02.
  const organization = request === null ? uuidOf(raw.organization) : null;

  return {
    ...(organization === null ? {} : { organization }),
    ...(request === null ? {} : { request }),
    ...(report === null ? {} : { report }),
    ...(module === null ? {} : { module }),
  };
};

export const supportAccessViewOf = (search: SupportAccessSearch): SupportAccessView =>
  search.view ?? SUPPORT_ACCESS_VIEW.ACCESS;

/** Another view opens as it first stands: what the one before held stays behind with it. */
export const withSupportAccessView = (view: SupportAccessView): SupportAccessSearch => readSupportAccessSearch({ view });

export const logViewOf = (search: SupportAccessSearch): LogView => ({
  page: search.page ?? 1,
  pageSize: search.onpage ?? DEFAULT_PAGE_SIZE,
});

/**
 * The log's first page, which the in-progress and grant regions read (task 170). **As the log first stands**, so moving
 * between the two views finds the page already read rather than logging a second read of it.
 */
export const FIRST_LOG_PAGE: LogView = logViewOf({});

/** The request form closed — after it was sent, or abandoned. */
export const withoutRequestForm = (search: SupportAccessSearch): SupportAccessSearch =>
  readSupportAccessSearch({ ...search, organization: undefined });

/** A grant's reports opened, or closed with `null`; either way nothing under the previous grant stays open. */
export const withGrant = (search: SupportAccessSearch, requestId: string | null): SupportAccessSearch =>
  readSupportAccessSearch({
    ...search,
    organization: undefined,
    request: requestId ?? undefined,
    report: undefined,
    module: undefined,
  });

export const withReport = (search: SupportAccessSearch, reportId: string | null): SupportAccessSearch =>
  readSupportAccessSearch({ ...search, report: reportId ?? undefined, module: undefined });

export const withModule = (search: SupportAccessSearch, module: string | null): SupportAccessSearch =>
  readSupportAccessSearch({ ...search, module: module ?? undefined });

export const withEntry = (search: SupportAccessSearch, entryId: string | null): SupportAccessSearch =>
  readSupportAccessSearch({ ...search, entry: entryId ?? undefined });

/** A new page closes the open entry, which is looked up on the page being shown and is not on the next one. */
export const withLogPage = (search: SupportAccessSearch, page: number): SupportAccessSearch =>
  readSupportAccessSearch({ ...search, page, entry: undefined });

/** A new page size starts the log from its first page, and closes the entry for the same reason a new page does. */
export const withLogPageSize = (search: SupportAccessSearch, onpage: number): SupportAccessSearch =>
  readSupportAccessSearch({ ...search, onpage, page: undefined, entry: undefined });

/** The api's address for one page of the log. */
export const logApiPath = (view: LogView): string =>
  `/admin/support-access?${new URLSearchParams({ page: String(view.page), onpage: String(view.pageSize) }).toString()}`;

/** A grant, as the api names it in every path under it. */
export interface GrantScope {
  readonly organizationId: string;
  readonly requestId: string;
}

/** The api's address for a read under a grant: the reports, a report's modules, or one module. */
export const grantApiPath = (input: GrantScope & { readonly reportId?: string; readonly module?: string }): string => {
  const base = `/admin/organizations/${encodeURIComponent(input.organizationId)}/support-access/${encodeURIComponent(input.requestId)}`;
  if (input.reportId === undefined) return `${base}/reports`;
  const report = `${base}/reports/${encodeURIComponent(input.reportId)}/modules`;
  return input.module === undefined ? report : `${report}/${encodeURIComponent(input.module)}`;
};
