import type { RuleReach, RuleReachAnswer } from '../models/rules-reach.model';

/**
 * What a preview counts by (task 296; `architecture.md` §12.5.6's task-296 row (1), (5)), as two ports because they are
 * two mechanisms: a count one statement answers, read across organizations by the logged role, and a count the worker
 * makes, asked for and read back.
 */

export interface RuleReachReads {
  /** The open reports a factor set leaving force reaches — the ones its replacement's notice names. */
  onFactorSet(query: {
    readonly country: string;
    readonly revision: number;
    readonly periodsFrom: string | null;
    readonly requesterId: string;
  }): Promise<RuleReach>;

  /** Every open report — what a validation rule set reaches, since each is judged by the rules in force. */
  openReports(query: { readonly requesterId: string }): Promise<RuleReach>;
}

export const RULE_REACH_READS = Symbol('RULE_REACH_READS');

export interface ThresholdReachCounts {
  /** The question left for the worker, its job on the same transaction; answers the count to read back. */
  ask(input: {
    readonly standard: string;
    readonly leavingRevision: number;
    readonly proposed: Record<string, unknown>;
  }): Promise<string>;

  /** The count as it stands, or null where there is no such count. */
  read(query: { readonly id: string }): Promise<RuleReachAnswer | null>;
}

export const THRESHOLD_REACH_COUNTS = Symbol('THRESHOLD_REACH_COUNTS');
