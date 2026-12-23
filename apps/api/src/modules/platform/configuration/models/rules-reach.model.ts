/**
 * How many a change to a rules set reaches (task 296; UX-123; `architecture.md` §12.5.6's task-296 row) — organizations
 * and their open reports, as two numbers. **Which organizations they are is no part of it** (D-5): the console says how
 * many, and the notice, where the family has one, says it to them.
 */
export interface RuleReach {
  readonly organizations: number;
  readonly reports: number;
}

export const NOBODY_REACHED: RuleReach = { organizations: 0, reports: 0 };

/** What a preview answers: the reach, or the count it is waiting for on the worker. */
export interface RuleReachAnswer {
  /** The count to ask after again; null where the reach was found in the request. */
  readonly id: string | null;
  /** Null while the worker is counting. */
  readonly reach: RuleReach | null;
}

/** What a change would take out of force and what would stand in its place, as the store judges it. */
export interface RuleLeaving {
  readonly leavingRevision: number;
  /** The first day the leaving revision no longer applies, where a later one only ends its window; else null. */
  readonly from: string | null;
  readonly entering: Record<string, unknown>;
}
