'use client';

import type { DisclosureField, DisclosureValueResponse } from '@easyesg/contracts';
import { useCallback, useMemo, useReducer, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { writeKey } from '../../../tools/autosave-state';
import type { ListRow } from '../../../tools/list-row';
import { highestOrdinal, rowPlaces, withListRows, type RowPlace } from '../../../tools/list-rows';
import {
  INITIAL_LIST_ROWS,
  LIST_ROW_EVENT,
  drawnKey,
  listRowsReducer,
  type AskedRow,
} from '../../../tools/list-rows-state';
import { fieldsOf } from '../../../tools/row-removal';
import type { StepEntry } from '../../../tools/step-layout';
import { useAutosaveActions } from '../../providers/autosave-context';
import { focusAfterRemoval } from '../removal/focus-after-removal';

/**
 * A step's lists as they stand on screen — what was read, with the rows added and removed since (task 313) — and the acts
 * on them. The rules are `tools/list-rows-state.ts`'s; this holds the state and tells the write queue.
 */
export function useListRows({
  fields,
  entries,
  within,
}: {
  /** The step as it was read, by which a removed row is known to be in this read or gone from it. */
  readonly fields: readonly DisclosureField[];
  readonly entries: readonly StepEntry[];
  /** Where the step is drawn, for the focus a removal sends on. */
  readonly within: RefObject<HTMLElement | null>;
}): {
  /** The whole step, rows the reader added included. */
  readonly laid: readonly StepEntry[];
  readonly places: ReadonlyMap<string, RowPlace>;
  readonly keyOf: (row: ListRow) => string;
  readonly asked: AskedRow | null;
  readonly add: (axis: string) => void;
  readonly choose: (row: ListRow, member: string) => void;
  readonly ask: (asked: AskedRow) => void;
  readonly keep: () => void;
  /** The row is off the list: with nothing in it, or with what the api cleared for it. */
  readonly drop: (row: ListRow, cleared?: readonly DisclosureValueResponse[]) => void;
} {
  const [changes, dispatch] = useReducer(listRowsReducer, INITIAL_LIST_ROWS);
  const { rowRemoved } = useAutosaveActions();

  const laid = useMemo(() => withListRows({ entries, changes, read: fields }), [entries, changes, fields]);
  const places = useMemo(() => rowPlaces(laid), [laid]);
  const keyOf = useCallback((row: ListRow) => drawnKey({ row, changes }), [changes]);

  const add = useCallback(
    (axis: string) => dispatch({ type: LIST_ROW_EVENT.ADDED, axis, past: highestOrdinal({ entries, axis }) }),
    [entries],
  );
  const choose = useCallback(
    (row: ListRow, member: string) => dispatch({ type: LIST_ROW_EVENT.CHOSEN, row, member }),
    [],
  );
  const ask = useCallback((asked: AskedRow) => dispatch({ type: LIST_ROW_EVENT.ASKED, ...asked }), []);
  const keep = useCallback(() => dispatch({ type: LIST_ROW_EVENT.KEPT }), []);
  const drop = useCallback(
    (row: ListRow, cleared: readonly DisclosureValueResponse[] = []) => {
      // Drawn before focus moves, so *Add* is where the list now ends.
      flushSync(() => {
        rowRemoved({ committed: cleared, keys: fieldsOf(row).map(writeKey) });
        dispatch({ type: LIST_ROW_EVENT.REMOVED, row, read: fields });
      });
      focusAfterRemoval({ within: within.current, axis: row.axis });
    },
    [fields, rowRemoved, within],
  );

  return { laid, places, keyOf, asked: changes.asked, add, choose, ask, keep, drop };
}
