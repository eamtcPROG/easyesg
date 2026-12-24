import { refuseImpossibleWindow } from '../domain/revision-window';
import type { RulesConsoleStore } from '../interfaces/rules-console-store.interface';
import type { RuleRevisionInput, RuleVersion } from '../models/rules-console.model';

export type PublishRulesCommand = RuleRevisionInput;

/**
 * UC-80 … UC-82's publication (tasks 67.8, 295; FR-71 … FR-74; AD-4): a revision put in force for its window, with no
 * redeploy — the draft, where the set has one, as the operator has it on screen. **What follows a publication is the
 * store's, not this use case's**: a factor set replaced in its window, or ended by one that starts inside it, is
 * announced to 37.3's notice and a threshold change to 67.8's, both on the same transaction; existing calculator runs
 * keep the set they were computed under (FR-35, FR-71), so nothing filed is restated.
 */
export class PublishRules {
  constructor(private readonly store: RulesConsoleStore) {}

  async execute(command: PublishRulesCommand): Promise<RuleVersion> {
    refuseImpossibleWindow(command);
    return this.store.publish(command);
  }
}
