import { describe, expect, it, vi } from 'vitest';
import { PART_STANDING, onDemandPart } from './on-demand-part';

/** A fetch the case answers: each call is kept, to be resolved or refused when the case says. */
const deferredFetch = () => {
  const calls: { readonly arrive: (part: string) => void; readonly fail: () => void }[] = [];
  const fetchPart = vi.fn(
    () =>
      new Promise<string>((resolve, reject) => {
        calls.push({ arrive: resolve, fail: () => reject(new Error('the chunk is gone')) });
      }),
  );
  return { calls, fetchPart };
};

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A part of a screen fetched when it is first wanted (task 276.1): where it stands, and what asking again does. */
describe('onDemandPart', () => {
  it('fetches nothing until it is asked for, and once however often it is', async () => {
    const { calls, fetchPart } = deferredFetch();
    const part = onDemandPart(fetchPart);
    expect(part.get()).toEqual({ standing: PART_STANDING.UNASKED });
    expect(fetchPart).not.toHaveBeenCalled();

    part.ask();
    part.ask();
    expect(part.get()).toEqual({ standing: PART_STANDING.FETCHING });
    calls[0]?.arrive('form');
    await settled();
    part.ask();

    expect(part.get()).toEqual({ standing: PART_STANDING.HELD, part: 'form' });
    expect(fetchPart).toHaveBeenCalledTimes(1);
  });

  it('says it could not be fetched, stays saying so while it is tried again, and is held once that arrives', async () => {
    const { calls, fetchPart } = deferredFetch();
    const part = onDemandPart(fetchPart);
    part.ask();
    calls[0]?.fail();
    await settled();
    expect(part.get()).toEqual({ standing: PART_STANDING.FAILED, retrying: false });

    part.ask();
    expect(part.get()).toEqual({ standing: PART_STANDING.FAILED, retrying: true });
    part.ask();
    calls[1]?.arrive('form');
    await settled();

    expect(part.get()).toEqual({ standing: PART_STANDING.HELD, part: 'form' });
    expect(fetchPart).toHaveBeenCalledTimes(2);
  });

  it('fetched ahead and lost, is simply not asked for yet', async () => {
    const { calls, fetchPart } = deferredFetch();
    const part = onDemandPart(fetchPart);
    part.fetchAhead();
    expect(part.get()).toEqual({ standing: PART_STANDING.UNASKED });
    calls[0]?.fail();
    await settled();
    expect(part.get()).toEqual({ standing: PART_STANDING.UNASKED });

    part.fetchAhead();
    calls[1]?.arrive('form');
    await settled();
    expect(part.get()).toEqual({ standing: PART_STANDING.HELD, part: 'form' });
  });

  it('tells its readers each time it moves', async () => {
    const { calls, fetchPart } = deferredFetch();
    const part = onDemandPart(fetchPart);
    const told = vi.fn();
    const stop = part.subscribe(told);
    part.ask();
    calls[0]?.arrive('form');
    await settled();
    expect(told).toHaveBeenCalledTimes(2);
    stop();
  });
});
