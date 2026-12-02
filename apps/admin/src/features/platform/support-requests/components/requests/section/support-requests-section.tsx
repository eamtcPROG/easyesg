import { useQuery } from '@tanstack/react-query';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { supportRequestsQuery } from '../../../queries/support-requests';
import { readSupportRequestsOutcome } from '../../../tools/support-requests-read';
import { supportRequestsViewOf, type SupportRequestsSearch } from '../../../tools/support-requests-search';
import { SupportRequestsBoard } from '../board/support-requests-board';
import { SupportRequestsForbidden } from '../states/support-requests-forbidden';
import { SupportRequestsLoading } from '../states/support-requests-loading';
import { SupportRequestsUnavailable } from '../states/support-requests-unavailable';

/**
 * A-22's region (task 239). **The section reads and picks the arm**: the board for the page the address names, the
 * permission state for an operator whose roles do not hold the support requests' permission, a sign-in for a session
 * that ended, or a retry.
 */
export function SupportRequestsSection({
  search,
  onSearchChange,
}: {
  readonly search: SupportRequestsSearch;
  readonly onSearchChange: (next: SupportRequestsSearch) => void;
}) {
  const view = supportRequestsViewOf(search);
  const query = useQuery(supportRequestsQuery(view));

  if (query.data === undefined) {
    return query.isError ? (
      <SupportRequestsUnavailable onRetry={() => void query.refetch()} />
    ) : (
      <SupportRequestsLoading />
    );
  }

  const read = readSupportRequestsOutcome({ outcome: query.data, page: view.page, pageSize: view.pageSize });
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <SupportRequestsForbidden />;
    case REALM_READ.UNAVAILABLE:
      return <SupportRequestsUnavailable onRetry={() => void query.refetch()} />;
    case REALM_READ.READY:
      return (
        <SupportRequestsBoard
          page={read.page}
          view={view}
          search={search}
          refreshing={query.isPlaceholderData}
          onSearchChange={onSearchChange}
        />
      );
  }
}
