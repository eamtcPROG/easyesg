import type { RemoveDisclosureRowRequest } from '@easyesg/contracts';
import { isAnswered } from '@easyesg/validation';
import { answerOf } from './answers-held';
import type { AutosaveState } from './autosave-state';
import { heldAnswerIn } from './held-answer';
import { memberOf, type ListRow } from './list-row';
import { STEP_ENTRY } from './step-layout';

/** What a press of *Remove* does to a row (task 313). */
export const ROW_REMOVAL = {
  /** The list's one row, holding nothing: there is nothing to take away. */
  NOT_OFFERED: 'not_offered',
  /** It was never stored and holds nothing, so it goes with no question. */
  AT_ONCE: 'at_once',
  /** Answers go with it, here or on another step, so the reader is asked first (UX-70). */
  ASKED: 'asked',
} as const;

export type RowRemoval = (typeof ROW_REMOVAL)[keyof typeof ROW_REMOVAL];

/**
 * **A row the step was read with is always asked about, though it looks empty here**: a site is one row across B1 and
 * B5, and its invoice lines are the calculator's, so this step cannot say that nothing goes with it. Only a row added
 * since is known to be this page's alone.
 */
export function rowRemoval({
  row,
  of,
  answered,
}: {
  readonly row: ListRow;
  /** How many rows the list shows. */
  readonly of: number;
  readonly answered: boolean;
}): RowRemoval {
  if (answered) return ROW_REMOVAL.ASKED;
  if (of === 1) return ROW_REMOVAL.NOT_OFFERED;
  return mayHoldMore(row) ? ROW_REMOVAL.ASKED : ROW_REMOVAL.AT_ONCE;
}

/** Whether the report may hold something of a row beyond what this step shows: one it was read with, by number or name. */
const mayHoldMore = (row: ListRow): boolean =>
  row.kind === STEP_ENTRY.GROUP ? row.added === undefined : row.dimensionKey !== '';

/** The row as the api takes it away: by its ordinal on a numbered list, by its member on a named one. */
export const removedRowOf = (row: ListRow): RemoveDisclosureRowRequest =>
  row.kind === STEP_ENTRY.GROUP ? { axis: row.axis, ordinal: row.ordinal } : { axis: row.axis, member: memberOf(row) };

/**
 * Whether anything is answered in a row as it stands now — stored, on its way or refused. **What the company's record
 * offers counts**: the step answers with it on arrival, so a row showing it is not an empty one.
 */
export const rowHoldsAnswer = ({ state, row }: { readonly state: AutosaveState; readonly row: ListRow }): boolean =>
  fieldsOf(row).some((field) => {
    const held = heldAnswerIn(state, field);
    return held.defaultValue !== null || isAnswered(answerOf(held));
  });

/** A row's questions as they are asked: a row added to a named list asks them of the member chosen in it. */
export const fieldsOf = (row: ListRow): ListRow['fields'] =>
  row.kind === STEP_ENTRY.GROUP
    ? row.fields
    : row.fields.map((field) => ({ ...field, dimensionKey: memberOf(row) }));
