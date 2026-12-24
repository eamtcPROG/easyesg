import type { RuleReachReads, ThresholdReachCounts } from '../interfaces/rules-reach.interface';
import { RULE_FAMILY, type RuleFamily } from '../models/rules-console.model';
import { NOBODY_REACHED, type RuleLeaving, type RuleReachAnswer } from '../models/rules-reach.model';

/**
 * Whom a change to a set reaches, by its family (task 296; `architecture.md` §12.5.6's task-296 row (1), (3), (5)) —
 * shared by a publication's preview and a revert's, which differ only in what would stand in the place of the revision
 * leaving.
 *
 * **Each family's number is its own rule's.** A factor set reaches the reports it computed and a threshold those it
 * judges differently, so a change that takes nothing out of force reaches nobody, as its notice would tell nobody. A
 * validation rule set is read by every open report's next validation, whether or not another was in force before it.
 */
export class ReachOfRules {
  constructor(
    private readonly reads: RuleReachReads,
    private readonly thresholds: ThresholdReachCounts,
  ) {}

  async find(change: {
    readonly family: RuleFamily;
    readonly scope: string;
    readonly leaving: RuleLeaving | null;
    readonly operatorId: string;
  }): Promise<RuleReachAnswer> {
    const { family, scope, leaving, operatorId } = change;
    if (family === RULE_FAMILY.VALIDATION_RULES) {
      return { id: null, reach: await this.reads.openReports({ requesterId: operatorId }) };
    }
    if (leaving === null) return { id: null, reach: NOBODY_REACHED };
    if (family === RULE_FAMILY.FACTOR_SET) {
      const reach = await this.reads.onFactorSet({
        country: scope,
        revision: leaving.leavingRevision,
        periodsFrom: leaving.from,
        requesterId: operatorId,
      });
      return { id: null, reach };
    }
    const id = await this.thresholds.ask({
      standard: scope,
      leavingRevision: leaving.leavingRevision,
      proposed: leaving.entering,
    });
    return { id, reach: null };
  }
}
