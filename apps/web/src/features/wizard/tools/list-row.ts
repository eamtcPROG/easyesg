import { STEP_ENTRY, type StepClassificationEntry, type StepEntry, type StepGroupEntry } from './step-layout';

/**
 * A row of a list the reporter fills in (task 313) — one of B1's sites or subsidiaries, or one pollutant, kind of waste
 * or country: what *Add* puts on a step and *Remove* takes off it.
 */
export type ListRow = StepGroupEntry | StepClassificationEntry;

export const isListRow = (entry: StepEntry): entry is ListRow =>
  entry.kind === STEP_ENTRY.GROUP || entry.kind === STEP_ENTRY.CLASSIFICATION;

/** The member a row reports — the one it was read under or, until an answer is stored, the one chosen on screen. */
export const memberOf = (row: StepClassificationEntry): string =>
  row.dimensionKey === '' ? (row.chosen ?? '') : row.dimensionKey;

/** An added row that names no member yet. Members are names, so a number with this mark is none of them. */
export const unnamedRowKey = (row: { readonly axis: string; readonly at: number }): string => `${row.axis} +${row.at}`;

/**
 * What tells a row from its neighbours, on the step and to React: its number on a numbered list, its member on a named
 * one. **Two added rows may name no member at once**, and each keeps the one chosen in it, so those are told apart by the
 * number they were added under.
 */
export function rowKey(row: ListRow): string {
  if (row.kind === STEP_ENTRY.GROUP) return `${row.axis} ${row.ordinal}`;
  if (row.added !== undefined) return unnamedRowKey({ axis: row.axis, at: row.added });
  return `${row.axis} ${row.dimensionKey}`;
}
