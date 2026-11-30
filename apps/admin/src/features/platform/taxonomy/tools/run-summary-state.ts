import { API_OUTCOME, type ApiFailure, type ApiOutcome } from '@easyesg/contracts';

/**
 * A run's two acts as its summary holds them (task 67.7; UX-123): whether the revert's confirmation is open, and the
 * refusal the last act came to. **One reducer**, because an answered act writes both: a revert's answer closes the
 * confirmation *and* replaces the refusal, and as two `useState`s a revert that succeeded left a refusal an earlier retry
 * raised standing over a run it no longer described (Stage 3's review). Each answer now names the whole next state, so
 * a settled act's success clears whatever an earlier one left.
 */
export const RUN_SUMMARY_EVENT = {
  REVERT_ASKED: 'revert-asked',
  REVERT_CANCELLED: 'revert-cancelled',
  RETRY_SETTLED: 'retry-settled',
  REVERT_SETTLED: 'revert-settled',
} as const;

/** What a settled act answered, or `undefined` where its request threw rather than answering. */
type Answer = ApiOutcome<unknown> | undefined;

export type RunSummaryEvent =
  | { readonly type: typeof RUN_SUMMARY_EVENT.REVERT_ASKED }
  | { readonly type: typeof RUN_SUMMARY_EVENT.REVERT_CANCELLED }
  | { readonly type: typeof RUN_SUMMARY_EVENT.RETRY_SETTLED; readonly outcome: Answer }
  | { readonly type: typeof RUN_SUMMARY_EVENT.REVERT_SETTLED; readonly outcome: Answer };

export interface RunSummaryState {
  readonly confirming: boolean;
  readonly failure: ApiFailure | null;
}

export const INITIAL_RUN_SUMMARY: RunSummaryState = { confirming: false, failure: null };

/** An answer replaces the refusal: a refusal is the new one, a success clears it, and no answer leaves it as it was. */
const failureAfter = (state: RunSummaryState, outcome: Answer): ApiFailure | null => {
  if (outcome === undefined) return state.failure;
  return outcome.status === API_OUTCOME.Ok ? null : outcome;
};

export function runSummaryReducer(state: RunSummaryState, event: RunSummaryEvent): RunSummaryState {
  switch (event.type) {
    case RUN_SUMMARY_EVENT.REVERT_ASKED:
      return { ...state, confirming: true };
    case RUN_SUMMARY_EVENT.REVERT_CANCELLED:
      return { ...state, confirming: false };
    case RUN_SUMMARY_EVENT.RETRY_SETTLED:
      return { confirming: state.confirming, failure: failureAfter(state, event.outcome) };
    case RUN_SUMMARY_EVENT.REVERT_SETTLED:
      return { confirming: false, failure: failureAfter(state, event.outcome) };
  }
}
