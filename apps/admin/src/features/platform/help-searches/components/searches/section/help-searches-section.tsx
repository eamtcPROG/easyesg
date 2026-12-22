import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ListLoading } from '~/shared/list-loading';
import type { SearchChange } from '~/shared/search-change';
import { helpSearchesQuery } from '../../../queries/help-searches';
import { readHelpSearchesOutcome } from '../../../tools/help-searches-read';
import { helpSearchesLocaleOf, type HelpSearchesSearch } from '../../../tools/help-searches-search';
import { HelpSearchesPage } from '../../page/help-searches-page';
import { HelpSearchesBoard } from '../board/help-searches-board';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';
import { HelpSearchesForbidden } from '../states/help-searches-forbidden';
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
  const t = useTranslations(HELP_SEARCHES_MESSAGES);
  const query = useQuery(helpSearchesQuery(helpSearchesLocaleOf(search)));

  if (query.data === undefined) {
    return (
      <HelpSearchesPage>
        {query.isError ? (
          <HelpSearchesUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <ListLoading label={t('loading')} />
        )}
      </HelpSearchesPage>
    );
  }

  const read = readHelpSearchesOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <HelpSearchesPage>
          <HelpSearchesForbidden />
        </HelpSearchesPage>
      );
    case REALM_READ.UNAVAILABLE:
      return (
        <HelpSearchesPage>
          <HelpSearchesUnavailable onRetry={() => void query.refetch()} />
        </HelpSearchesPage>
      );
    case REALM_READ.READY:
      return <HelpSearchesBoard searches={read.searches} onSearchChange={onSearchChange} />;
  }
}
