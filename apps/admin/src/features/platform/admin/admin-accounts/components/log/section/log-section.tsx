import { useQuery } from '@tanstack/react-query';
import { ADMIN_ROSTER_KIND } from '@easyesg/contracts';
import { useMemo } from 'react';
import { REALM_READ } from '~/realm/tools/realm-read';
import type { SearchChange } from '~/shared/search-change';
import { adminRosterQuery } from '../../../queries/admin-roster';
import { systemAuditLogQuery } from '../../../queries/system-audit-log';
import { logViewOf, type AccountsSearch } from '../../../tools/accounts-search';
import { readLogOutcome } from '../../../tools/log-read';
import { readRosterOutcome } from '../../../tools/roster-read';
import { LogBoard } from '../board/log-board';
import { LogLoading } from '../states/log-loading';
import { LogUnavailable } from '../states/log-unavailable';

/**
 * A-08's log region (task 67.4; UC-88). **The section reads and picks the arm** — and it reads the
 * roster too, from the same cache the account region filled, because the operator filter offers the
 * accounts that could have acted.
 *
 * **A session that ended and a refused role draw nothing here**: the account region above reads the
 * same realm and already says so, and a second explanation of one boundary is noise.
 *
 * **The page and the operators are the same objects until something is read or asked for** (task 278.4): the list is
 * memoized on the one and the filter's options on the other, and a record opened in the roster changes neither.
 */
export function LogSection({
  search,
  onSearchChange,
}: {
  readonly search: AccountsSearch;
  readonly onSearchChange: SearchChange<AccountsSearch>;
}) {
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

  if (read === null) {
    return query.isError ? <LogUnavailable onRetry={() => void query.refetch()} /> : <LogLoading />;
  }

  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
    case REALM_READ.FORBIDDEN:
      return null;
    case REALM_READ.UNAVAILABLE:
      return <LogUnavailable onRetry={() => void query.refetch()} />;
    case REALM_READ.READY:
      return (
        <LogBoard
          page={read.page}
          view={view}
          operators={operators}
          refreshing={query.isPlaceholderData}
          onSearchChange={onSearchChange}
        />
      );
  }
}
