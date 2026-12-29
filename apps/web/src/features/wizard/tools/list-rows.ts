import { DISCLOSURE_STATE, type DisclosureField } from '@easyesg/contracts';
import { isListRow, memberOf, rowKey, unnamedRowKey, type ListRow } from './list-row';
import type { AddedRow, ListRowsState, StepRead } from './list-rows-state';
import { STEP_ENTRY, type StepClassificationEntry, type StepEntry, type StepGroupEntry } from './step-layout';

/**
 * The step's lists as the reader has them (tasks 36.2, 313): the rows it was read with, less those removed since, and
 * after them the ones added. **An added row is the screen's until it is answered**: written on the press, it would be a
 * site nobody described, met again on every later visit.
 *
 * **A list is never left with nothing to answer.** Where its last row was removed one blank row stands in its place,
 * which is what the api serves a list that holds none. The same array where the reader has changed nothing.
 */
export function withListRows({
  entries,
  changes,
  read,
}: {
  readonly entries: readonly StepEntry[];
  readonly changes: ListRowsState;
  /** The fields the entries were laid out from, by which a removed row is known to be in this read or gone from it. */
  readonly read: StepRead;
}): readonly StepEntry[] {
  const gone = new Set(changes.removed?.read === read ? changes.removed.keys : []);
  const rows = entries.filter(isListRow);
  const axes = new Set(rows.map((row) => row.axis));
  const changed = [...axes].filter(
    (axis) =>
      changes.added.some((row) => row.axis === axis) ||
      rows.some((row) => row.axis === axis && (gone.has(rowKey(row)) || rowKey(row) in changes.chosen)),
  );
  if (changed.length === 0) return entries;

  return changed.reduce<readonly StepEntry[]>((laid, axis) => {
    const served = rows.filter((row) => row.axis === axis);
    const last = served.at(-1);
    if (last === undefined) return laid;
    const standing = served.filter((row) => !gone.has(rowKey(row))).map((row) => withChoice({ row, changes }));
    const added = changes.added
      .filter((row) => row.axis === axis)
      .map((row) => addedRow({ template: last, row, changes }))
      .filter((row) => !isServed({ row, served }));
    const list = [...standing, ...added];
    // In one piece where its last row stood, so the list after it keeps its place.
    const at = laid.indexOf(last) + 1;
    return [
      ...laid.slice(0, at).filter((entry) => !(isListRow(entry) && entry.axis === axis)),
      ...(list.length === 0 ? [blankOf(last)] : list),
      ...laid.slice(at),
    ];
  }, entries);
}

/** The highest ordinal the read holds on a list, `-1` where its rows carry none — what an added row goes past. */
export const highestOrdinal = ({ entries, axis }: { readonly entries: readonly StepEntry[]; readonly axis: string }): number =>
  Math.max(-1, ...entries.map((entry) => (entry.kind === STEP_ENTRY.GROUP && entry.axis === axis ? entry.ordinal : -1)));

/** Where a row stands in its list, counted from 1 as its title counts it, and how many the list shows. */
export interface RowPlace {
  readonly position: number;
  readonly of: number;
}

/**
 * Every row's place by its key. **Counted along the list and never read off the ordinal**, which is where a row is
 * stored: removing the first of two sites leaves one site, not *Site 2* (task 313).
 */
export function rowPlaces(entries: readonly StepEntry[]): ReadonlyMap<string, RowPlace> {
  const lists = new Map<string, ListRow[]>();
  for (const row of entries.filter(isListRow)) lists.set(row.axis, [...(lists.get(row.axis) ?? []), row]);
  return new Map(
    [...lists.values()].flatMap((list) =>
      list.map((row, index) => [rowKey(row), { position: index + 1, of: list.length }] as const),
    ),
  );
}

/**
 * Every member a list's rows report, one chosen on screen among them (task 36.5). The picker offers what is left: two
 * rows under one pollutant are one row to the store, and the second would write over the first.
 */
export const membersTaken = ({ entries, axis }: { readonly entries: readonly StepEntry[]; readonly axis: string }): ReadonlySet<string> =>
  new Set(
    entries.flatMap((entry) => {
      if (entry.kind !== STEP_ENTRY.CLASSIFICATION || entry.axis !== axis) return [];
      const member = memberOf(entry);
      return member === '' ? [] : [member];
    }),
  );

/** Whether a row is its list's last, which carries *Add*: a list offers it once, not once per row. */
export const isLastRow = ({ entries, row }: { readonly entries: readonly StepEntry[]; readonly row: ListRow }): boolean => {
  const last = entries.filter(isListRow).findLast((entry) => entry.axis === row.axis);
  return last !== undefined && rowKey(last) === rowKey(row);
};

/** A row the read named no member for, with the one chosen in it since. */
const withChoice = ({ row, changes }: { readonly row: ListRow; readonly changes: ListRowsState }): ListRow => {
  const chosen = changes.chosen[rowKey(row)];
  return chosen === undefined || row.kind === STEP_ENTRY.GROUP ? row : { ...row, chosen };
};

/** An added row as the last of its list asks it, holding nothing of that row. */
function addedRow({
  template,
  row,
  changes,
}: {
  readonly template: ListRow;
  readonly row: AddedRow;
  readonly changes: ListRowsState;
}): ListRow {
  if (template.kind === STEP_ENTRY.GROUP) return { ...blankRow(template, row.at), added: row.at };
  return { ...unnamedRow(template), added: row.at, chosen: changes.chosen[unnamedRowKey(row)] };
}

/** Whether the read already holds an added row: it was answered, and the step has been read again since. */
const isServed = ({ row, served }: { readonly row: ListRow; readonly served: readonly ListRow[] }): boolean =>
  served.some((one) =>
    one.kind === STEP_ENTRY.GROUP
      ? row.kind === STEP_ENTRY.GROUP && one.ordinal === row.ordinal
      : row.kind === STEP_ENTRY.CLASSIFICATION && one.dimensionKey !== '' && one.dimensionKey === memberOf(row),
  );

const blankOf = (template: ListRow): ListRow =>
  template.kind === STEP_ENTRY.GROUP ? blankRow(template, 0) : unnamedRow(template);

/**
 * A blank row of a numbered list, at `ordinal` — what *Add a site* draws before anything is typed into it. **It takes the
 * questions of the row it copies and nothing else of it**: neither its answers nor its name, and no default either, since
 * the record's sites are the rows already served.
 */
export function blankRow(template: StepGroupEntry, ordinal: number): StepGroupEntry {
  return {
    kind: STEP_ENTRY.GROUP,
    axis: template.axis,
    ordinal,
    fields: template.fields.map((field) => ({ ...blankCell(field), ordinal })),
  };
}

/**
 * A blank row of a list named by member. **It names none**: a numbered list's new row is *site 3* the moment it appears,
 * and this one's is a question — *which pollutant?* — with no key, and nothing written, until it is answered.
 */
const unnamedRow = (template: StepClassificationEntry): StepClassificationEntry => ({
  kind: STEP_ENTRY.CLASSIFICATION,
  axis: template.axis,
  dimensionKey: '',
  fields: template.fields.map((field) => ({ ...blankCell(field), dimensionKey: '' })),
});

/** One question with nothing answered: the element's shape alone. */
const blankCell = (field: DisclosureField): DisclosureField => ({
  ...field,
  dimensionLabel: null,
  valueNumeric: null,
  valueText: null,
  valueBoolean: null,
  valueDate: null,
  unitCode: null,
  // A row added after a gap somebody declared is not itself one.
  state: DISCLOSURE_STATE.MISSING,
  notAvailableReason: null,
  carriedForward: false,
  fromRecord: false,
  defaultValue: null,
});
