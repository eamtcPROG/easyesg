import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';

/**
 * What S-02's waiting page is answered (task 308; §12.5.6's task-308 row). The exchange has a spec of its own; this pins
 * what is asked before it — whose session the browser holds, and whether the grant is for the address on the page — and
 * that the page learns nothing else.
 */
const mocks = vi.hoisted(() => ({
  accountStillSignedIn: vi.fn(),
  peekRegistrationGrant: vi.fn(),
  signInFromRegistration: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/server/session/held-account', () => ({ accountStillSignedIn: mocks.accountStillSignedIn }));
vi.mock('@/server/sealed/registration-grant', () => ({ peekRegistrationGrant: mocks.peekRegistrationGrant }));
vi.mock('@/server/session/registration-sign-in', () => ({ signInFromRegistration: mocks.signInFromRegistration }));

import { continueRegistration } from './continue-registration';

const EMAIL = 'ion.rusu@example.md';
const held = { grant: 'g'.repeat(43), email: EMAIL, expiresAt: Date.now() + 60_000 };

const request = (body: unknown, fetchSite = 'same-origin') =>
  new NextRequest('http://web.test/auth/session/registration', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'sec-fetch-site': fetchSite },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.accountStillSignedIn.mockResolvedValue(null);
  mocks.peekRegistrationGrant.mockResolvedValue(held);
  mocks.signInFromRegistration.mockResolvedValue({ status: 'waiting' });
});

describe('continueRegistration (task 308)', () => {
  it('refuses a cross-site write and a body naming no address, spending nothing', async () => {
    expect((await continueRegistration(request({ email: EMAIL }, 'cross-site'))).status).toBe(403);
    expect((await continueRegistration(request({}))).status).toBe(400);
    expect(mocks.signInFromRegistration).not.toHaveBeenCalled();
  });

  it('answers what the exchange said, uncached', async () => {
    const response = await continueRegistration(request({ email: EMAIL }));

    expect(await response.json()).toEqual({ status: 'waiting' });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(mocks.signInFromRegistration).toHaveBeenCalledWith(held);
  });

  it('answers where to go once signed in, and never the grant', async () => {
    mocks.signInFromRegistration.mockResolvedValue({ status: 'signed-in', href: '/create-organization', locale: 'ro' });

    const body = await (await continueRegistration(request({ email: EMAIL }))).text();

    expect(JSON.parse(body)).toEqual({ status: 'signed-in', href: '/create-organization', locale: 'ro' });
    expect(body).not.toContain(held.grant);
  });

  it('goes on as the account another tab of this browser has just signed in', async () => {
    mocks.accountStillSignedIn.mockResolvedValue({ email: EMAIL.toUpperCase(), home: '/create-organization' });

    expect(await (await continueRegistration(request({ email: EMAIL }))).json()).toEqual({
      status: 'signed-in',
      href: '/create-organization',
    });
    expect(mocks.signInFromRegistration).not.toHaveBeenCalled();
  });

  it('never replaces another account’s session', async () => {
    mocks.accountStillSignedIn.mockResolvedValue({ email: 'ana.popa@example.md', home: '/home' });

    expect(await (await continueRegistration(request({ email: EMAIL }))).json()).toEqual({ status: 'none' });
    expect(mocks.signInFromRegistration).not.toHaveBeenCalled();
  });

  it.each([
    ['holds no grant', null],
    ['holds one for another address', { ...held, email: 'ana.popa@example.md' }],
  ])('stops the page of a browser that %s', async (_label, grant) => {
    mocks.peekRegistrationGrant.mockResolvedValue(grant);

    expect(await (await continueRegistration(request({ email: EMAIL }))).json()).toEqual({ status: 'none' });
    expect(mocks.signInFromRegistration).not.toHaveBeenCalled();
  });

  it('says 503 where the api said nothing, so the page asks again later', async () => {
    mocks.signInFromRegistration.mockResolvedValue({ status: API_OUTCOME.Unreachable });

    expect((await continueRegistration(request({ email: EMAIL }))).status).toBe(503);
  });
});
