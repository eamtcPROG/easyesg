import { HELP_SEARCH_KEPT_MONTHS } from '../constants/help-search.constants';
import type { HelpSearchStore } from '../interfaces/help-search-store.interface';

/**
 * The night's purge of S-32's searches (task 232; §12.5.6's task-232 row (1)): every search and report older than twelve
 * months, deleted. **Counted from the moment the night's slot opened**, which the handler reads from the job's row, so a
 * purge retried hours later deletes what that night's would have and no more. Chips are not touched: they hold an
 * operator's words, not a reader's.
 */
export class PurgeHelpSearches {
  constructor(private readonly store: HelpSearchStore) {}

  execute(command: { readonly asOf: Date }): Promise<number> {
    return this.store.purgeOlderThan({ asOf: command.asOf, months: HELP_SEARCH_KEPT_MONTHS });
  }
}
