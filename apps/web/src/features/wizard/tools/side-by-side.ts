import type { DisclosureField } from '@easyesg/contracts';

/**
 * Which figures of a classification row stand side by side (task 290): B7 asks each quantity of a kind of waste twice,
 * once by volume and once by mass, and the pair reads as one figure in two measures.
 *
 * **Read off the units, never off an element's name**: the row's figures alternate between two measures all the way
 * through, or nothing is paired. So a version of the standard that adds a quantity by volume and mass pairs by itself,
 * and B4's amounts — air, water, soil, one measure for the three — stay one beneath another.
 */
type Measured = Pick<DisclosureField, 'elementKey' | 'unitCodes'>;

/** Each paired element, with the row it belongs in. Empty where the figures are not two measures of one thing. */
export function pairsOf(fields: readonly Measured[]): ReadonlyMap<string, number> {
  const measures = fields.map((field) => field.unitCodes.join(' '));
  const [first, second] = measures;
  const alternate =
    fields.length % 2 === 0 &&
    first !== undefined &&
    first !== '' &&
    second !== '' &&
    first !== second &&
    measures.every((measure, index) => measure === (index % 2 === 0 ? first : second));
  return alternate ? new Map(fields.map((field, index) => [field.elementKey, Math.floor(index / 2)])) : new Map();
}

/**
 * The figures in rows, in their own order. **`pairs` is the whole row's, `fields` may be less**: with *Show only what's
 * left* on, one half of a pair can be hidden, and what remains must not be set beside another quantity's half.
 */
export function rowsOf<T extends Measured>(input: {
  readonly fields: readonly T[];
  readonly pairs: ReadonlyMap<string, number>;
}): readonly (readonly T[])[] {
  const rows: T[][] = [];
  let open: number | undefined;
  for (const field of input.fields) {
    const pair = input.pairs.get(field.elementKey);
    const last = rows.at(-1);
    if (pair !== undefined && pair === open && last !== undefined) last.push(field);
    else rows.push([field]);
    open = pair;
  }
  return rows;
}
