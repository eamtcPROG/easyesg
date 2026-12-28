'use client';

import type { ReportScope } from '@easyesg/contracts';
import { useCallback, useEffect, useReducer, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { useRouter } from '@/i18n/navigation';
import { API_OUTCOME, type ApiFailure } from '@/lib/api-outcome';
import { changeScopeAction } from '../../actions/actions';
import { flushIsBlocked, isSettled } from '../../tools/autosave-state';
import {
  INITIAL_SCOPE_CHANGE_STATE,
  SCOPE_CHANGE_EVENT,
  heldBackBy,
  scopeChangeReducer,
} from '../../tools/scope-change-state';
import { useAutosaveActions, useAutosaveNow, useAutosaveSelector } from '../providers/autosave-context';

export interface ScopeChangeRequest {
  /** The ask is waiting on unsent answers, or on the api. */
  readonly busy: boolean;
  /** What to say of the last ask that did not go through, until the next. */
  readonly failure: ApiFailure | null;
  readonly change: () => void;
  /** Lets the last refusal go, as the question is opened again. */
  readonly reopen: () => void;
}

/**
 * Changing which modules a report carries (UC-192), **after what the wizard holds unsent** (task 301; UX-37;
 * `architecture.md` §12.5.6's task-301 row). The api judges an answer by the scope it finds, so one still on its way
 * is refused once the scope has moved: B1's basis for preparation, which opening B1 saves, when the module is added;
 * and the reader's last answer in C1 … C9 when it is removed.
 *
 * **Where those answers cannot go, neither does the change**, and the reader is told why (`heldBackBy`): made anyway,
 * it would leave them waiting under a scope that refuses them.
 *
 * **The wait is an effect**, the check's own arrangement (`use-check-report.ts`): the queue drains on its own schedule,
 * after the press. An ask still waiting when the reader leaves the step goes with it, and the report stays as it was.
 *
 * In `components/shared/` because the module list adds and the bar removes, by the one rule.
 */
export function useScopeChange({
  reportId,
  scope,
  landing,
}: {
  readonly reportId: string;
  readonly scope: ReportScope;
  /** Where the reader is taken once the report carries the new scope. */
  readonly landing: string;
}): ScopeChangeRequest {
  const { retry } = useAutosaveActions();
  const queueNow = useAutosaveNow();
  const router = useRouter();
  const [{ waiting, failure }, dispatch] = useReducer(scopeChangeReducer, INITIAL_SCOPE_CHANGE_STATE);
  const [sending, startTransition] = useTransition();
  // The queue is followed only by an ask that waits on it (task 276.2), so an answer's way out draws neither control.
  const settled = useAutosaveSelector((queue) => waiting && isSettled(queue));
  const blocked = useAutosaveSelector((queue) => waiting && flushIsBlocked(queue));

  const send = useCallback(() => {
    dispatch({ type: SCOPE_CHANGE_EVENT.SENT });
    startTransition(async () => {
      const outcome = await answerOrUnreachable(changeScopeAction({ reportId, scope }));
      if (outcome.status === API_OUTCOME.Ok) router.push(landing);
      else dispatch({ type: SCOPE_CHANGE_EVENT.FAILED, failure: outcome });
    });
  }, [reportId, scope, landing, router]);

  const change = useCallback(() => {
    dispatch({ type: SCOPE_CHANGE_EVENT.ASKED });
    // UX-37's *sent first*: another attempt now, rather than on the queue's own backoff.
    retry();
  }, [retry]);

  const reopen = useCallback(() => dispatch({ type: SCOPE_CHANGE_EVENT.REOPENED }), []);

  // An ask moves when the queue does. **Read as it stands now, not as this render saw it**: a press over a standing
  // failure clears that failure in the same breath, and the render that starts the wait still holds the old one.
  useEffect(() => {
    if (!waiting) return;
    const queue = queueNow();
    if (flushIsBlocked(queue)) dispatch({ type: SCOPE_CHANGE_EVENT.FAILED, failure: heldBackBy(queue) });
    else if (isSettled(queue)) send();
  }, [waiting, settled, blocked, queueNow, send]);

  return { busy: waiting || sending, failure, change, reopen };
}
