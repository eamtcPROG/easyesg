import type { Item } from './edited-rows';

/**
 * A draft's rows set beside the rows in force, where the store gives a row no name of its own (task 295): a threshold is
 * its questions and its condition and nothing else, so which of them a drafted one was is worked out — the one that says
 * exactly the same, or else the one that is about the same thing.
 *
 * **Exact first, over the whole draft, and only then by subject**: two rules may ask for the same question under two
 * conditions, and a changed one must not take the place of the one beside it that did not change.
 */
export function alignItems<T>(input: {
  readonly base: readonly Item<T>[];
  readonly values: readonly T[];
  readonly same: (a: T, b: T) => boolean;
  /** What the row is about, whatever it says of it. */
  readonly subject: (value: T) => string;
}): readonly Item<T>[] {
  const free = new Map(input.base.map((item) => [item.id, item.value]));
  const ids: (string | null)[] = input.values.map(() => null);

  const settle = (matches: (inForce: T, value: T) => boolean): void => {
    input.values.forEach((value, index) => {
      if (ids[index] !== null) return;
      const found = [...free].find(([, inForce]) => matches(inForce, value));
      if (found === undefined) return;
      free.delete(found[0]);
      ids[index] = found[0];
    });
  };
  settle(input.same);
  settle((inForce, value) => input.subject(inForce) === input.subject(value));

  return input.values.map((value, index) => ({ id: ids[index] ?? `drafted-${index}`, value }));
}
