import { API_OUTCOME, type ApiFailure } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { INITIAL_RUN_SUMMARY, RUN_SUMMARY_EVENT, runSummaryReducer } from './run-summary-state';

const REFUSED = { status: API_OUTCOME.Unreachable } as ApiFailure;
const OK = { status: API_OUTCOME.Ok, value: undefined, messages: [] };

describe('a run summary’s two acts (task 67.7)', () => {
  it('clears a refusal an earlier retry left once a revert succeeds, and closes the confirmation', () => {
    const refused = runSummaryReducer(INITIAL_RUN_SUMMARY, { type: RUN_SUMMARY_EVENT.RETRY_SETTLED, outcome: REFUSED });
    expect(refused.failure).toBe(REFUSED);
    const asked = runSummaryReducer(refused, { type: RUN_SUMMARY_EVENT.REVERT_ASKED });
    expect(asked).toEqual({ confirming: true, failure: REFUSED });
    expect(runSummaryReducer(asked, { type: RUN_SUMMARY_EVENT.REVERT_SETTLED, outcome: OK })).toEqual({
      confirming: false,
      failure: null,
    });
  });

  it('shows a refused revert as the refusal, with the confirmation closed', () => {
    const asked = runSummaryReducer(INITIAL_RUN_SUMMARY, { type: RUN_SUMMARY_EVENT.REVERT_ASKED });
    expect(runSummaryReducer(asked, { type: RUN_SUMMARY_EVENT.REVERT_SETTLED, outcome: REFUSED })).toEqual({
      confirming: false,
      failure: REFUSED,
    });
  });

  it('clears a refusal once a retry succeeds', () => {
    const refused = { confirming: false, failure: REFUSED };
    expect(runSummaryReducer(refused, { type: RUN_SUMMARY_EVENT.RETRY_SETTLED, outcome: OK }).failure).toBeNull();
  });

  it('closes the confirmation on a request that threw, keeping what was known', () => {
    const state = { confirming: true, failure: REFUSED };
    expect(runSummaryReducer(state, { type: RUN_SUMMARY_EVENT.REVERT_SETTLED, outcome: undefined })).toEqual({
      confirming: false,
      failure: REFUSED,
    });
  });

  it('closes the confirmation when cancelled, and leaves the refusal', () => {
    const state = { confirming: true, failure: REFUSED };
    expect(runSummaryReducer(state, { type: RUN_SUMMARY_EVENT.REVERT_CANCELLED })).toEqual({ confirming: false, failure: REFUSED });
  });
});
