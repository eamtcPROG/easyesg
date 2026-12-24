import type { SearchChange } from '~/shared/search-change';
import { GrantSection } from '../grant/section/grant-section';
import { InProgressSection } from '../in-progress/section/in-progress-section';
import { LogSection } from '../log/section/log-section';
import { SupportAccessPage } from '../page/support-access-page';
import { WithRequestSection } from '../with-request/section/with-request-section';
import { RequestSection } from '../request/section/request-section';
import { SUPPORT_ACCESS_VIEW, supportAccessViewOf, type SupportAccessSearch } from '../../tools/support-access-search';

/**
 * A-07 — Support access request and audit log (task 67.9; UC-85, UC-86; `design_spec.md` §5.2 A-07). **The shell
 * composes the regions the open view draws** (`shell-composes-only`), each reading its own data and drawing its own
 * states: the request being written, the grant being read, what is in progress and, since task 238, the grants given
 * with a request to support — or the log (task 294). **Only the open view is mounted**, so only its data is read.
 */
export function SupportAccess({
  search,
  operatorId,
  onSearchChange,
}: {
  readonly search: SupportAccessSearch;
  /** The signed-in operator — the only one who may read under the grants they asked for. */
  readonly operatorId: string;
  readonly onSearchChange: SearchChange<SupportAccessSearch>;
}) {
  const view = supportAccessViewOf(search);
  return (
    <SupportAccessPage view={view}>
      {view === SUPPORT_ACCESS_VIEW.LOG ? (
        <LogSection search={search} onSearchChange={onSearchChange} />
      ) : (
        <>
          <RequestSection search={search} onSearchChange={onSearchChange} />
          <GrantSection search={search} operatorId={operatorId} onSearchChange={onSearchChange} />
          <InProgressSection operatorId={operatorId} onSearchChange={onSearchChange} />
          <WithRequestSection onSearchChange={onSearchChange} />
        </>
      )}
    </SupportAccessPage>
  );
}
