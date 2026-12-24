import { useMemo, type ActionDispatch } from 'react';
import type { Item } from '../../../tools/editing/edited-rows';
import { SET_ACT_EVENT, type SetActEvent } from '../../../tools/editing/set-acts';
import { SET_EVENT, type SetEvent } from '../../../tools/editing/set-editor';

/** What a row of A-05's tables can ask for, whatever it is a row of. */
export interface RowActs<T> {
  readonly onChange: (item: Item<T>) => void;
  readonly onRemove: (id: string) => void;
  /** Puts back a row the draft took out, as it is in force. */
  readonly onRestore: (item: Item<T>) => void;
  readonly onToggle: (id: string) => void;
}

/**
 * A table's rows' acts (task 295), the same object for as long as the set is on screen: a dispatch never changes, so a
 * row redraws for its own value and never for these.
 *
 * In `shared/` because all three families' boards make them and their rows run them.
 */
export function useRowActs<T, H>(input: {
  readonly dispatch: ActionDispatch<[SetEvent<T, H>]>;
  readonly act: ActionDispatch<[SetActEvent]>;
}): RowActs<T> {
  const { dispatch, act } = input;
  return useMemo(
    () => ({
      onChange: (item) => dispatch({ type: SET_EVENT.ROW_CHANGED, item }),
      onRemove: (id) => dispatch({ type: SET_EVENT.ROW_REMOVED, id }),
      onRestore: (item) => dispatch({ type: SET_EVENT.ROW_ADDED, item }),
      onToggle: (id) => act({ type: SET_ACT_EVENT.ROW_TOGGLED, id }),
    }),
    [dispatch, act],
  );
}
