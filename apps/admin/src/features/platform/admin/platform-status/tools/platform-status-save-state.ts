import { API_OUTCOME, PROBLEM_TYPE, type ApiFailure } from '@easyesg/contracts';

/**
 * A-24's save state (task 233) — the write in flight and the notice that follows. **One reducer**, the shape CLAUDE.md
 * names for values one event moves together: a save starting must retire the last notice, which two `useState`s would
 * each have to remember.
 */
export const PLATFORM_STATUS_NOTICE = {
  DONE: 'done',
  /** Another operator saved first — §5.2's *error — conflict*, drawn as the values in force with a sentence. */
  CHANGED: 'changed',
  REFUSED: 'refused',
} as const;

export type PlatformStatusNotice =
  | { readonly kind: typeof PLATFORM_STATUS_NOTICE.DONE }
  | { readonly kind: typeof PLATFORM_STATUS_NOTICE.CHANGED }
  | { readonly kind: typeof PLATFORM_STATUS_NOTICE.REFUSED; readonly failure: ApiFailure };

export interface PlatformStatusSaveState {
  readonly pending: boolean;
  readonly notice: PlatformStatusNotice | null;
}

export const INITIAL_PLATFORM_STATUS_SAVE_STATE: PlatformStatusSaveState = { pending: false, notice: null };

export const PLATFORM_STATUS_SAVE_EVENT = {
  STARTED: 'started',
  SUCCEEDED: 'succeeded',
  REFUSED: 'refused',
  NOTICE_DISMISSED: 'notice_dismissed',
} as const;

export type PlatformStatusSaveEvent =
  | { readonly type: typeof PLATFORM_STATUS_SAVE_EVENT.STARTED }
  | { readonly type: typeof PLATFORM_STATUS_SAVE_EVENT.SUCCEEDED }
  | { readonly type: typeof PLATFORM_STATUS_SAVE_EVENT.REFUSED; readonly failure: ApiFailure }
  | { readonly type: typeof PLATFORM_STATUS_SAVE_EVENT.NOTICE_DISMISSED };

const isChangedMeanwhile = (failure: ApiFailure): boolean =>
  failure.status === API_OUTCOME.Problem && failure.problem.type === PROBLEM_TYPE.PlatformStatusChanged;

export function platformStatusSaveReducer(
  state: PlatformStatusSaveState,
  event: PlatformStatusSaveEvent,
): PlatformStatusSaveState {
  switch (event.type) {
    case PLATFORM_STATUS_SAVE_EVENT.STARTED:
      // A new save retires the last notice: whatever it said is about to stop being true.
      return { pending: true, notice: null };
    case PLATFORM_STATUS_SAVE_EVENT.SUCCEEDED:
      return state.pending ? { pending: false, notice: { kind: PLATFORM_STATUS_NOTICE.DONE } } : state;
    case PLATFORM_STATUS_SAVE_EVENT.REFUSED:
      if (!state.pending) return state;
      return {
        pending: false,
        notice: isChangedMeanwhile(event.failure)
          ? { kind: PLATFORM_STATUS_NOTICE.CHANGED }
          : { kind: PLATFORM_STATUS_NOTICE.REFUSED, failure: event.failure },
      };
    case PLATFORM_STATUS_SAVE_EVENT.NOTICE_DISMISSED:
      return { ...state, notice: null };
  }
}
