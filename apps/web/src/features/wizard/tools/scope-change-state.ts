import { API_OUTCOME, type ApiFailure } from '@/lib/api-outcome';
import { SESSION_STANDING } from '@/lib/session-standing';
import { FLUSH_FAILURE, type AutosaveState } from './autosave-state';

/**
 * A change of the report's modules, from the press to its answer (task 301; `architecture.md` §12.5.6's task-301 row) —
 * as one value and the events that move it, because a press starts the wait and clears the last refusal at once.
 *
 * **What the wizard holds unsent goes first**, as *Check my report* sends it (UX-37): the api judges each answer by the
 * scope it finds, so one still on its way when the scope moves is refused. The request itself is the caller's
 * transition; what is kept here is the wait before it and the refusal after it.
 */
export interface ScopeChangeState {
  /** Asked for, and waiting for the queue to settle. */
  readonly waiting: boolean;
  /** What to say of the last ask that did not go through, until the next one — `null` where there is nothing to say. */
  readonly failure: ApiFailure | null;
}

export const INITIAL_SCOPE_CHANGE_STATE: ScopeChangeState = { waiting: false, failure: null };

/** Named for what happened, never for the field it writes (the root `CLAUDE.md`'s reducer rule). */
export const SCOPE_CHANGE_EVENT = {
  ASKED: 'asked',
  /** The queue settled, and the request left. */
  SENT: 'sent',
  /** The ask is over without the change: the api refused it, or the answers before it could not go. */
  FAILED: 'failed',
  /** The reader opened the question afresh, so the last refusal is no longer about it. */
  REOPENED: 'reopened',
} as const;

export type ScopeChangeEvent =
  | { readonly type: typeof SCOPE_CHANGE_EVENT.ASKED }
  | { readonly type: typeof SCOPE_CHANGE_EVENT.SENT }
  | { readonly type: typeof SCOPE_CHANGE_EVENT.FAILED; readonly failure: ApiFailure | null }
  | { readonly type: typeof SCOPE_CHANGE_EVENT.REOPENED };

export function scopeChangeReducer(_state: ScopeChangeState, event: ScopeChangeEvent): ScopeChangeState {
  switch (event.type) {
    case SCOPE_CHANGE_EVENT.ASKED:
      return { waiting: true, failure: null };
    case SCOPE_CHANGE_EVENT.SENT:
    case SCOPE_CHANGE_EVENT.REOPENED:
      return INITIAL_SCOPE_CHANGE_STATE;
    case SCOPE_CHANGE_EVENT.FAILED:
      return { waiting: false, failure: event.failure };
  }
}

/**
 * What a change is told when the answers before it cannot go: the api's own refusal of them where it gave one — a lock,
 * an archived company, which would refuse the change alike — and otherwise that the server was not reached. **Nothing
 * where the session has ended**: the dialogue over the step says so, and the reader asks again once signed in, as they
 * do for a step change (task 92).
 */
export const heldBackBy = (queue: Pick<AutosaveState, 'failure' | 'session'>): ApiFailure | null => {
  if (queue.session === SESSION_STANDING.ENDED) return null;
  return queue.failure?.kind === FLUSH_FAILURE.REFUSED
    ? { status: API_OUTCOME.Problem, problem: queue.failure.problem }
    : { status: API_OUTCOME.Unreachable };
};
