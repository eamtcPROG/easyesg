/**
 * A set's rows as its table shows them (task 295; `design_spec.md` §5.2 A-05): each row in force beside the row the
 * operator now has, with what became of it — so a changed row can be tinted, its old value written beneath it, and the
 * changes counted for the footer.
 *
 * **What changed is worked out, never recorded.** A change typed and typed back is no change, and a draft saved last
 * week is compared with what is in force today; a flag set by the edit that made it would be wrong in both cases.
 *
 * **A row taken out stays in its place**, so it can be seen going and put back; a row that was only ever in the draft
 * simply leaves.
 */
export const ROW_CHANGE = {
  NONE: 'none',
  CHANGED: 'changed',
  ADDED: 'added',
  REMOVED: 'removed',
} as const;

export type RowChange = (typeof ROW_CHANGE)[keyof typeof ROW_CHANGE];

/** One row by the name it keeps while it is edited. */
export interface Item<T> {
  readonly id: string;
  readonly value: T;
}

export interface EditedRow<T> {
  readonly id: string;
  /** The row in force, or `null` for one the draft adds. */
  readonly base: T | null;
  /** The row the operator has, or `null` for one the draft takes out. */
  readonly value: T | null;
  readonly change: RowChange;
}

/** In the order in force, with what the draft adds after it. */
export function editedRows<T>(input: {
  readonly base: readonly Item<T>[];
  readonly items: readonly Item<T>[];
  readonly same: (a: T, b: T) => boolean;
}): readonly EditedRow<T>[] {
  const held = new Map(input.items.map((item) => [item.id, item.value]));
  const inForce = new Set(input.base.map((item) => item.id));
  return [
    ...input.base.map(({ id, value: base }): EditedRow<T> => {
      const value = held.get(id);
      if (value === undefined) return { id, base, value: null, change: ROW_CHANGE.REMOVED };
      return { id, base, value, change: input.same(base, value) ? ROW_CHANGE.NONE : ROW_CHANGE.CHANGED };
    }),
    ...input.items
      .filter((item) => !inForce.has(item.id))
      .map(({ id, value }): EditedRow<T> => ({ id, base: null, value, change: ROW_CHANGE.ADDED })),
  ];
}

export const changedRows = (rows: readonly EditedRow<unknown>[]): number =>
  rows.filter((row) => row.change !== ROW_CHANGE.NONE).length;

/** What the set comes to: every row still in it, in the table's order. */
export const keptItems = <T>(rows: readonly EditedRow<T>[]): readonly Item<T>[] =>
  rows.flatMap(({ id, value }) => (value === null ? [] : [{ id, value }]));

/**
 * What a row is placed by — its group, and the filters that keep it: what it is in force, and for one the draft adds,
 * what it is drafted as. **Never by the change being made**: a rule given another question, or a source another scope,
 * would leave for another group under the hands of whoever is changing it, and take the field they are in with it.
 */
export const placedBy = <T>(row: Pick<EditedRow<T>, 'base' | 'value'>): T => {
  const value = row.base ?? row.value;
  // Neither is not a row: `editedRows` answers one or the other by construction of its two halves.
  if (value === null) throw new Error('A row holds neither what is in force nor what is drafted');
  return value;
};

/** Whether either of what a row was and what it now is answers to a word typed over the table. */
export const eitherHalf = <T>(row: Pick<EditedRow<T>, 'base' | 'value'>, matches: (value: T) => boolean): boolean =>
  (row.base !== null && matches(row.base)) || (row.value !== null && matches(row.value));
