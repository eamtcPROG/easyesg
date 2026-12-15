import { describe, expect, it } from 'vitest';
import { PROBLEM_TYPE, type ApiFailure } from '@easyesg/contracts';
import {
  INITIAL_PLATFORM_STATUS_SAVE_STATE,
  PLATFORM_STATUS_SAVE_EVENT,
  platformStatusSaveReducer,
} from './platform-status-save-state';

const problem = (type: string): ApiFailure => ({
  status: 'problem',
  problem: { type, title: 'Refused', detail: 'Refused, and why.', status: 409 },
});

const pending = platformStatusSaveReducer(INITIAL_PLATFORM_STATUS_SAVE_STATE, {
  type: PLATFORM_STATUS_SAVE_EVENT.STARTED,
});

describe('A-24’s save state (task 233)', () => {
  it('retires the last notice when a save starts, and says it was saved when it succeeds', () => {
    const done = platformStatusSaveReducer(pending, { type: PLATFORM_STATUS_SAVE_EVENT.SUCCEEDED });
    expect(done).toEqual({ pending: false, notice: { kind: 'done' } });
    expect(platformStatusSaveReducer(done, { type: PLATFORM_STATUS_SAVE_EVENT.STARTED })).toEqual({
      pending: true,
      notice: null,
    });
  });

  it('draws a colleague’s save as the conflict state, and any other refusal as the api worded it', () => {
    expect(
      platformStatusSaveReducer(pending, {
        type: PLATFORM_STATUS_SAVE_EVENT.REFUSED,
        failure: problem(PROBLEM_TYPE.PlatformStatusChanged),
      }),
    ).toEqual({ pending: false, notice: { kind: 'changed' } });

    const refusal = problem('https://easyesg.md/problems/validation-failed');
    expect(
      platformStatusSaveReducer(pending, { type: PLATFORM_STATUS_SAVE_EVENT.REFUSED, failure: refusal }),
    ).toEqual({ pending: false, notice: { kind: 'refused', failure: refusal } });
  });

  it('ignores an answer with no save in flight, and closes a notice when dismissed', () => {
    expect(
      platformStatusSaveReducer(INITIAL_PLATFORM_STATUS_SAVE_STATE, { type: PLATFORM_STATUS_SAVE_EVENT.SUCCEEDED }),
    ).toBe(INITIAL_PLATFORM_STATUS_SAVE_STATE);
    const done = platformStatusSaveReducer(pending, { type: PLATFORM_STATUS_SAVE_EVENT.SUCCEEDED });
    expect(platformStatusSaveReducer(done, { type: PLATFORM_STATUS_SAVE_EVENT.NOTICE_DISMISSED }).notice).toBeNull();
  });
});
