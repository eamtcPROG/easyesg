import { useQuery } from '@tanstack/react-query';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { dataSubjectRequestsQuery } from '../../../queries/data-subject-requests';
import { readSupportListOutcome } from '../../../tools/support-requests-read';
import { supportRequestsViewOf, type SupportRequestsSearch } from '../../../tools/support-requests-search';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { SupportViewForbidden } from '../../shared/support-view-forbidden';
import { SupportViewLoading } from '../../shared/support-view-loading';
import { SupportViewUnavailable } from '../../shared/support-view-unavailable';
import { DataRequestsBoard } from '../board/data-requests-board';

/**
 * A-22's *Data requests* (task 196; FR-207). **The section reads and picks the arm**: the board for the page the address
 * names, the permission state for an operator whose roles do not hold the data requests' permission, a sign-in for a
 * session that ended, or a retry.
 */
export function DataRequestsSection({
  search,
  onSearchChange,
}: {
  readonly search: SupportRequestsSearch;
  readonly onSearchChange: (next: SupportRequestsSearch) => void;
}) {
  const { page, pageSize } = supportRequestsViewOf(search);
  const query = useQuery(dataSubjectRequestsQuery({ page, pageSize }));

  if (query.data === undefined) {
    return query.isError ? (
      <SupportViewUnavailable messages={DATA_REQUESTS_MESSAGES} onRetry={() => void query.refetch()} />
    ) : (
      <SupportViewLoading messages={DATA_REQUESTS_MESSAGES} />
    );
  }

  const read = readSupportListOutcome({ outcome: query.data, page, pageSize });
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
          search={search}
          refreshing={query.isPlaceholderData}
          onSearchChange={onSearchChange}
        />
      );
  }
}
