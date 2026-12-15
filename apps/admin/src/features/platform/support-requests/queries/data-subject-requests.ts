import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import type {
  ApiOutcome,
  DataSubjectRequestRecord,
  EraseRequester,
  ExportMemberData,
  MemberExport,
  RecordDataSubjectRequest,
  RequesterErasurePreview,
} from '@easyesg/contracts';
import { api } from '~/realm/api/api-client';
import { RECORDED_READ } from '~/realm/queries/recorded-read';
import { dataRequestsApiPath, type SupportRequestsView } from '../tools/support-requests-search';

/**
 * The records of data-subject requests and the one write that adds one (task 196; FR-207), through the realm's one
 * client. **A correction is the same write**, naming the record it corrects, since a record is never changed; either
 * invalidates the key's prefix, so the list shows the new row first and the replaced one marked.
 */
export const DATA_SUBJECT_REQUESTS_QUERY_KEY = ['admin', 'data-subject-requests'] as const;

export const dataSubjectRequestsQuery = ({ page, pageSize }: Pick<SupportRequestsView, 'page' | 'pageSize'>) =>
  queryOptions({
    queryKey: [...DATA_SUBJECT_REQUESTS_QUERY_KEY, page, pageSize] as const,
    queryFn: () => api.list<DataSubjectRequestRecord>(dataRequestsApiPath({ page, pageSize })),
    placeholderData: keepPreviousData,
  });

export const recordDataSubjectRequest = (
  body: RecordDataSubjectRequest,
): Promise<ApiOutcome<DataSubjectRequestRecord>> =>
  api.post<RecordDataSubjectRequest, DataSubjectRequestRecord>('/admin/data-subject-requests', body);

/**
 * What erasing a ticket's sender would do now (task 197). **Read when the dialogue opens, and again only when asked**: each
 * read crosses every organization the person was in and is logged (`architecture.md` §12.5.6's task-197 row (4)), so an
 * operator coming back from support's mailbox, where the person's reply is, does not write one more. **Never kept once the
 * dialogue closes** either, so opening it again decides on what is true then. The api judges it all afresh at the erasure.
 */
export const requesterErasureQuery = (reference: string) =>
  queryOptions({
    queryKey: ['admin', 'requester-erasure', reference] as const,
    queryFn: () =>
      api.get<RequesterErasurePreview>(`/admin/data-subject-requests/erasures/${encodeURIComponent(reference)}`),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    ...RECORDED_READ,
  });

/** Erases the sender's account data and writes the request's record, both or neither (task 197). */
export const eraseRequester = (body: EraseRequester): Promise<ApiOutcome<DataSubjectRequestRecord>> =>
  api.post<EraseRequester, DataSubjectRequestRecord>('/admin/data-subject-requests/erasures', body);

/**
 * Makes the file of the sender's account data and records the request (task 198) — a write, and never a query: each making
 * is logged, and a cached answer would be a person's data kept in the page.
 */
export const exportMemberData = (body: ExportMemberData): Promise<ApiOutcome<MemberExport>> =>
  api.post<ExportMemberData, MemberExport>('/admin/data-subject-requests/exports', body);
