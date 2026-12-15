import { LOCALES } from '@easyesg/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';

const get = vi.fn();
vi.mock('@/server/api/api-client', () => ({ detachedApi: { get } }));

/** A fresh module per case: the hold is the module's own state, which is the thing under test. */
const freshRead = async () => (await import('./locale-offer')).offeredLocales;

const offerOf = (locales: string[]) => ({ status: API_OUTCOME.Ok, value: { locales }, messages: [] });
const answers = (locales: string[]) => get.mockResolvedValue(offerOf(locales));

/** An api that takes the request and says nothing until it is told to. */
const answersOnceReleased = (locales: string[]): (() => void) => {
  let release: () => void = () => undefined;
  get.mockReturnValue(
    new Promise((resolve) => {
      release = () => resolve(offerOf(locales));
    }),
  );
  return release;
};

/** Lets a refresh nobody awaits land: every microtask run, no clock moved. */
const refreshLands = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  get.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('offeredLocales', () => {
  it('reads the offer from the api, giving it one second', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();

    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledWith('/locales', { timeoutMs: 1_000 });
  });

  it('asks nothing for five seconds after an answer', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();
    await offeredLocales();

    answers(['ro']);
    vi.advanceTimersByTime(4_999);
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('serves the answer it holds past those five seconds, refreshing behind the request', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();
    await offeredLocales();

    answers(['ro']);
    vi.advanceTimersByTime(5_000);
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledTimes(2);

    await refreshLands();
    await expect(offeredLocales()).resolves.toEqual(['ro']);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('keeps no request waiting on a refresh that hangs, and starts no second one beside it', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();
    await offeredLocales();

    const release = answersOnceReleased(['ro']);
    vi.advanceTimersByTime(60 * 60 * 1_000);
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledTimes(2);

    release();
    await refreshLands();
    await expect(offeredLocales()).resolves.toEqual(['ro']);
  });

  it('asks once for a burst of requests on a cold process', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();

    await Promise.all([offeredLocales(), offeredLocales(), offeredLocales()]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('keeps the last answer when a refresh fails, and asks again behind the next request', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();
    await offeredLocales();

    get.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    vi.advanceTimersByTime(5_000);
    await offeredLocales();
    await refreshLands();
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('offers every built locale when no answer was ever read, and makes only the first request wait', async () => {
    get.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    const offeredLocales = await freshRead();
    await expect(offeredLocales()).resolves.toEqual(LOCALES);

    const release = answersOnceReleased(['ro', 'en']);
    await expect(offeredLocales()).resolves.toEqual(LOCALES);
    expect(get).toHaveBeenCalledTimes(2);

    release();
    await refreshLands();
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
  });

  it('offers every built locale for an answer it cannot read', async () => {
    answers(['en']);
    const offeredLocales = await freshRead();

    await expect(offeredLocales()).resolves.toEqual(LOCALES);
  });
});
