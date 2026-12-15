import type { SearchChange } from '~/shared/search-change';
import type { HelpSearchesSearch } from '../../tools/help-searches-search';
import { HelpSearchesSection } from '../searches/section/help-searches-section';

/**
 * A-23 — What readers search for (task 232; `design_spec.md` §5.2 A-23; `architecture.md` §12.5.6's task-232 row (4)).
 * **The shell composes the screen's regions** (`shell-composes-only`): the one region, which reads its own data and draws
 * its own states.
 */
export function HelpSearches({
  search,
  onSearchChange,
}: {
  readonly search: HelpSearchesSearch;
  readonly onSearchChange: SearchChange<HelpSearchesSearch>;
}) {
  return (
    <div className="flex flex-col gap-[var(--space-7)] p-[var(--space-6)]">
      <HelpSearchesSection search={search} onSearchChange={onSearchChange} />
    </div>
  );
}
