import { describe, expect, it } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { SESSION_STANDING } from '@/lib/session-standing';
import { FLUSH_FAILURE } from './autosave-state';
import { INITIAL_ACT_STATE, ACT_EVENT, heldBackBy, actReducer } from './act-after-answers-state';

const UNREACHABLE = { status: API_OUTCOME.Unreachable } as const;

/** An act that waits for the answers before it, from the press to its own answer (task 301). */
describe('actReducer', () => {
  it('waits from the press, with the last refusal gone, until the request leaves', () => {
    const asked = actReducer({ waiting: false, failure: UNREACHABLE }, { type: ACT_EVENT.ASKED });
    expect(asked).toEqual({ waiting: true, failure: null });
    expect(actReducer(asked, { type: ACT_EVENT.SENT })).toEqual(INITIAL_ACT_STATE);
  });

  it('stops waiting on a failure and keeps it until the question is opened again', () => {
    const failed = actReducer(
      { waiting: true, failure: null },
      { type: ACT_EVENT.FAILED, failure: UNREACHABLE },
    );
    expect(failed).toEqual({ waiting: false, failure: UNREACHABLE });
    expect(actReducer(failed, { type: ACT_EVENT.REOPENED })).toEqual(INITIAL_ACT_STATE);
  });
});

describe('heldBackBy', () => {
  const session = SESSION_STANDING.HELD;

  it('passes on the api’s refusal of the answers, and says the server was not reached otherwise', () => {
    const problem = { type: 'about:blank', status: 409, title: 'Perioada este blocată' };
    expect(heldBackBy({ session, failure: { kind: FLUSH_FAILURE.REFUSED, problem } })).toEqual({
      status: API_OUTCOME.Problem,
      problem,
    });
    expect(heldBackBy({ session, failure: { kind: FLUSH_FAILURE.UNREACHABLE } })).toEqual(UNREACHABLE);
    // Offline, nothing was sent, so nothing failed.
    expect(heldBackBy({ session, failure: null })).toEqual(UNREACHABLE);
  });

  it('says nothing over an ended session, whose own dialogue does', () => {
    expect(heldBackBy({ session: SESSION_STANDING.ENDED, failure: null })).toBeNull();
    expect(heldBackBy({ session: SESSION_STANDING.ENDED, failure: { kind: FLUSH_FAILURE.UNREACHABLE } })).toBeNull();
  });
});
