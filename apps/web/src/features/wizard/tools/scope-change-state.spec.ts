import { describe, expect, it } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { SESSION_STANDING } from '@/lib/session-standing';
import { FLUSH_FAILURE } from './autosave-state';
import { INITIAL_SCOPE_CHANGE_STATE, SCOPE_CHANGE_EVENT, heldBackBy, scopeChangeReducer } from './scope-change-state';

const UNREACHABLE = { status: API_OUTCOME.Unreachable } as const;

/** A change of the report's modules from the press to its answer (task 301). */
describe('scopeChangeReducer', () => {
  it('waits from the press, with the last refusal gone, until the request leaves', () => {
    const asked = scopeChangeReducer({ waiting: false, failure: UNREACHABLE }, { type: SCOPE_CHANGE_EVENT.ASKED });
    expect(asked).toEqual({ waiting: true, failure: null });
    expect(scopeChangeReducer(asked, { type: SCOPE_CHANGE_EVENT.SENT })).toEqual(INITIAL_SCOPE_CHANGE_STATE);
  });

  it('stops waiting on a failure and keeps it until the question is opened again', () => {
    const failed = scopeChangeReducer(
      { waiting: true, failure: null },
      { type: SCOPE_CHANGE_EVENT.FAILED, failure: UNREACHABLE },
    );
    expect(failed).toEqual({ waiting: false, failure: UNREACHABLE });
    expect(scopeChangeReducer(failed, { type: SCOPE_CHANGE_EVENT.REOPENED })).toEqual(INITIAL_SCOPE_CHANGE_STATE);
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
