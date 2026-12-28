import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEGAL_VERSIONS_IN_FORCE } from '@easyesg/i18n';
import { API_OUTCOME } from '@/lib/api-outcome';

/**
 * S-01's register action and the grant its account comes with (task 308; §12.5.6's task-308 row): held for the
 * confirmation where one is owed, spent at once where an invitation verified the address, and never returned to the
 * browser either way.
 */
const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  redirect: vi.fn(),
  holdRegistrationGrant: vi.fn(),
  accountStillSignedIn: vi.fn(),
  signInFromRegistration: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next-intl/server', () => ({ getLocale: () => Promise.resolve('ro') }));
vi.mock('@/i18n/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/server/api/api-client', () => ({ api: { post: mocks.post } }));
vi.mock('@/server/sealed/registration-grant', () => ({ holdRegistrationGrant: mocks.holdRegistrationGrant }));
vi.mock('@/server/session/held-account', () => ({ accountStillSignedIn: mocks.accountStillSignedIn }));
vi.mock('@/server/session/registration-sign-in', () => ({ signInFromRegistration: mocks.signInFromRegistration }));

import { registerAction } from './actions';

const EMAIL = 'ion.rusu@example.md';
const GRANT = 'g'.repeat(43);
const EXPIRES_AT = 1_798_538_400_000;

const registration = {
  givenName: 'Ion',
  familyName: 'Rusu',
  email: EMAIL,
  password: 'Parola123!',
  legalVersions: LEGAL_VERSIONS_IN_FORCE,
};

const registered = (status: string) => ({
  status: API_OUTCOME.Ok,
  value: { id: 'account-1', email: EMAIL, status, registrationGrant: GRANT, registrationGrantExpiresAt: EXPIRES_AT },
  messages: [],
});

/** `redirect` throws in Next, which is what stops an action; the stub throws too, so nothing after one runs. */
class Redirected extends Error {}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redirect.mockImplementation(() => {
    throw new Redirected();
  });
  mocks.accountStillSignedIn.mockResolvedValue(null);
});

describe('registerAction (task 308)', () => {
  it('holds the grant with the address, the api’s own expiry and the way back, and returns none of it', async () => {
    mocks.post.mockResolvedValue(registered('unverified'));

    const result = await registerAction({ ...registration, returnTo: '/invitation/token-1' });

    // The way back is this tier's; the api refuses a body with a member it does not know.
    expect(mocks.post).toHaveBeenCalledWith('/auth/register', registration);
    expect(mocks.holdRegistrationGrant).toHaveBeenCalledWith({
      grant: GRANT,
      email: EMAIL,
      expiresAt: EXPIRES_AT,
      returnTo: '/invitation/token-1',
    });
    expect(result).toEqual({
      status: API_OUTCOME.Ok,
      value: { id: 'account-1', email: EMAIL, status: 'unverified' },
      messages: [],
    });
    expect(mocks.signInFromRegistration).not.toHaveBeenCalled();
  });

  it('signs an invited account in at once, back at its invitation', async () => {
    mocks.post.mockResolvedValue(registered('active'));
    mocks.signInFromRegistration.mockResolvedValue({ status: 'signed-in', href: '/invitation/token-1', locale: 'ro' });

    await expect(registerAction({ ...registration, returnTo: '/invitation/token-1' })).rejects.toBeInstanceOf(Redirected);

    expect(mocks.signInFromRegistration).toHaveBeenCalledWith({ grant: GRANT, returnTo: '/invitation/token-1' });
    expect(mocks.redirect).toHaveBeenCalledWith({ href: '/invitation/token-1', locale: 'ro' });
    expect(mocks.holdRegistrationGrant).not.toHaveBeenCalled();
  });

  it('leaves an invited account to sign in where the exchange did not answer a session', async () => {
    mocks.post.mockResolvedValue(registered('active'));
    mocks.signInFromRegistration.mockResolvedValue({ status: API_OUTCOME.Unreachable });

    const result = await registerAction(registration);

    expect(result).toMatchObject({ status: API_OUTCOME.Ok, value: { status: 'active' } });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('never replaces a session another tab has begun since the form was opened (UX-136)', async () => {
    mocks.post.mockResolvedValue(registered('active'));
    mocks.accountStillSignedIn.mockResolvedValue({ email: 'ana.popa@example.md', home: '/home' });

    await registerAction(registration);

    expect(mocks.signInFromRegistration).not.toHaveBeenCalled();
  });

  it('returns a refusal as it arrived', async () => {
    const refusal = { status: API_OUTCOME.Problem, problem: { type: 'x', status: 409, title: 'Nu' } };
    mocks.post.mockResolvedValue(refusal);

    expect(await registerAction(registration)).toEqual(refusal);
    expect(mocks.holdRegistrationGrant).not.toHaveBeenCalled();
  });
});
