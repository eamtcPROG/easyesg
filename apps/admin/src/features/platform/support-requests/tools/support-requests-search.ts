import { isSupportRequestStatus, type SupportRequestStatus } from '@easyesg/contracts';
import { DEFAULT_PAGE_SIZE, readPageSize, type PageSize } from '@easyesg/ui';

/**
 * A-22's address (task 239; UX-4): the status the list is narrowed to, the page and its size — every one in the URL, so
 * a view is kept by keeping its address. Absent means every status, the first page and the default size, and a default
 * is never written, so one view has one address.
 */
export interface SupportRequestsSearch {
  readonly status?: SupportRequestStatus;
  readonly page?: number;
  readonly onpage?: PageSize;
}

/** What the api is asked for, every default filled. */
export interface SupportRequestsView {
  readonly status: SupportRequestStatus | null;
  readonly page: number;
  readonly pageSize: PageSize;
}

const pageOf = (raw: unknown): number =>
  typeof raw === 'number' ? raw : typeof raw === 'string' ? Number.parseInt(raw, 10) : Number.NaN;

/** What the router hands `validateSearch`, narrowed — a value this screen does not understand is dropped. */
export const readSupportRequestsSearch = (raw: Record<string, unknown>): SupportRequestsSearch => {
  const page = pageOf(raw.page);
  return {
    ...(isSupportRequestStatus(raw.status) ? { status: raw.status } : {}),
    ...(Number.isInteger(page) && page > 1 ? { page } : {}),
    ...readPageSize(raw.onpage),
  };
};

export const supportRequestsViewOf = (search: SupportRequestsSearch): SupportRequestsView => ({
  status: search.status ?? null,
  page: search.page ?? 1,
  pageSize: search.onpage ?? DEFAULT_PAGE_SIZE,
});

/** The api's address for a view. */
export const supportRequestsApiPath = (view: SupportRequestsView): string => {
  const params = new URLSearchParams({ page: String(view.page), onpage: String(view.pageSize) });
  if (view.status !== null) params.set('status', view.status);
  return `/admin/support-requests?${params.toString()}`;
};

/** Another status starts the list at its first page and keeps its size. */
export const withSupportRequestsStatus = (
  search: SupportRequestsSearch,
  status: SupportRequestStatus | null,
): SupportRequestsSearch => readSupportRequestsSearch({ ...search, status: status ?? undefined, page: undefined });

export const withSupportRequestsPage = (search: SupportRequestsSearch, page: number): SupportRequestsSearch =>
  readSupportRequestsSearch({ ...search, page });

/** Another size starts the list at its first page. */
export const withSupportRequestsPageSize = (search: SupportRequestsSearch, onpage: number): SupportRequestsSearch =>
  readSupportRequestsSearch({ ...search, onpage, page: undefined });
