import { HelpSearchChipNotFoundError } from '../errors/content.errors';
import type { HelpSearchStore } from '../interfaces/help-search-store.interface';
import type { HelpSearchChip } from '../models/help-search.model';

/**
 * An operator takes a chip off S-32 (task 232; §12.5.6's task-232 row (4)) — at once, and answering the chip removed, so
 * the system audit log names it. A chip already gone is refused rather than answered, so a second operator's removal is
 * not recorded as theirs.
 */
export class RemoveHelpSearchChip {
  constructor(private readonly store: HelpSearchStore) {}

  async execute(command: { readonly chipId: string }): Promise<HelpSearchChip> {
    const removed = await this.store.remove(command);
    if (removed === null) throw new HelpSearchChipNotFoundError();
    return removed;
  }
}
