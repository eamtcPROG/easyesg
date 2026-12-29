import type { FieldAddress } from '@easyesg/validation';
import type { TaxonomyElement } from '@api/contracts/taxonomy-registry.port';
import { NO_DIMENSION, type DisclosureValue } from '../models/disclosure-value.model';
import { chosenMembers } from './chosen-members';

/**
 * The rows a report's lists hold, by each element asked in them (task 313) — what a finding is placed by, since one
 * sits on a row by its stored ordinal or member, and a row the reporter removed leaves both behind.
 *
 * An element on no list, or on one whose rows the standard fixes, is in neither map: nothing can remove its rows.
 */
export interface ListRows {
  /** The ordinals of a numbered list's rows, in order — `0` alone where it holds none, the blank row a step shows. */
  readonly ordinals: ReadonlyMap<string, readonly number[]>;
  /** The members a list chosen by member holds. */
  readonly members: ReadonlyMap<string, readonly string[]>;
}

/** A report asked nothing about its rows — one never checked, which has no finding to place. */
export const NO_LIST_ROWS: ListRows = { ordinals: new Map(), members: new Map() };

export function listRows(input: {
  readonly elements: readonly TaxonomyElement[];
  readonly typedAxisOf: (element: TaxonomyElement) => string | null;
  /** The ordinals that stand on each typed axis (`standing-rows.ts`). */
  readonly ordinalsOf: ReadonlyMap<string, ReadonlySet<number>>;
  readonly classificationAxes: ReadonlySet<string>;
  readonly byElement: ReadonlyMap<string, readonly DisclosureValue[]>;
}): ListRows {
  const classificationOf = (element: TaxonomyElement): string | null =>
    element.axes.find((axis) => input.classificationAxes.has(axis)) ?? null;
  // Every member with an answer, one its list does not offer included: a finding on it is still about that answer.
  const chosen = chosenMembers({ elements: input.elements, classificationOf, admits: () => true, byElement: input.byElement });
  const ordinals = new Map<string, readonly number[]>();
  const members = new Map<string, readonly string[]>();
  for (const element of input.elements) {
    const typed = input.typedAxisOf(element);
    if (typed !== null) {
      const standing = [...(input.ordinalsOf.get(typed) ?? [])];
      ordinals.set(element.key, standing.length === 0 ? [0] : standing);
      continue;
    }
    const classification = classificationOf(element);
    if (classification !== null) members.set(element.key, chosen.get(classification) ?? []);
  }
  return { ordinals, members };
}

interface RowQuery {
  readonly rows: ListRows;
  readonly address: FieldAddress;
}

/** Whether the row a field sits in is still one of its list's — true of a field on no list. */
export function rowStands({ rows, address }: RowQuery): boolean {
  const ordinals = rows.ordinals.get(address.elementKey);
  if (ordinals !== undefined) return ordinals.includes(address.ordinal);
  const members = rows.members.get(address.elementKey);
  // No member names the list as a whole, or the row no member was chosen for yet.
  return members === undefined || address.dimensionKey === NO_DIMENSION || members.includes(address.dimensionKey);
}

/** The number a reader sees beside the row, counted from 1 — `null` for a field on no numbered list. */
export function rowPosition({ rows, address }: RowQuery): number | null {
  const place = rows.ordinals.get(address.elementKey)?.indexOf(address.ordinal) ?? -1;
  return place < 0 ? null : place + 1;
}

/**
 * Where something said of a whole list sits: the list's first row. The interpreter names ordinal `0` for it — *no site
 * has an address* — and that row may be the one removed, so it is read as the first row the list still has. Asked only
 * of what a run has just found, which can name a row that is gone in no other way.
 */
export function atStandingRow<Address extends FieldAddress>({ rows, address }: { readonly rows: ListRows; readonly address: Address }): Address {
  const first = rows.ordinals.get(address.elementKey)?.[0];
  return first === undefined || rowStands({ rows, address }) ? address : { ...address, ordinal: first };
}
