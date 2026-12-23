import type { NaceCodeMatch } from '@easyesg/contracts';

/**
 * What S-13 does with an activity code of a classifier revision no longer in force (task 297; FR-17) — pure, so each
 * rule is a unit spec.
 *
 * **The api says what each code became, and this only acts on it**: `successors` is `null` for a code of the revision in
 * force, one entry where the change is clear, several where the activity was split, and none where the correspondence
 * does not say. Nothing here changes what is stored — a replacement is the form's, and it waits for the save as every
 * other edit does.
 *
 * **A code the entity already holds in the new revision is not added twice**: replacing an old code by it drops the old
 * one, since the picker never offers a code twice either.
 */
export type SupersededActivity = NaceCodeMatch & { readonly successors: NonNullable<NaceCodeMatch['successors']> };

export const isSuperseded = (activity: NaceCodeMatch): activity is SupersededActivity => activity.successors !== null;

/** The one activity a code became, where there is one and no more. */
export const clearSuccessor = (activity: NaceCodeMatch): NaceCodeMatch | null =>
  activity.successors?.length === 1 ? { ...activity.successors[0], successors: null } : null;

/** The first of each key, in the order given. */
const distinct = (activities: readonly NaceCodeMatch[]): readonly NaceCodeMatch[] => {
  const held = new Set<string>();
  return activities.filter(({ key }) => !held.has(key) && held.add(key));
};

/** The list with one old code replaced, in its place, by the one chosen among what it became. */
export const replaceActivity = (input: {
  readonly activities: readonly NaceCodeMatch[];
  /** The key of the code being replaced. */
  readonly replaced: string;
  /** The key of the successor chosen; any other changes nothing. */
  readonly chosen: string;
}): readonly NaceCodeMatch[] =>
  distinct(
    input.activities.map((activity) => {
      if (activity.key !== input.replaced) return activity;
      const successor = activity.successors?.find(({ key }) => key === input.chosen);
      return successor === undefined ? activity : { ...successor, successors: null };
    }),
  );

/** The list with every old code that became one activity replaced by it; a split one is left for a person to choose. */
export const acceptClearSuccessors = (activities: readonly NaceCodeMatch[]): readonly NaceCodeMatch[] =>
  distinct(activities.map((activity) => clearSuccessor(activity) ?? activity));
