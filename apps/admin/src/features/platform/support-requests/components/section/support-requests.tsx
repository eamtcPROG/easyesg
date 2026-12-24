import type { SearchChange } from '~/shared/search-change';
import { SUPPORT_VIEW, type SupportRequestsSearch } from '../../tools/support-requests-search';
import { SupportPage } from '../page/support-page';
import { DataRequestsSection } from '../records/section/data-requests-section';
import { SupportRequestsSection } from '../requests/section/support-requests-section';
import { DATA_REQUESTS_MESSAGES, SUPPORT_REQUESTS_MESSAGES } from '../shared/support-requests-messages';

/**
 * A-22 — Support requests (tasks 239, 196; `design_spec.md` §5.2 A-22; `architecture.md` §12.5.6's task-239 row (5) and
 * task-196 row (1)). **The shell composes the screen's regions** (`shell-composes-only`): the title with its
 * two tabs (task 294), then the list the address names, which reads its own data and draws its own states. **Only the
 * list shown is read**, and an operator whose roles do not hold its permission meets that list's refusal here, the tabs
 * still above it.
 */
export function SupportRequests({
  search,
  onSearchChange,
}: {
  readonly search: SupportRequestsSearch;
  readonly onSearchChange: SearchChange<SupportRequestsSearch>;
}) {
  const data = search.view === SUPPORT_VIEW.DATA;
  return (
    <SupportPage search={search} messages={data ? DATA_REQUESTS_MESSAGES : SUPPORT_REQUESTS_MESSAGES}>
      {data ? (
        <DataRequestsSection search={search} onSearchChange={onSearchChange} />
      ) : (
        <SupportRequestsSection search={search} onSearchChange={onSearchChange} />
      )}
    </SupportPage>
  );
}
