import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRefreshPoll } from './use-refresh-poll';

/**
 * The poll of a surface the server renders, against a clock (task 311). Its schedule and its state have specs of their
 * own; what is pinned here is that it never runs with no connection, where a refresh is a page load and takes away a
 * half-written invitation nobody pressed anything to lose.
 */
const refresh = vi.fn();
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ refresh }) }));

const INTERVAL = 30_000;
const online = vi.spyOn(navigator, 'onLine', 'get');
const pass = (time: number): void => {
  act(() => {
    vi.advanceTimersByTime(time);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  refresh.mockReset();
  online.mockReturnValue(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useRefreshPoll', () => {
  it('reads the route again each interval', () => {
    renderHook(() => useRefreshPoll({ interval: INTERVAL, failed: false }));
    pass(INTERVAL);
    expect(refresh).toHaveBeenCalledTimes(1);
    pass(INTERVAL);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('runs nothing while the browser has no connection, and goes on once it has', () => {
    renderHook(() => useRefreshPoll({ interval: INTERVAL, failed: false }));
    online.mockReturnValue(false);
    pass(INTERVAL);
    pass(INTERVAL);
    expect(refresh).not.toHaveBeenCalled();

    online.mockReturnValue(true);
    pass(INTERVAL);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
