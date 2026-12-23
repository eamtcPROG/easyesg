import { RulesReachUnknownError } from '../errors/rules-console.errors';
import type { ThresholdReachCounts } from '../interfaces/rules-reach.interface';
import type { RuleReachAnswer } from '../models/rules-reach.model';

/** A count asked of the worker, as it stands (task 296): the console asks until it is answered or stops waiting. */
export class ReadRulesReach {
  constructor(private readonly thresholds: ThresholdReachCounts) {}

  async execute(query: { readonly id: string }): Promise<RuleReachAnswer> {
    const answer = await this.thresholds.read(query);
    if (answer === null) throw new RulesReachUnknownError();
    return answer;
  }
}
