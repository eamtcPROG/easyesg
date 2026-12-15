import { EVENT_NAME } from '@easyesg/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FrameHub } from './frame-hub';
import { DEMAND_GRACE, wantWhileDemanded } from './want-while-demanded';

let visibility: DocumentVisibilityState = 'visible';
const turnTab = (to: DocumentVisibilityState) => {
  visibility = to;
  document.dispatchEvent(new Event('visibilitychange'));
};

/** A connection the case reads: what it was last told, and how often it was told anything new. */
const harness = () => {
  const hub = new FrameHub();
  const told: boolean[] = [];
  wantWhileDemanded({
    hub,
    connection: {
      want: (wanted) => {
        if (told.at(-1) !== wanted) told.push(wanted);
      },
    },
  });
  const surface = () => hub.subscribe(EVENT_NAME.ACCESS_CHANGED, () => undefined);
  return { told, surface };
};

/** When the tab's socket is wanted (tasks 149, 276.4): while a surface subscribes and the tab is on screen. */
describe('wantWhileDemanded', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('wants it from the first surface, and not once the last has been gone a moment', () => {
    const { told, surface } = harness();
    expect(told).toEqual([]);

    const leave = surface();
    expect(told).toEqual([true]);
    leave();
    vi.advanceTimersByTime(DEMAND_GRACE - 1);
    expect(told).toEqual([true]);
    vi.advanceTimersByTime(1);
    expect(told).toEqual([true, false]);
  });

  it('keeps it across a frame that is drawn again — every surface gone, and back at once', () => {
    const { told, surface } = harness();
    const leave = surface();
    leave();
    vi.advanceTimersByTime(DEMAND_GRACE - 1);
    surface();
    vi.advanceTimersByTime(DEMAND_GRACE * 10);
    expect(told).toEqual([true]);
  });

  it('lets it go at once when the tab is hidden, a surface subscribing or not, and wants it again when shown', () => {
    const { told, surface } = harness();
    const leave = surface();
    turnTab('hidden');
    expect(told).toEqual([true, false]);
    turnTab('visible');
    expect(told).toEqual([true, false, true]);

    leave();
    turnTab('hidden');
    expect(told).toEqual([true, false, true, false]);
    // Nothing subscribes any more: a tab shown again opens nothing for it.
    turnTab('visible');
    vi.advanceTimersByTime(DEMAND_GRACE * 2);
    expect(told).toEqual([true, false, true, false]);
  });

  it('wants nothing for a surface drawn while the tab is hidden, until it is shown', () => {
    const { told, surface } = harness();
    turnTab('hidden');
    surface();
    expect(told.filter(Boolean)).toEqual([]);
    turnTab('visible');
    expect(told.at(-1)).toBe(true);
  });
});
