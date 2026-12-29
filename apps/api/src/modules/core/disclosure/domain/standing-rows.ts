/** What a stored value says about its row: whose it is, and whether it answers anything. */
export interface RowAnswer {
  readonly elementKey: string;
  readonly ordinal: number;
  /** Whether it holds an answer. A field that was emptied stays stored and holds none. */
  readonly answered: boolean;
}

/**
 * Which rows of a list the reporter adds to — the sites, the subsidiaries, the materials — stand (task 313; §12.5.6's
 * task-313 row (1)).
 *
 * **A row stands for what it holds, never for having been stored.** Emptying a field leaves a row behind that holds
 * nothing, because *cleared is a decision* the record's default must not undo (task 91.2); counted as a row, it kept a
 * site added by mistake on the report for good. So a row stands in three cases: an answer on its axis is held there; the
 * company record gives it, until nothing is stored over **every** field the record gives — what removing it writes, and
 * what emptying one field by hand does not amount to; or something that is not an answer still belongs to it.
 *
 * **One function for every reader of that fact**: the wizard's step, and the calculator, whose lines are summed over
 * exactly the sites the report discloses.
 */
export function standingOrdinals(input: {
  /** Every undimensioned value stored on the axis, in any state. */
  readonly stored: readonly RowAnswer[];
  /** How many rows the company record gives each element of the axis; an element it says nothing about is absent. */
  readonly given: ReadonlyMap<string, number>;
  /** Rows something other than an answer belongs to — a site's invoice lines. */
  readonly kept?: Iterable<number>;
}): ReadonlySet<number> {
  const standing = new Set<number>(input.kept ?? []);
  const stored = new Map<string, Set<number>>();
  for (const { elementKey, ordinal, answered } of input.stored) {
    if (answered) standing.add(ordinal);
    const ordinals = stored.get(elementKey) ?? new Set<number>();
    stored.set(elementKey, ordinals.add(ordinal));
  }
  for (const [elementKey, count] of input.given) {
    for (let ordinal = 0; ordinal < count; ordinal += 1) {
      if (stored.get(elementKey)?.has(ordinal) !== true) standing.add(ordinal);
    }
  }
  return new Set([...standing].sort((a, b) => a - b));
}
