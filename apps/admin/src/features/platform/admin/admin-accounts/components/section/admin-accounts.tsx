import type { SearchChange } from '~/shared/search-change';
import { ACCOUNTS_VIEW, accountsViewOf, type AccountsSearch } from '../../tools/accounts-search';
import { LogSection } from '../log/section/log-section';
import { RosterSection } from '../roster/section/roster-section';

/**
 * A-08 — Admin accounts and system audit log (task 67.4; UC-87, UC-88; `design_spec.md` §5.2 A-08).
 * **The shell picks the view the address names** (`shell-composes-only`; task 294): the account table — its record or
 * invitation form in a dialogue over it since task 170 (§5.2's preamble) — or the system log. Only the open one is
 * mounted, so only its data is read.
 */
export function AdminAccounts({
  search,
  operatorId,
  onSearchChange,
}: {
  readonly search: AccountsSearch;
  /** The signed-in operator — whose own account the record offers no suspension or removal. */
  readonly operatorId: string;
  readonly onSearchChange: SearchChange<AccountsSearch>;
}) {
  return accountsViewOf(search) === ACCOUNTS_VIEW.LOG ? (
    <LogSection search={search} onSearchChange={onSearchChange} />
  ) : (
    <RosterSection search={search} operatorId={operatorId} onSearchChange={onSearchChange} />
  );
}
