import { DERIVATION_OPERAND_SOURCE, type DisclosureField } from '@easyesg/contracts';
import { FIGURE_UNIT } from '@/features/calculator/tools/figure-unit';
import { writeKey } from './autosave-state';

/**
 * A figure the platform works out from other answers, as S-07 draws it (task 290; `design_spec.md` S-07 as amended
 * 22 Dec 2026): a sum says what it added, a ratio only that it is worked out, and an emission's total is read as the two
 * scopes beside it are — the figure, where it came from, and last year's.
 *
 * **Read off what the wire says of the figure** — that it is derived, that it is a sum, its unit, what it is added from —
 * never off an element's name, so a figure a later version of the standard works out is drawn by the same rule.
 */
export const WORKED_OUT = { SUM: 'sum', RATIO: 'ratio', EMISSION: 'emission' } as const;

export type WorkedOut = (typeof WORKED_OUT)[keyof typeof WORKED_OUT];

export function workedOutAs(field: Pick<DisclosureField, 'derived' | 'summed' | 'unitCodes'>): WorkedOut | null {
  if (!field.derived) return null;
  if (!field.summed) return WORKED_OUT.RATIO;
  return field.unitCodes.includes(FIGURE_UNIT.TONNES) ? WORKED_OUT.EMISSION : WORKED_OUT.SUM;
}

/**
 * A total standing in one row with the parts it adds — an energy group's, a kind of waste's. Its box says it is worked
 * out, so it carries no *Calculated* tag beside two questions that carry none.
 */
export const isRowTotal = (field: Pick<DisclosureField, 'derived' | 'summed' | 'unitCodes' | 'dimensionKey'>): boolean =>
  workedOutAs(field) === WORKED_OUT.SUM && field.dimensionKey !== '';

/** One part a sum was added from: which question it answers, and its figure as stored. */
export interface SumPart {
  readonly elementKey: string;
  readonly value: string;
}

/**
 * The parts that were entered, **in the order the step asks them**: the store keeps a formula's parts by name, so the
 * order they arrive in is nobody's, and a reader checks the addition against the boxes above it.
 *
 * **Of the answers the api has acknowledged, never the ones still on their way**: the total itself moves with the
 * acknowledgement of its part (task 254), and a sum said from an unsent answer would stand beside a total it does not
 * come to.
 *
 * **A row named since the step was read is not among the served figures** — B7's ordinary path, a kind of waste chosen in
 * the browser — so its parts are looked for by their own address and take the unnamed row's order.
 */
export function enteredParts(input: {
  readonly field: Pick<DisclosureField, 'derivedFrom' | 'dimensionKey' | 'ordinal'>;
  /** The step's figures as it was read, in its own order, by the write queue's key. */
  readonly served: ReadonlyMap<string, string | null>;
  readonly committed: Readonly<Record<string, { readonly valueNumeric: string | null }>>;
}): readonly SumPart[] {
  const { field, served, committed } = input;
  const order = new Map([...served.keys()].map((key, index) => [key, index]));
  return field.derivedFrom
    .flatMap((source) => {
      if (source.source !== DERIVATION_OPERAND_SOURCE.DISCLOSURE) return [];
      const addressIn = (dimensionKey: string) => writeKey({ elementKey: source.key, dimensionKey, ordinal: field.ordinal });
      // A source that names no member is on the figure's own row (§12.5.6's task-290 row).
      const key = addressIn(source.dimensionKey ?? field.dimensionKey);
      const acknowledged = committed[key];
      const value = acknowledged === undefined ? (served.get(key) ?? null) : acknowledged.valueNumeric;
      if (value === null) return [];
      return [{ elementKey: source.key, value, asked: order.get(key) ?? order.get(addressIn('')) ?? order.size }];
    })
    .toSorted((one, other) => one.asked - other.asked)
    .map(({ elementKey, value }) => ({ elementKey, value }));
}

/** Two sums said alike — what keeps a selecting reader from drawing again (`client/selection/`). */
export const sameParts = (previous: readonly SumPart[], next: readonly SumPart[]): boolean =>
  previous.length === next.length &&
  previous.every((part, index) => part.elementKey === next[index]?.elementKey && part.value === next[index]?.value);
