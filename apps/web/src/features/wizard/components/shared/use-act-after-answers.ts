'use client';

import { useCallback, useEffect, useReducer, useTransition } from 'react';
import { API_OUTCOME, type ApiFailure, type ApiOutcome } from '@/lib/api-outcome';
import { ACT_EVENT, INITIAL_ACT_STATE, actReducer, heldBackBy } from '../../tools/act-after-answers-state';
import { flushIsBlocked, isSettled } from '../../tools/autosave-state';
import { useAutosaveActions, useAutosaveNow, useAutosaveSelector } from '../providers/autosave-context';

export interface ActAfterAnswers {
  /** The ask is waiting on unsent answers, or on the api. */
  readonly busy: boolean;
  /** What to say of the last ask that did not go through, until the next. */
  readonly failure: ApiFailure | null;
  readonly ask: () => void;
  /** Lets the last refusal go, as the question is opened again. */
  readonly reopen: () => void;
}

/**
 * An act that moves what the api judges an answer by, **made after what the wizard holds unsent** (tasks 301, 313;
 * UX-37; `architecture.md` §12.5.6's task-301 row). An answer still on its way when a module leaves the report is
 * refused, and one about a row that has just been removed makes the row again.
 *
 * **Where those answers cannot go, neither does the act**, and the reader is told why (`heldBackBy`): made anyway, it
 * would leave them waiting to undo it.
 *
 * **The wait is an effect**, the check's own arrangement (`use-check-report.ts`): the queue drains on its own schedule,
 * after the press. An ask still waiting when the reader leaves the step goes with it, and the report stays as it was.
 *
 * In `components/shared/` because two acts take it: a change of the report's modules, beside this file, and a row's
 * removal, in `fields/removal/`. **Both callbacks are memoized by the caller**, since the wait follows them.
 */
export function useActAfterAnswers<T>({
  act,
  onDone,
}: {
  /** The request itself, through `answerOrUnreachable`. */
  readonly act: () => Promise<ApiOutcome<T>>;
  readonly onDone: (value: T) => void;
}): ActAfterAnswers {
  const { retry } = useAutosaveActions();
  const queueNow = useAutosaveNow();
  const [{ waiting, failure }, dispatch] = useReducer(actReducer, INITIAL_ACT_STATE);
  const [sending, startTransition] = useTransition();
  // The queue is followed only by an ask that waits on it (task 276.2), so an answer's way out draws no control.
  const settled = useAutosaveSelector((queue) => waiting && isSettled(queue));
  const blocked = useAutosaveSelector((queue) => waiting && flushIsBlocked(queue));

  const send = useCallback(() => {
    dispatch({ type: ACT_EVENT.SENT });
    startTransition(async () => {
      const outcome = await act();
      if (outcome.status === API_OUTCOME.Ok) onDone(outcome.value);
      else dispatch({ type: ACT_EVENT.FAILED, failure: outcome });
    });
  }, [act, onDone]);

  const ask = useCallback(() => {
    dispatch({ type: ACT_EVENT.ASKED });
    // UX-37's *sent first*: another attempt now, rather than on the queue's own backoff.
    retry();
  }, [retry]);

  const reopen = useCallback(() => dispatch({ type: ACT_EVENT.REOPENED }), []);

  // An ask moves when the queue does. **Read as it stands now, not as this render saw it**: a press over a standing
  // failure clears that failure in the same breath, and the render that starts the wait still holds the old one.
  useEffect(() => {
    if (!waiting) return;
    const queue = queueNow();
    if (flushIsBlocked(queue)) dispatch({ type: ACT_EVENT.FAILED, failure: heldBackBy(queue) });
    else if (isSettled(queue)) send();
  }, [waiting, settled, blocked, queueNow, send]);

  return { busy: waiting || sending, failure, ask, reopen };
}
