import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What ends a held registration grant besides its use (task 308; §12.5.6's task-308 row): any session begun in this
 * browser, and any sign-out. A grant left behind either would sign its account in under a reader who has since signed
 * in as somebody else, or who has just left a shared machine.
 *
 * **And what does not**: clearing a cookie whose session the api has ended, which S-02's waiting page does on its way
 * to asking — dropping the grant there would stop the page it was held for.
 */
vi.mock('server-only', () => ({}));

const jar = new Map<string, string>();
const remove = vi.hoisted(() => vi.fn());

vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
      set: (name: string, value: string) => void jar.set(name, value),
      delete: (name: string) => void jar.delete(name),
    }),
}));
vi.mock('../api/api-client', () => ({ api: { delete: remove }, detachedApi: {} }));

process.env.SESSION_SECRET ??= 'spec-secret-0000000000000000000000000000';

import type { SessionResponse } from '@easyesg/contracts';
import { holdRegistrationGrant, peekRegistrationGrant } from '../sealed/registration-grant';
import { endHeldSession } from './end-held-session';
import { destroySession, establishSession } from './session';

const session: SessionResponse = {
  kind: 'signed_in',
  accessToken: 'access',
  accessTokenExpiresAt: Date.now() + 60_000,
  refreshToken: 'refresh',
  refreshTokenExpiresAt: Date.now() + 12 * 60 * 60 * 1000,
  account: {
    id: 'account-2',
    email: 'ana.popa@example.md',
    displayName: 'Ana Popa',
    monogram: 'AP',
    locale: 'ro',
    status: 'active',
    appearance: 'automatic',
  },
};

beforeEach(async () => {
  vi.clearAllMocks();
  jar.clear();
  await holdRegistrationGrant({
    grant: 'g'.repeat(43),
    email: 'ion.rusu@example.md',
    expiresAt: Date.now() + 60_000,
  });
});

describe('what ends a held registration grant (task 308)', () => {
  it('goes when a session begins, whichever account it is for', async () => {
    await establishSession({ session, remembered: false });

    expect(await peekRegistrationGrant()).toBeNull();
  });

  it('goes at a sign-out, with or without a session to end', async () => {
    await endHeldSession();

    expect(await peekRegistrationGrant()).toBeNull();
  });

  it('stays when an ended session’s cookie is cleared', async () => {
    await destroySession();

    expect(await peekRegistrationGrant()).not.toBeNull();
  });
});
