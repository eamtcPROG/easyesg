import { RulesNothingToRevertError } from '../errors/rules-console.errors';
import type { RulesConsoleStore } from '../interfaces/rules-console-store.interface';
import type { RuleFamily, RuleVersion } from '../models/rules-console.model';

export interface RevertRulesCommand {
  readonly family: RuleFamily;
  readonly scope: string;
  /** The revision in force the operator is going back from. */
  readonly revision: number;
}

/**
 * NFR-85's one step for A-05 (task 295; UX-123): the revision in force before the one named is put back in its window,
 * and the organizations a publication would tell are told. Answers the version put back, which the audit row names.
 */
export class RevertRules {
  constructor(private readonly store: RulesConsoleStore) {}

  async execute(command: RevertRulesCommand): Promise<RuleVersion> {
    const reverted = await this.store.revert(command);
    if (reverted === null) throw new RulesNothingToRevertError();
    return reverted;
  }
}
