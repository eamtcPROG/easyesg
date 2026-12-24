import { refuseImpossibleWindow } from '../domain/revision-window';
import type { RulesConsoleStore } from '../interfaces/rules-console-store.interface';
import type { RuleDraft, RuleRevisionInput } from '../models/rules-console.model';

export type SaveRulesDraftCommand = RuleRevisionInput;

/**
 * A set's draft saved (task 295; FR-71 behaviour 9) — incomplete or whole: what the family's reader refuses is refused
 * at publication, since a draft is where a rule is written before it can be read. Nothing reads a draft but A-05.
 */
export class SaveRulesDraft {
  constructor(private readonly store: RulesConsoleStore) {}

  async execute(command: SaveRulesDraftCommand): Promise<RuleDraft> {
    refuseImpossibleWindow(command);
    return this.store.saveDraft(command);
  }
}
