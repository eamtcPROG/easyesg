import { refuseImpossibleWindow } from '../domain/revision-window';
import type { RulesChangeJudge } from '../interfaces/rules-change-judge.interface';
import type { RuleRevisionInput } from '../models/rules-console.model';
import type { RuleReachAnswer } from '../models/rules-reach.model';
import type { ReachOfRules } from './reach-of-rules';

export type PreviewRulesPublicationCommand = RuleRevisionInput;

/**
 * How many a publication reaches, asked before it is confirmed (task 296; UX-123; FR-71 … FR-73). **Refused exactly
 * where the publication would be**, by the same judgement, so nobody confirms a change that cannot be made — and
 * nothing is put in force.
 */
export class PreviewRulesPublication {
  constructor(
    private readonly judge: RulesChangeJudge,
    private readonly reach: ReachOfRules,
  ) {}

  async execute(command: PreviewRulesPublicationCommand): Promise<RuleReachAnswer> {
    refuseImpossibleWindow(command);
    const leaving = await this.judge.judgePublication(command);
    return this.reach.find({ family: command.family, scope: command.scope, leaving, operatorId: command.operatorId });
  }
}
