import { LOCALES } from '@easyesg/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';

const get = vi.fn();
vi.mock('@/server/api/api-client', () => ({ detachedApi: { get } }));

/** A fresh module per case: the hold is the module's own state, which is the thing under test. */
const freshRead = async () => (await import('./locale-offer')).offeredLocales;

const answers = (locales: string[]) =>
  get.mockResolvedValue({ status: API_OUTCOME.Ok, value: { locales }, messages: [] });

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  get.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('offeredLocales', () => {
  it('reads the offer from the api', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();

    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledWith('/locales');
  });

  it('holds an answer for five seconds, then asks again', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();
    await offeredLocales();

    answers(['ro']);
    vi.advanceTimersByTime(4_999);
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await expect(offeredLocales()).resolves.toEqual(['ro']);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('asks once for a burst of requests on a cold process', async () => {
    answers(['ro', 'en']);
    const offeredLocales = await freshRead();

    await Promise.all([offeredLocales(), offeredLocales(), offeredLocales()]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('offers every built locale when the api cannot be reached, and asks again next time', async () => {
    get.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    const offeredLocales = await freshRead();

    await expect(offeredLocales()).resolves.toEqual(LOCALES);
    answers(['ro', 'en']);
    await expect(offeredLocales()).resolves.toEqual(['ro', 'en']);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('offers every built locale for an answer it cannot read', async () => {
    answers(['en']);
    const offeredLocales = await freshRead();

    await expect(offeredLocales()).resolves.toEqual(LOCALES);
  });
});
