import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';

/**
 * Signing in the browser that registered (task 308; §12.5.6's task-308 row): what each answer of the api becomes. The
 * api client, the session tier and the sealed cookie are the exchange's dependencies and are stubbed.
 */
const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  establishSession: vi.fn(),
  resolvePostSignIn: vi.fn(),
  dropRegistrationGrant: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('../api/api-client', () => ({ api: { post: mocks.post } }));
vi.mock('./session', () => ({ establishSession: mocks.establishSession }));
vi.mock('./post-sign-in', () => ({ resolvePostSignIn: mocks.resolvePostSignIn }));
vi.mock('../sealed/registration-grant', () => ({ dropRegistrationGrant: mocks.dropRegistrationGrant }));

import { signInFromRegistration } from './registration-sign-in';

const GRANT = 'g'.repeat(43);
const session = { kind: 'signed_in', account: { locale: 'ru' } };

const refusal = (type: string) => ({
  status: API_OUTCOME.Problem,
  problem: { type: `https://easyesg.md/problems/${type}`, status: 403, title: 'Refuzat' },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.establishSession.mockResolvedValue({ account: { locale: 'ru' } });
  mocks.resolvePostSignIn.mockResolvedValue({ href: '/create-organization' });
});

describe('signInFromRegistration (task 308)', () => {
  it('begins a session that ends with the browser, and answers where §4.3 sends it', async () => {
    mocks.post.mockResolvedValue({ status: API_OUTCOME.Ok, value: session, messages: [] });

    const answer = await signInFromRegistration({ grant: GRANT, returnTo: '/invitation/token-1' });

    expect(mocks.post).toHaveBeenCalledWith('/auth/session/registration', { grant: GRANT });
    // Nobody was asked whether to stay signed in, so nobody is (§12.5.6's task-308 row).
    expect(mocks.establishSession).toHaveBeenCalledWith({ session, remembered: false });
    expect(mocks.resolvePostSignIn).toHaveBeenCalledWith('/invitation/token-1');
    // The profile's language, as any exit from sign-in: this call issued the session.
    expect(answer).toEqual({ status: 'signed-in', href: '/create-organization', locale: 'ru' });
  });

  it('waits, keeping the grant, while the address is not confirmed', async () => {
    mocks.post.mockResolvedValue(refusal('email-unverified'));

    expect(await signInFromRegistration({ grant: GRANT })).toEqual({ status: 'waiting' });
    expect(mocks.dropRegistrationGrant).not.toHaveBeenCalled();
    expect(mocks.establishSession).not.toHaveBeenCalled();
  });

  it('lets go of a grant the api no longer honours', async () => {
    mocks.post.mockResolvedValue(refusal('registration-grant-stale'));

    expect(await signInFromRegistration({ grant: GRANT })).toEqual({ status: 'none' });
    expect(mocks.dropRegistrationGrant).toHaveBeenCalledOnce();
  });

  it.each([
    ['no answer', { status: API_OUTCOME.Unreachable }],
    ['a failure of the api’s own', refusal('internal-error')],
  ])('keeps the grant on %s, and says so rather than guessing', async (_label, failure) => {
    mocks.post.mockResolvedValue(failure);

    expect(await signInFromRegistration({ grant: GRANT })).toEqual(failure);
    expect(mocks.dropRegistrationGrant).not.toHaveBeenCalled();
  });
});
