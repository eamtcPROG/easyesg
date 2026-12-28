import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POLL_INTERVAL } from '../polling/poll-schedule';
import { askRegistrationStanding, watchRegistration } from './registration-watch';

/** S-02's waiting page asking whether its address was confirmed (task 308; OQ-36's five seconds). */
const EMAIL = 'ion.rusu@example.md';
const SIGNED_IN = { status: 'signed-in', href: '/create-organization', locale: 'ro' } as const;

let visibility: DocumentVisibilityState;

const show = (state: DocumentVisibilityState) => {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
};

/** Lets the answer of a poll that has just run be read, without moving the clock. */
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('watchRegistration', () => {
  it('asks at once and every five seconds after, until the address is confirmed', async () => {
    const ask = vi.fn().mockResolvedValue({ status: 'waiting' });
    const onSignedIn = vi.fn();
    watchRegistration({ email: EMAIL, onSignedIn, ask });

    await settle();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask).toHaveBeenCalledWith({ email: EMAIL });

    ask.mockResolvedValue(SIGNED_IN);
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(onSignedIn).toHaveBeenCalledExactlyOnceWith(SIGNED_IN);

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION * 3);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('stops where this browser has nothing to wait for', async () => {
    const ask = vi.fn().mockResolvedValue({ status: 'none' });
    watchRegistration({ email: EMAIL, onSignedIn: vi.fn(), ask });

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION * 3);
    show('hidden');
    show('visible');
    await settle();

    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('asks nothing while the tab is hidden, and at once when it comes back', async () => {
    const ask = vi.fn().mockResolvedValue({ status: 'waiting' });
    watchRegistration({ email: EMAIL, onSignedIn: vi.fn(), ask });
    await settle();

    show('hidden');
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION * 10);
    expect(ask).toHaveBeenCalledTimes(1);

    show('visible');
    await settle();
    expect(ask).toHaveBeenCalledTimes(2);

    // And goes on from there at its interval — one timer, not the hidden one's and this one's.
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION);
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it('asks one question at a time, however the reader comes and goes', async () => {
    let answer: (value: { status: 'waiting' }) => void = () => undefined;
    const ask = vi.fn(() => new Promise<{ status: 'waiting' }>((resolve) => (answer = resolve)));
    watchRegistration({ email: EMAIL, onSignedIn: vi.fn(), ask });

    show('hidden');
    show('visible');
    expect(ask).toHaveBeenCalledTimes(1);

    answer({ status: 'waiting' });
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('backs off while nothing answers, and returns to its interval once something does', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const ask = vi.fn().mockResolvedValue(null);
    watchRegistration({ email: EMAIL, onSignedIn: vi.fn(), ask });
    await settle();

    // One failure: up to twice the interval.
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION);
    expect(ask).toHaveBeenCalledTimes(1);
    ask.mockResolvedValue({ status: 'waiting' });
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION);
    expect(ask).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION);
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it('asks again after a request nothing answered, once that request is given up', async () => {
    const limit = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
    const stalled = vi.fn(
      (_path: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('timed out', 'TimeoutError')));
        }),
    );
    const send = stalled as unknown as typeof fetch;
    const stop = watchRegistration({
      email: EMAIL,
      onSignedIn: vi.fn(),
      ask: ({ email }) => askRegistrationStanding({ email, fetch: send }),
    });

    // Coming back to the tab adds no second question while the first may still be answered.
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION * 3);
    show('hidden');
    show('visible');
    expect(stalled).toHaveBeenCalledTimes(1);
    expect(timeout).toHaveBeenCalledExactlyOnceWith(40_000);

    limit.abort();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION * 2);
    expect(stalled).toHaveBeenCalledTimes(2);
    stop();
  });

  it('ends with the page: nothing asked, and an answer on its way moves nobody', async () => {
    let answer: (value: typeof SIGNED_IN) => void = () => undefined;
    const ask = vi.fn(() => new Promise<typeof SIGNED_IN>((resolve) => (answer = resolve)));
    const onSignedIn = vi.fn();
    const stop = watchRegistration({ email: EMAIL, onSignedIn, ask });

    stop();
    answer(SIGNED_IN);
    show('visible');
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL.ADDRESS_CONFIRMATION * 3);

    expect(onSignedIn).not.toHaveBeenCalled();
    expect(ask).toHaveBeenCalledTimes(1);
  });
});

describe('askRegistrationStanding', () => {
  const answering = (body: unknown, status = 200) =>
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))) as unknown as typeof fetch;

  it('names the address in a body, same-origin and uncached — never in the address of the request (NFR-30)', async () => {
    const send = answering({ status: 'waiting' });

    expect(await askRegistrationStanding({ email: EMAIL, fetch: send })).toEqual({ status: 'waiting' });
    expect(send).toHaveBeenCalledWith('/auth/session/registration', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email: EMAIL }),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: expect.any(AbortSignal) as AbortSignal,
    });
  });

  it('answers nothing for a refusal, an unreadable body and a request that never arrived', async () => {
    const failing = vi.fn(() => Promise.reject(new TypeError('network'))) as unknown as typeof fetch;

    expect(await askRegistrationStanding({ email: EMAIL, fetch: answering({}, 503) })).toBeNull();
    expect(await askRegistrationStanding({ email: EMAIL, fetch: answering({ status: 'perhaps' }) })).toBeNull();
    expect(await askRegistrationStanding({ email: EMAIL, fetch: failing })).toBeNull();
  });
});
