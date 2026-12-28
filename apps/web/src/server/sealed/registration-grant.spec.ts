import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The sealed registration grant (task 308), against a stubbed cookie store and the real codec.
 *
 * What only this can pin: that the grant never rides the cookie in the clear, that the cookie goes with the browser —
 * no `Max-Age`, on a machine somebody else may sit down at — while the grant still ends at the API's own instant, and
 * that a read spends nothing, because the waiting page reads it every few seconds.
 */
vi.mock('server-only', () => ({}));

const jar = new Map<string, { value: string; options: Record<string, unknown> }>();

vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => {
        const held = jar.get(name);
        return held ? { name, value: held.value } : undefined;
      },
      set: (name: string, value: string, options: Record<string, unknown>) => {
        jar.set(name, { value, options });
      },
      delete: (name: string) => {
        jar.delete(name);
      },
    }),
}));

import { sealJson } from '../session/session-codec';
import {
  dropRegistrationGrant,
  holdRegistrationGrant,
  peekRegistrationGrant,
  type HeldRegistrationGrant,
} from './registration-grant';

const SECRET = 'spec-secret-0000000000000000000000000000';
const COOKIE = 'easyesg_registration_grant';

describe('the sealed registration grant (task 308)', () => {
  const now = Date.parse('2026-12-28T10:00:00Z');
  const held: HeldRegistrationGrant = {
    grant: 'g'.repeat(43),
    email: 'ion.rusu@example.md',
    expiresAt: now + 24 * 60 * 60 * 1000,
    returnTo: '/invitation/token-1',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.stubEnv('SESSION_SECRET', SECRET);
    jar.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('holds it sealed, out of the page’s reach, and only while the browser is open', async () => {
    await holdRegistrationGrant(held);

    expect(jar.get(COOKIE)?.value).not.toContain(held.grant);
    expect(jar.get(COOKIE)?.value).not.toContain(held.email);
    expect(jar.get(COOKIE)?.options).toEqual({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
  });

  it('answers what it holds however often it is read, until it is dropped', async () => {
    await holdRegistrationGrant(held);

    expect(await peekRegistrationGrant()).toEqual(held);
    expect(await peekRegistrationGrant()).toEqual(held);

    await dropRegistrationGrant();
    expect(await peekRegistrationGrant()).toBeNull();
  });

  it('reads a grant at its expiry as none, whatever the browser still presents', async () => {
    await holdRegistrationGrant(held);
    vi.setSystemTime(held.expiresAt);

    expect(await peekRegistrationGrant()).toBeNull();
  });

  it('reads a foreign shape as no grant — validated, never cast', async () => {
    jar.set(COOKIE, { value: sealJson({ grant: held.grant, expiresAt: held.expiresAt }, SECRET), options: {} });

    expect(await peekRegistrationGrant()).toBeNull();
  });
});
