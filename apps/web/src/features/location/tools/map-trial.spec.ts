import { describe, expect, it } from 'vitest';
import { MAP_TRIAL_EVENT, mapTrialReducer, startingTrial, type MapTrialEvent } from './map-trial';
import { MAP_FAULT } from './site-standing';

const after = (...events: readonly MapTrialEvent[]) => events.reduce(mapTrialReducer, startingTrial);

/** One try at a site's map (tasks 292, 315): what it met, and whether the larger one stands open over it. */
describe('mapTrialReducer', () => {
  it('opens the larger map and closes it', () => {
    expect(after({ kind: MAP_TRIAL_EVENT.ENLARGED })).toMatchObject({ larger: true });
    expect(after({ kind: MAP_TRIAL_EVENT.ENLARGED }, { kind: MAP_TRIAL_EVENT.CLOSED })).toEqual(startingTrial);
  });

  it('closes the larger map with the fault that ended it, which the card then says', () => {
    expect(after({ kind: MAP_TRIAL_EVENT.ENLARGED }, { kind: MAP_TRIAL_EVENT.FAILED, fault: MAP_FAULT.UNREACHABLE })).toEqual({
      attempt: 0,
      fault: MAP_FAULT.UNREACHABLE,
      larger: false,
    });
  });

  it('starts again from nothing, counted', () => {
    expect(after({ kind: MAP_TRIAL_EVENT.FAILED, fault: MAP_FAULT.UNREACHABLE }, { kind: MAP_TRIAL_EVENT.TRIED_AGAIN })).toEqual({
      attempt: 1,
      fault: null,
      larger: false,
    });
  });
});
