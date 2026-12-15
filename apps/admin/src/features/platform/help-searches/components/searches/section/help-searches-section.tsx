import { useQuery } from '@tanstack/react-query';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import type { SearchChange } from '~/shared/search-change';
import { helpSearchesQuery } from '../../../queries/help-searches';
import { readHelpSearchesOutcome } from '../../../tools/help-searches-read';
import { helpSearchesLocaleOf, type HelpSearchesSearch } from '../../../tools/help-searches-search';
import { HelpSearchesBoard } from '../board/help-searches-board';
import { HelpSearchesForbidden } from '../states/help-searches-forbidden';
import { HelpSearchesLoading } from '../states/help-searches-loading';
import { HelpSearchesUnavailable } from '../states/help-searches-unavailable';

/**
 * A-23's region (task 232). **The section reads and picks the arm**: the board for the language the address names, the
 * permission state for an operator whose roles hold no content permission, a sign-in for a session that ended, or a
 * retry.
 */
export function HelpSearchesSection({
  search,
  onSearchChange,
}: {
  readonly search: HelpSearchesSearch;
  readonly onSearchChange: SearchChange<HelpSearchesSearch>;
}) {
  const query = useQuery(helpSearchesQuery(helpSearchesLocaleOf(search)));

  if (query.data === undefined) {
    return query.isError ? <HelpSearchesUnavailable onRetry={() => void query.refetch()} /> : <HelpSearchesLoading />;
  }

  const read = readHelpSearchesOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return <HelpSearchesForbidden />;
    case REALM_READ.UNAVAILABLE:
      return <HelpSearchesUnavailable onRetry={() => void query.refetch()} />;
    case REALM_READ.READY:
      return <HelpSearchesBoard searches={read.searches} onSearchChange={onSearchChange} />;
  }
}
