import { isAnswered } from '@easyesg/validation';
import type { TaxonomyElement } from '@api/contracts/taxonomy-registry.port';
import type { DisclosureValue, DisclosureValueKey } from '../models/disclosure-value.model';
import { NO_DIMENSION } from '../models/disclosure-value.model';
import type { EntityDefaults } from './entity-defaults';

/**
 * One row of a list the reporter adds to, by the axis it lies on: a site, a subsidiary or a material by its number, a
 * pollutant, a kind of waste or a country by the member chosen for it.
 */
export interface RowAddress {
  readonly axis: string;
  readonly ordinal?: number;
  readonly member?: string;
}

/**
 * The fields removing a row empties (task 313; §12.5.6's task-313 row (2)).
 *
 * **Every answer the row holds, on every step that asks about it**: a site's area in B5 goes with its address in B1,
 * because both are that site's, and an area left behind would stand as a site with no address. **And every field the
 * company record gives the row, one it gives no value included** — a row of the record's stands until each of them was
 * answered with nothing (`standing-rows.ts`), which is what keeps it removed when the step is next read.
 *
 * Emptied rather than deleted, so the change history keeps what was there and who took it out. A field that already
 * holds nothing is left out, so removing a row twice writes nothing the second time; a figure the platform works out is
 * the recalculation's to empty, never written here.
 */
export function valuesToClear(input: {
  readonly row: RowAddress;
  readonly elements: readonly Pick<TaxonomyElement, 'key' | 'axes'>[];
  readonly stored: readonly DisclosureValue[];
  /** What the company record gives, one entry per row of an element — `null` where it says nothing (`entity-defaults.ts`). */
  readonly given: EntityDefaults;
  /** The elements worked out from others, which nobody writes. */
  readonly derived: ReadonlySet<string>;
}): readonly Omit<DisclosureValueKey, 'reportId'>[] {
  const { row } = input;
  const onAxis = new Set(
    input.elements.flatMap(({ key, axes }) => (axes.includes(row.axis) && !input.derived.has(key) ? [key] : [])),
  );
  const cleared = new Map<string, Omit<DisclosureValueKey, 'reportId'>>();
  const settled = new Set<string>();
  for (const value of input.stored) {
    const inRow = row.member === undefined ? value.ordinal === row.ordinal : value.dimensionKey === row.member;
    if (!inRow || !onAxis.has(value.elementKey)) continue;
    const { elementKey, dimensionKey, ordinal } = value;
    const key = `${elementKey}\n${dimensionKey}\n${ordinal}`;
    if (isAnswered(value)) cleared.set(key, { elementKey, dimensionKey, ordinal });
    else settled.add(key);
  }
  if (row.ordinal !== undefined) {
    for (const [elementKey, perRow] of input.given) {
      const key = `${elementKey}\n${NO_DIMENSION}\n${row.ordinal}`;
      if (!onAxis.has(elementKey) || row.ordinal >= perRow.length || settled.has(key)) continue;
      cleared.set(key, { elementKey, dimensionKey: NO_DIMENSION, ordinal: row.ordinal });
    }
  }
  return [...cleared.values()];
}
