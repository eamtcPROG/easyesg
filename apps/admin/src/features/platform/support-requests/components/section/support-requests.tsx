import type { SupportRequestsSearch } from '../../tools/support-requests-search';
import { SupportRequestsSection } from '../requests/section/support-requests-section';

/**
 * A-22 — Support requests (task 239; `design_spec.md` §5.2 A-22; `architecture.md` §12.5.6's task-239 row (5)).
 * **The shell composes the screen's regions** (`shell-composes-only`): the one region, which reads its own data and draws
 * its own states.
 */
export function SupportRequests({
  search,
  onSearchChange,
}: {
  readonly search: SupportRequestsSearch;
  readonly onSearchChange: (next: SupportRequestsSearch) => void;
}) {
  return (
    <div className="flex flex-col gap-[var(--space-7)] p-[var(--space-6)]">
      <SupportRequestsSection search={search} onSearchChange={onSearchChange} />
    </div>
  );
}
