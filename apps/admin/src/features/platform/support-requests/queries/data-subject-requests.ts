import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import type { ApiOutcome, DataSubjectRequestRecord, RecordDataSubjectRequest } from '@easyesg/contracts';
import { api } from '~/realm/api/api-client';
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
