import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { singlePress } from './single-press';

const WAITED = 250;

/** A press on the map told from the first half of a double one (task 315). */
describe('singlePress', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const pressed = () => {
    const onPress = vi.fn<(at: string) => void>();
    return { onPress, presses: singlePress(onPress) };
  };

  it('answers a press once no second one has followed', () => {
    const { onPress, presses } = pressed();
    presses.press('aici');
    vi.advanceTimersByTime(WAITED - 1);
    expect(onPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onPress).toHaveBeenCalledExactlyOnceWith('aici');
  });

  it('answers nothing to two presses together, nor to a third on their heels', () => {
    const { onPress, presses } = pressed();
    for (const at of ['unu', 'doi', 'trei']) {
      presses.press(at);
      vi.advanceTimersByTime(100);
    }
    vi.advanceTimersByTime(1_000);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('answers each of two presses made apart', () => {
    const { onPress, presses } = pressed();
    presses.press('unu');
    vi.advanceTimersByTime(600);
    presses.press('doi');
    vi.advanceTimersByTime(600);
    expect(onPress.mock.calls).toEqual([['unu'], ['doi']]);
  });

  it('answers nothing once the map is gone', () => {
    const { onPress, presses } = pressed();
    presses.press('aici');
    presses.cancel();
    vi.advanceTimersByTime(1_000);
    expect(onPress).not.toHaveBeenCalled();
  });
});
