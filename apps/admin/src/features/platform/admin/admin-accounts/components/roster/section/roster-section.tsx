import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ListLoading } from '~/shared/list-loading';
import type { SearchChange } from '~/shared/search-change';
import { adminRosterQuery } from '../../../queries/admin-roster';
import { ACCOUNTS_VIEW, type AccountsSearch } from '../../../tools/accounts-search';
import { readRosterOutcome } from '../../../tools/roster-read';
import { AccountsPage } from '../../page/accounts-page';
import { AccountsForbidden } from '../../states/accounts-forbidden';
import { RosterUnavailable } from '../../states/roster-unavailable';
import { RosterBoard } from '../board/roster-board';

/**
 * A-08's accounts (task 67.4). **The section reads and picks the arm**: the roster, §5.2's
 * permission state for a Billing Operator, a sign-in for a session that ended, or a retry — each under the screen's
 * title and its tabs.
 */
export function RosterSection({
  search,
  operatorId,
  onSearchChange,
}: {
  readonly search: AccountsSearch;
  readonly operatorId: string;
  readonly onSearchChange: SearchChange<AccountsSearch>;
}) {
  const t = useTranslations('platform.accounts');
  const query = useQuery(adminRosterQuery());

  if (query.data === undefined) {
    return (
      <AccountsPage view={ACCOUNTS_VIEW.ROSTER}>
        {query.isError ? (
          <RosterUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <ListLoading label={t('loading')} />
        )}
      </AccountsPage>
    );
  }

  const read = readRosterOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <AccountsPage view={ACCOUNTS_VIEW.ROSTER}>
          <AccountsForbidden />
        </AccountsPage>
      );
    case REALM_READ.UNAVAILABLE:
      return (
        <AccountsPage view={ACCOUNTS_VIEW.ROSTER}>
          <RosterUnavailable onRetry={() => void query.refetch()} />
        </AccountsPage>
      );
    case REALM_READ.READY:
      return (
        <RosterBoard
          rows={read.rows}
          search={search}
          operatorId={operatorId}
          onSearchChange={onSearchChange}
        />
      );
  }
}
