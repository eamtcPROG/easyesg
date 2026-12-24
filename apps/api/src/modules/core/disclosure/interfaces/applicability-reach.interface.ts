import type { ApplicabilityRule } from '../models/applicability.model';

/**
 * What finding a threshold change's reach asks of its adapters (task 296; `architecture.md` §12.5.6's task-296 row
 * (5), (9), (10)).
 */

/** One organization's reports judged under two rule sets — on the transaction bound to that organization. */
export interface ReportJudgement {
  /** Those of `reportIds` the two judge differently (`applicabilityMoved`), in the order given. */
  judgedDifferently(query: {
    readonly reportIds: readonly string[];
    readonly before: readonly ApplicabilityRule[];
    readonly after: readonly ApplicabilityRule[];
  }): Promise<readonly string[]>;
}

/** A question a console left: how many reports would `proposed` judge otherwise than the revision it would replace. */
export interface ApplicabilityReachQuestion {
  readonly standard: string;
  readonly leavingRevision: number;
  /** The payload as it was proposed, unread. */
  readonly proposed: unknown;
}

export interface ApplicabilityReachQuestions {
  /** Null where the question was removed before the worker came to it. */
  question(query: { readonly id: string }): Promise<ApplicabilityReachQuestion | null>;
  answer(input: { readonly id: string; readonly organizations: number; readonly reports: number }): Promise<void>;
}

export const APPLICABILITY_REACH_QUESTIONS = Symbol('APPLICABILITY_REACH_QUESTIONS');
