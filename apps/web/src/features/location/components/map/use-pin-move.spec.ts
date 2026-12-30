import type { NearbyPoint } from '@easyesg/contracts';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePinMove } from './use-pin-move';

const FROM: NearbyPoint = { latitude: '47.7612', longitude: '27.9289' };
const TO: NearbyPoint = { latitude: '47.250000', longitude: '28.500000' };
const TYPED: NearbyPoint = { latitude: '46.5', longitude: '28.1' };

const held = (point: NearbyPoint | null) => {
  const onPlace = vi.fn();
  const { result, rerender } = renderHook((props: { readonly point: NearbyPoint | null }) => usePinMove({ ...props, onPlace }), {
    initialProps: { point },
  });
  return { onPlace, result, serve: (next: NearbyPoint | null) => rerender({ point: next }) };
};

/** One move of the pin and the way back from it (task 315). */
describe('usePinMove', () => {
  it('remembers where a move took the pin from, and puts it back there', () => {
    const { onPlace, result, serve } = held(FROM);
    act(() => result.current.place(TO));
    serve({ latitude: '47.25', longitude: '28.5' });
    expect(result.current.moved).toBe(true);

    act(() => result.current.undo());
    expect(onPlace.mock.calls).toEqual([[TO], [FROM]]);
    serve(FROM);
    expect(result.current.moved).toBe(false);
  });

  it('has nothing to go back to for a pin put on the map for the first time', () => {
    const { result, serve } = held(null);
    act(() => result.current.place(TO));
    serve(TO);
    expect(result.current.moved).toBe(false);
  });

  it('forgets the move once the site is somewhere else by another way', () => {
    const { onPlace, result, serve } = held(FROM);
    act(() => result.current.place(TO));
    serve(TO);
    serve(TYPED);
    expect(result.current.moved).toBe(false);
    act(() => result.current.undo());
    expect(onPlace).toHaveBeenCalledExactlyOnceWith(TO);
  });

  it('counts no move for a pin put back where it stood', () => {
    const { result } = held(FROM);
    act(() => result.current.place({ latitude: '47.761200', longitude: '27.928900' }));
    expect(result.current.moved).toBe(false);
  });
});
