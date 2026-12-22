import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ListLoading } from '~/shared/list-loading';
import type { SearchChange } from '~/shared/search-change';
import { dataSubjectRequestsQuery } from '../../../queries/data-subject-requests';
import { readSupportListOutcome } from '../../../tools/support-requests-read';
import { supportRequestsViewOf, type SupportRequestsSearch } from '../../../tools/support-requests-search';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { SupportViewForbidden } from '../../shared/support-view-forbidden';
import { SupportViewUnavailable } from '../../shared/support-view-unavailable';
import { DataRequestsBoard } from '../board/data-requests-board';

/**
 * A-22's *Data requests* (task 196; FR-207). **The section reads and picks the arm**: the board for the page the address
 * names, the permission state for an operator whose roles do not hold the data requests' permission, a sign-in for a
 * session that ended, or a retry. **The page is the same object until something is read or asked for** (task 278.4), which
 * is what the memoized list is handed.
 */
export function DataRequestsSection({
  search,
  onSearchChange,
}: {
  readonly search: SupportRequestsSearch;
  readonly onSearchChange: SearchChange<SupportRequestsSearch>;
}) {
  const t = useTranslations(DATA_REQUESTS_MESSAGES);
  const { page, pageSize } = supportRequestsViewOf(search);
  const query = useQuery(dataSubjectRequestsQuery({ page, pageSize }));

  const { data } = query;
  const read = useMemo(
    () => (data === undefined ? null : readSupportListOutcome({ outcome: data, page, pageSize })),
    [data, page, pageSize],
  );

  if (read === null) {
    return query.isError ? (
      <SupportViewUnavailable messages={DATA_REQUESTS_MESSAGES} onRetry={() => void query.refetch()} />
    ) : (
      <ListLoading label={t('loading')} />
    );
  }

  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <SupportViewForbidden messages={DATA_REQUESTS_MESSAGES} />;
    case REALM_READ.UNAVAILABLE:
      return <SupportViewUnavailable messages={DATA_REQUESTS_MESSAGES} onRetry={() => void query.refetch()} />;
    case REALM_READ.READY:
      return (
        <DataRequestsBoard
          page={read.page}
          refreshing={query.isPlaceholderData}
          onSearchChange={onSearchChange}
        />
      );
  }
}
