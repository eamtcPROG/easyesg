import type { DisclosureField } from '@easyesg/contracts';
import { memberOf, rowKey, unnamedRowKey, type ListRow } from './list-row';
import type { RowName } from './row-name';
import { STEP_ENTRY } from './step-layout';

/**
 * What the reader has done to a step's lists since it was read (task 313): rows added, members chosen for rows that had
 * none, and rows removed. **None of it is the report's** — a row is the report's once something is answered in it, and a
 * removal once the api has made it — so it goes with the page.
 */
export interface ListRowsState {
  readonly added: readonly AddedRow[];
  /** The member chosen in a row the read named none for, by the row's key. */
  readonly chosen: Readonly<Record<string, string>>;
  /** The rows of one read that the api has since removed — they stay out of sight until the step is read again. */
  readonly removed: { readonly read: StepRead; readonly keys: readonly string[] } | null;
  /** How many times a row has been removed under a key — see `drawnKey`. */
  readonly takenAway: Readonly<Record<string, number>>;
  /** The row whose removal the reader is being asked about, by the name it bore at the press. */
  readonly asked: AskedRow | null;
}

export interface AskedRow {
  readonly row: ListRow;
  readonly name: RowName;
}

/** A read of the step, told from the next by identity: each read hands the page a new array. */
export type StepRead = readonly DisclosureField[];

export interface AddedRow {
  readonly axis: string;
  /** The ordinal it is answered at on a numbered list; on a named one, only what tells it from its neighbours. */
  readonly at: number;
}

export const INITIAL_LIST_ROWS: ListRowsState = {
  added: [],
  chosen: {},
  removed: null,
  takenAway: {},
  asked: null,
};

/** Named for what happened, never for the field it writes (the root `CLAUDE.md`'s reducer rule). */
export const LIST_ROW_EVENT = {
  ADDED: 'added',
  /** A member was picked for a row that named none. */
  CHOSEN: 'chosen',
  /** *Remove* was pressed on a row whose answers would go with it. */
  ASKED: 'asked',
  /** The reader kept it. */
  KEPT: 'kept',
  /** The row is gone: it was never stored, or the api has cleared it. */
  REMOVED: 'removed',
} as const;

export type ListRowEvent =
  | {
      readonly type: typeof LIST_ROW_EVENT.ADDED;
      readonly axis: string;
      /** The highest ordinal the read holds on the list, or `-1` where its rows carry none. */
      readonly past: number;
    }
  | { readonly type: typeof LIST_ROW_EVENT.CHOSEN; readonly row: ListRow; readonly member: string }
  | { readonly type: typeof LIST_ROW_EVENT.ASKED; readonly row: ListRow; readonly name: RowName }
  | { readonly type: typeof LIST_ROW_EVENT.KEPT }
  | { readonly type: typeof LIST_ROW_EVENT.REMOVED; readonly row: ListRow; readonly read: StepRead };

export function listRowsReducer(state: ListRowsState, event: ListRowEvent): ListRowsState {
  switch (event.type) {
    case LIST_ROW_EVENT.ADDED: {
      // Past every ordinal the read holds, a removed row's among them: until the step is read again, that row is still
      // its neighbours' in the read, and a new one under its number would be taken for it.
      const taken = state.added.filter((row) => row.axis === event.axis).map((row) => row.at);
      return { ...state, added: [...state.added, { axis: event.axis, at: Math.max(event.past, ...taken) + 1 }] };
    }

    case LIST_ROW_EVENT.CHOSEN:
      return { ...state, chosen: { ...state.chosen, [rowKey(event.row)]: event.member } };

    case LIST_ROW_EVENT.ASKED:
      return { ...state, asked: { row: event.row, name: event.name } };

    case LIST_ROW_EVENT.KEPT:
      return { ...state, asked: null };

    case LIST_ROW_EVENT.REMOVED: {
      const { row, read } = event;
      const choosing = keysChoosing({ chosen: state.chosen, row });
      const isGone = (added: AddedRow): boolean =>
        added.axis === row.axis &&
        (row.kind === STEP_ENTRY.GROUP
          ? added.at === row.ordinal
          : added.at === row.added || choosing.has(unnamedRowKey(added)));
      return {
        added: state.added.filter((added) => !isGone(added)),
        chosen: Object.fromEntries(Object.entries(state.chosen).filter(([key]) => !choosing.has(key))),
        removed:
          row.added === undefined
            ? { read, keys: [...(state.removed?.read === read ? state.removed.keys : []), rowKey(row)] }
            : state.removed,
        takenAway: { ...state.takenAway, [rowKey(row)]: (state.takenAway[rowKey(row)] ?? 0) + 1 },
        asked: null,
      };
    }
  }
}

/**
 * Which row on screen is which. A row is itself until it is removed: the blank one in its place carries the same place
 * in the report and is another row, or it would be drawn holding what was typed in the first and never sent. The count
 * outlives the read, so reading the step again is no third row.
 */
export const drawnKey = ({ row, changes }: { readonly row: ListRow; readonly changes: ListRowsState }): string => {
  const times = changes.takenAway[rowKey(row)];
  return times === undefined ? rowKey(row) : `${rowKey(row)} ~${times}`;
};

/**
 * The rows holding the choice of the member a row reports. A row answered after its member was chosen is read back under
 * that member, so the choice outlives the row it was made in — and would name it again, unanswered, once the member is
 * free.
 */
function keysChoosing({
  chosen,
  row,
}: {
  readonly chosen: ListRowsState['chosen'];
  readonly row: ListRow;
}): ReadonlySet<string> {
  const member = row.kind === STEP_ENTRY.CLASSIFICATION ? memberOf(row) : '';
  if (member === '') return new Set();
  return new Set(Object.keys(chosen).filter((key) => chosen[key] === member));
}
