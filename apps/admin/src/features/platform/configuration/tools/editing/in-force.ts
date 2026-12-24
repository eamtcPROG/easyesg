import type { RuleFamilySet, RuleRevision } from '@easyesg/contracts';

/**
 * The last published of the revisions in force (task 295). For the thresholds and the verification rules it is the one
 * there is, each applying to every report at once; for the factors, the card the screen opens with. `null` only for a set
 * that has never been published.
 */
export const inForceOf = (set: Pick<RuleFamilySet, 'revisions'>): RuleRevision | null =>
  set.revisions.toSorted((a, b) => b.revision - a.revision)[0] ?? null;
