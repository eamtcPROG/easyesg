import type { SearchChange } from '~/shared/search-change';
import { SUPPORT_VIEW, type SupportRequestsSearch } from '../../tools/support-requests-search';
import { DataRequestsSection } from '../records/section/data-requests-section';
import { SupportRequestsSection } from '../requests/section/support-requests-section';
import { SupportViewSwitch } from '../switch/support-view-switch';

/**
 * A-22 — Support requests (tasks 239, 196; `design_spec.md` §5.2 A-22; `architecture.md` §12.5.6's task-239 row (5) and
 * task-196 row (1)). **The shell composes the screen's regions** (`shell-composes-only`): the choice between the two
 * lists, then the one the address names, which reads its own data and draws its own states. **Only the list shown is
 * read**, and an operator whose roles do not hold its permission meets that list's refusal here, the choice still above
 * it.
 */
export function SupportRequests({
  search,
  onSearchChange,
}: {
  readonly search: SupportRequestsSearch;
  readonly onSearchChange: SearchChange<SupportRequestsSearch>;
}) {
  return (
    <div className="flex flex-col items-stretch gap-[var(--space-6)] p-[var(--space-6)]">
      <SupportViewSwitch search={search} onSearchChange={onSearchChange} />
      {search.view === SUPPORT_VIEW.DATA ? (
        <DataRequestsSection search={search} onSearchChange={onSearchChange} />
      ) : (
        <SupportRequestsSection search={search} onSearchChange={onSearchChange} />
      )}
    </div>
  );
}
