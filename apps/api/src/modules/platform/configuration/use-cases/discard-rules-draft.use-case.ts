import type { RulesConsoleStore } from '../interfaces/rules-console-store.interface';
import type { RuleFamily } from '../models/rules-console.model';

export interface DiscardRulesDraftCommand {
  readonly family: RuleFamily;
  readonly scope: string;
  /** When the draft given up was last saved, as read — a colleague's later save is never thrown away unseen. */
  readonly draftedAt: number;
}

/** A set's draft given up (task 295); what is in force is untouched. Answers the version it was, for the audit row. */
export class DiscardRulesDraft {
  constructor(private readonly store: RulesConsoleStore) {}

  execute(command: DiscardRulesDraftCommand): Promise<string> {
    return this.store.discardDraft(command);
  }
}
