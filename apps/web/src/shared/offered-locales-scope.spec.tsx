import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The request a layout renders in, as `next/headers` gives it. */
const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock('next/headers', () => ({ headers: () => Promise.resolve(request.headers) }));

import { OFFERED_LOCALES_HEADER, offeredLocalesToHeader } from '@/lib/offered-locales-header';
import { useOfferedLocales } from './offered-locales';
import { OfferedLocalesScope } from './offered-locales-scope';

function Choice() {
  return <output>{useOfferedLocales().join(' ')}</output>;
}

const renderScope = async () => render(await OfferedLocalesScope({ children: <Choice /> }));

/**
 * The layouts read the proxy's answer and ask for none of their own (task 274; `architecture.md` §12.5.6's task-274 row
 * (4)) — so `fetch` is left to throw: a scope that went back to asking would fail here rather than cost a round trip.
 */
describe('OfferedLocalesScope', () => {
  beforeEach(() => {
    request.headers = new Headers();
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('the layout asked the api for the offer'); }));
    return () => vi.unstubAllGlobals();
  });

  it('hands the language choices beneath it what the proxy routed by', async () => {
    request.headers.set(OFFERED_LOCALES_HEADER, offeredLocalesToHeader(['ro', 'en']));

    await renderScope();

    expect(screen.getByRole('status')).toHaveTextContent('ro en');
  });

  it('offers every built locale on an address the proxy left out', async () => {
    await renderScope();

    expect(screen.getByRole('status')).toHaveTextContent('ro en ru');
    expect(fetch).not.toHaveBeenCalled();
  });
});
