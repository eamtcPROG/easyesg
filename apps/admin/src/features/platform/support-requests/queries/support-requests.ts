import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import type { ApiOutcome, ConsoleSupportRequest, MarkSupportRequest, SupportRequestStatus } from '@easyesg/contracts';
import { api } from '~/realm/api/api-client';
import { supportRequestsApiPath, type SupportRequestsView } from '../tools/support-requests-search';

/**
 * A-22's read and its one write (task 239), through the realm's one client — the outcome the answer, not a thrown error.
 * **`keepPreviousData`** is §8.1's *loading — refresh*: the page stays readable while another status or page loads. A
 * mark invalidates the key's prefix, so the row moves at once; the api judges every mark against what it holds.
 */
export const SUPPORT_REQUESTS_QUERY_KEY = ['admin', 'support-requests'] as const;

export const supportRequestsQuery = (view: SupportRequestsView) =>
  queryOptions({
    queryKey: [...SUPPORT_REQUESTS_QUERY_KEY, view.status, view.page, view.pageSize] as const,
    queryFn: () => api.list<ConsoleSupportRequest>(supportRequestsApiPath(view)),
    placeholderData: keepPreviousData,
  });

/** Marks a request with a status — at once on the sender's S-34, and on A-08's log. */
export const markSupportRequest = (input: {
  readonly id: string;
  readonly status: SupportRequestStatus;
}): Promise<ApiOutcome<undefined>> =>
  api.post<MarkSupportRequest, undefined>(`/admin/support-requests/${encodeURIComponent(input.id)}/status`, {
    status: input.status,
  });
