import { RulesNothingToRevertError } from '../errors/rules-console.errors';
import type { RulesChangeJudge } from '../interfaces/rules-change-judge.interface';
import type { RuleReachAnswer } from '../models/rules-reach.model';
import type { ReachOfRules } from './reach-of-rules';
import type { RevertRulesCommand } from './revert-rules.use-case';

export interface PreviewRulesReversionCommand extends RevertRulesCommand {
  readonly operatorId: string;
}

/**
 * How many going back a revision reaches, asked before it is confirmed (task 296; NFR-85, UX-123): those a publication
 * of the revision before it would, since a revert is a replacement too. Refused where the revert would be.
 */
export class PreviewRulesReversion {
  constructor(
    private readonly judge: RulesChangeJudge,
    private readonly reach: ReachOfRules,
  ) {}

  async execute(command: PreviewRulesReversionCommand): Promise<RuleReachAnswer> {
    const { family, scope, revision, operatorId } = command;
    const leaving = await this.judge.judgeRevert({ family, scope, revision });
    if (leaving === null) throw new RulesNothingToRevertError();
    return this.reach.find({ family, scope, leaving, operatorId });
  }
}
