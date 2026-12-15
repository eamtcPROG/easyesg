import { BOARD_CLIENT_OUTCOME, type BoardClient } from '@easyesg/contracts';

/**
 * S-42's retries (task 118.3; the board's *partial* state, D-15): which client is being read again, the answers each
 * retry brought, and the clients a retry still could not read. **One reducer, because one event writes all three** —
 * a settled retry ends the wait, keeps its answer and marks the client still missing or not, and three `useState`s
 * would each have to be told (root `CLAUDE.md`, "Values that change together").
 */
export const BOARD_RETRY_EVENT = { STARTED: 'started', SETTLED: 'settled' } as const;

export interface BoardRetryState {
  /** The client being read again, or none. One at a time: the buttons are disabled while one is out. */
  readonly pending: string | null;
  /** Each client read again, by organization id — `boardShape`'s `retried`, which replaces its first answer. */
  readonly retried: Readonly<Record<string, BoardClient>>;
  /** Clients whose last retry was answered with nothing readable — said beside their button. */
  readonly stillMissing: readonly string[];
}

export type BoardRetryEvent =
  | { readonly type: typeof BOARD_RETRY_EVENT.STARTED; readonly clientOrganizationId: string }
  | {
      readonly type: typeof BOARD_RETRY_EVENT.SETTLED;
      readonly clientOrganizationId: string;
      /** The client's entry, read or unavailable again; null where no answer arrived. */
      readonly client: BoardClient | null;
    };

export const INITIAL_BOARD_RETRY: BoardRetryState = { pending: null, retried: {}, stillMissing: [] };

export function boardRetryReducer(state: BoardRetryState, event: BoardRetryEvent): BoardRetryState {
  switch (event.type) {
    case BOARD_RETRY_EVENT.STARTED:
      return { ...state, pending: event.clientOrganizationId };
    case BOARD_RETRY_EVENT.SETTLED: {
      const others = state.stillMissing.filter((id) => id !== event.clientOrganizationId);
      // An entry answered, even *unavailable* again, is the latest word on the client and replaces the first.
      const retried =
        event.client === null ? state.retried : { ...state.retried, [event.clientOrganizationId]: event.client };
      const answered = event.client !== null && event.client.outcome === BOARD_CLIENT_OUTCOME.READ;
      return {
        pending: null,
        retried,
        stillMissing: answered ? others : [...others, event.clientOrganizationId],
      };
    }
    default: {
      const unhandled: never = event;
      throw new Error(`Unhandled board retry event: ${JSON.stringify(unhandled)}`);
    }
  }
}
