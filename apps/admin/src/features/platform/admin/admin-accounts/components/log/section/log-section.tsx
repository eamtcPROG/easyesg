import { useQuery } from '@tanstack/react-query';
import { ADMIN_ROSTER_KIND } from '@easyesg/contracts';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ListLoading } from '~/shared/list-loading';
import type { SearchChange } from '~/shared/search-change';
import { adminRosterQuery } from '../../../queries/admin-roster';
import { systemAuditLogQuery } from '../../../queries/system-audit-log';
import { ACCOUNTS_VIEW, logViewOf, type AccountsSearch } from '../../../tools/accounts-search';
import { readLogOutcome } from '../../../tools/log-read';
import { readRosterOutcome } from '../../../tools/roster-read';
import { AccountsPage } from '../../page/accounts-page';
import { AccountsForbidden } from '../../states/accounts-forbidden';
import { LogUnavailable } from '../../states/log-unavailable';
import { LogBoard } from '../board/log-board';

/**
 * A-08's log (task 67.4; UC-88). **The section reads and picks the arm**, each under the screen's title and its tabs —
 * and it reads the roster too, because the operator filter offers the accounts that could have acted. A roster that
 * could not be read leaves that filter with *every operator* alone, and the log as it is.
 *
 * **The page and the operators are the same objects until something is read or asked for** (task 278.4): the list is
 * memoized on the one and the filter's options on the other.
 */
export function LogSection({
  search,
  onSearchChange,
}: {
  readonly search: AccountsSearch;
  readonly onSearchChange: SearchChange<AccountsSearch>;
}) {
  const t = useTranslations('platform.accounts.log');
  const view = logViewOf(search);
  const query = useQuery(systemAuditLogQuery(view));
  const roster = useQuery(adminRosterQuery());

  const { data } = query;
  const read = useMemo(
    () => (data === undefined ? null : readLogOutcome({ outcome: data, page: view.page, pageSize: view.pageSize })),
    [data, view.page, view.pageSize],
  );
  const operators = useMemo(() => {
    const rosterRead = roster.data === undefined ? null : readRosterOutcome(roster.data);
    return rosterRead?.kind === REALM_READ.READY
      ? rosterRead.rows.filter((row) => row.kind === ADMIN_ROSTER_KIND.ACCOUNT)
      : [];
  }, [roster.data]);
  // The title's count, once it is known: an account is what an operator filter offers, one for one.
  const accounts = operators.length === 0 ? undefined : operators.length;

  if (read === null) {
    return (
      <AccountsPage view={ACCOUNTS_VIEW.LOG} accounts={accounts}>
        {query.isError ? (
          <LogUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <ListLoading label={t('loading')} />
        )}
      </AccountsPage>
    );
  }

  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <AccountsPage view={ACCOUNTS_VIEW.LOG}>
          <AccountsForbidden />
        </AccountsPage>
      );
    case REALM_READ.UNAVAILABLE:
      return (
        <AccountsPage view={ACCOUNTS_VIEW.LOG} accounts={accounts}>
          <LogUnavailable onRetry={() => void query.refetch()} />
        </AccountsPage>
      );
    case REALM_READ.READY:
      return (
        <AccountsPage view={ACCOUNTS_VIEW.LOG} accounts={accounts} busy={query.isPlaceholderData}>
          <LogBoard page={read.page} view={view} operators={operators} onSearchChange={onSearchChange} />
        </AccountsPage>
      );
  }
}
