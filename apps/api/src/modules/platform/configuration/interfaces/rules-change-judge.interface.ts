import type { RuleFamily, RuleRevisionInput } from '../models/rules-console.model';
import type { RuleLeaving } from '../models/rules-reach.model';

/**
 * A change to a set judged without being made (task 296; `architecture.md` §12.5.6's task-296 row (6)) — refused
 * where the act would be, in the same words, and otherwise the revision the change would take out of force. **Apart
 * from `RulesConsoleStore`**, whose every other member reads or changes a set: a preview needs neither.
 */
export interface RulesChangeJudge {
  /** Null where the publication's window is free, so nothing leaves force. */
  judgePublication(input: RuleRevisionInput): Promise<RuleLeaving | null>;

  /** Null where the revision is the first of its window, which a revert refuses. */
  judgeRevert(input: {
    readonly family: RuleFamily;
    readonly scope: string;
    readonly revision: number;
  }): Promise<RuleLeaving | null>;
}

export const RULES_CHANGE_JUDGE = Symbol('RULES_CHANGE_JUDGE');
