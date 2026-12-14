import { useQuery } from '@tanstack/react-query';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { supportRequestsQuery } from '../../../queries/support-requests';
import { readSupportListOutcome } from '../../../tools/support-requests-read';
import { supportRequestsViewOf, type SupportRequestsSearch } from '../../../tools/support-requests-search';
import { SUPPORT_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { SupportViewForbidden } from '../../shared/support-view-forbidden';
import { SupportViewLoading } from '../../shared/support-view-loading';
import { SupportViewUnavailable } from '../../shared/support-view-unavailable';
import { SupportRequestsBoard } from '../board/support-requests-board';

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
      <SupportViewUnavailable messages={SUPPORT_REQUESTS_MESSAGES} onRetry={() => void query.refetch()} />
    ) : (
      <SupportViewLoading messages={SUPPORT_REQUESTS_MESSAGES} />
    );
  }

  const read = readSupportListOutcome({ outcome: query.data, page: view.page, pageSize: view.pageSize });
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <SupportViewForbidden messages={SUPPORT_REQUESTS_MESSAGES} />;
    case REALM_READ.UNAVAILABLE:
      return <SupportViewUnavailable messages={SUPPORT_REQUESTS_MESSAGES} onRetry={() => void query.refetch()} />;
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
