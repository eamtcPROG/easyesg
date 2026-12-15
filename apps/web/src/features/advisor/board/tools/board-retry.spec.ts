import { describe, expect, it } from 'vitest';
import type { BoardClient } from '@easyesg/contracts';
import { BOARD_RETRY_EVENT, INITIAL_BOARD_RETRY, boardRetryReducer } from './board-retry';

const client = (outcome: string): BoardClient =>
  ({ relationshipId: 'r', clientOrganizationId: 'c1', clientName: 'Moara SRL', outcome, rows: [] }) as BoardClient;

describe('boardRetryReducer (task 118.3)', () => {
  it('marks the client out while it is read again', () => {
    expect(
      boardRetryReducer(INITIAL_BOARD_RETRY, { type: BOARD_RETRY_EVENT.STARTED, clientOrganizationId: 'c1' }).pending,
    ).toBe('c1');
  });

  it('keeps a read answer, ends the wait and clears the client from the still-missing', () => {
    const state = boardRetryReducer(
      { pending: 'c1', retried: {}, stillMissing: ['c1'] },
      { type: BOARD_RETRY_EVENT.SETTLED, clientOrganizationId: 'c1', client: client('read') },
    );
    expect(state).toEqual({ pending: null, retried: { c1: client('read') }, stillMissing: [] });
  });

  it('says a client is still missing when the retry reads it unavailable again, or brings no answer', () => {
    const again = boardRetryReducer(
      { pending: 'c1', retried: {}, stillMissing: [] },
      { type: BOARD_RETRY_EVENT.SETTLED, clientOrganizationId: 'c1', client: client('unavailable') },
    );
    expect(again.stillMissing).toEqual(['c1']);
    expect(again.pending).toBeNull();

    const none = boardRetryReducer(again, { type: BOARD_RETRY_EVENT.SETTLED, clientOrganizationId: 'c1', client: null });
    expect(none.stillMissing).toEqual(['c1']);
    expect(none.retried).toEqual(again.retried);
  });
});
