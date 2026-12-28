import { UNVERIFIED_ACCOUNT_TTL_MS } from '@api/modules/identity/account/domain/account-expiry';
import { issueRegistrationGrant } from '@api/modules/identity/account/domain/password-reset-token';
import { ACCOUNT_STATUS, APPEARANCE, type Account } from '@api/modules/identity/account/models/account.model';
import { SESSION_SHORT_ABSOLUTE_TTL_MS } from '../domain/session-expiry';
import { EmailUnverifiedError, RegistrationGrantStaleError } from '../errors/session.errors';
import { FakeAccessTokenSigner, FakeSecondFactor, FakeSessionStore } from '../testing/session-store.fake';
import { SignInFromRegistration } from './sign-in-from-registration.use-case';

/**
 * Task 308 (FR-1, FR-3; §12.5.6's task-308 row (3), (4)): the browser a person registered from is signed in once the
 * address is confirmed, with the password it has already been given.
 *
 * The refusals are the substance. A grant stands for a password the registrant typed, so every state in which that
 * password would not have signed them in must refuse it — and the one refusal that is not final, an address still
 * unconfirmed, must leave the grant to be presented again.
 */
describe('SignInFromRegistration (task 308)', () => {
  const REGISTERED_AT = new Date('2026-12-28T09:00:00Z');
  const LATER = new Date('2026-12-28T09:05:00Z');

  let now: Date;
  let store: FakeSessionStore;
  let secondFactor: FakeSecondFactor;
  let signIn: SignInFromRegistration;
  let grant: string;

  const account = (overrides: Partial<Account> = {}): Account => ({
    id: 'account-1',
    email: 'ana.popescu@example.md',
    status: ACCOUNT_STATUS.ACTIVE,
    locale: 'ro',
    appearance: APPEARANCE.AUTOMATIC,
    givenName: 'Ana',
    familyName: 'Popescu',
    verifiedAt: LATER,
    setupExpiresAt: null,
    createdAt: REGISTERED_AT,
    updatedAt: REGISTERED_AT,
    ...overrides,
  });

  const UNCONFIRMED = { status: ACCOUNT_STATUS.UNVERIFIED, verifiedAt: null };

  /** An account registered with a password, and the grant its registration answered. */
  const registered = (overrides: Partial<Account> = {}, lockedAt: Date | null = null) => {
    const held = account(overrides);
    store.accounts = [];
    store.seedAccount(held, { passwordHash: 'hashed', failedAttempts: 0, lockedAt });
    const issued = issueRegistrationGrant(REGISTERED_AT);
    store.registrationGrants = [
      { accountId: held.id, tokenHash: issued.hash, expiresAt: issued.expiresAt, consumedAt: null },
    ];
    grant = issued.value;
  };

  beforeEach(() => {
    now = LATER;
    store = new FakeSessionStore();
    secondFactor = new FakeSecondFactor();
    signIn = new SignInFromRegistration(store, secondFactor, new FakeAccessTokenSigner(), () => now);
    registered();
  });

  it('issues the session the password would have', async () => {
    const issued = await signIn.execute({ grant });

    expect(issued.account.id).toBe('account-1');
    expect(store.sessions).toHaveLength(1);
    expect(store.sessions[0]).toMatchObject({ id: issued.sessionId, accountId: 'account-1', createdAt: LATER });
  });

  // OQ-35: nobody was asked *Keep me signed in*, and an unasked question takes the shorter answer.
  it('does not keep the person signed in, since nobody asked them', async () => {
    const issued = await signIn.execute({ grant });

    expect(store.sessions[0].remembered).toBe(false);
    expect(issued.refreshTokenExpiresAt.getTime()).toBe(LATER.getTime() + SESSION_SHORT_ABSOLUTE_TTL_MS);
  });

  it('works once', async () => {
    await signIn.execute({ grant });
    await expect(signIn.execute({ grant })).rejects.toBeInstanceOf(RegistrationGrantStaleError);
    expect(store.sessions).toHaveLength(1);
  });

  // The page that waits asks again every few seconds (row (2)), so asking early must cost nothing.
  it('says the address is unconfirmed without spending the grant, and works once it is', async () => {
    registered(UNCONFIRMED);
    const held = grant;
    await expect(signIn.execute({ grant: held })).rejects.toBeInstanceOf(EmailUnverifiedError);
    await expect(signIn.execute({ grant: held })).rejects.toBeInstanceOf(EmailUnverifiedError);

    store.accounts = [account()];
    expect((await signIn.execute({ grant: held })).account.id).toBe('account-1');
  });

  it('refuses a grant this api never issued', async () => {
    await expect(signIn.execute({ grant: 'x'.repeat(43) })).rejects.toBeInstanceOf(RegistrationGrantStaleError);
  });

  it('refuses one past its 24 hours, to the millisecond', async () => {
    now = new Date(REGISTERED_AT.getTime() + 24 * 60 * 60 * 1000);
    await expect(signIn.execute({ grant })).rejects.toBeInstanceOf(RegistrationGrantStaleError);

    now = new Date(now.getTime() - 1);
    expect((await signIn.execute({ grant })).account.id).toBe('account-1');
  });

  it('refuses an account whose own window has passed, as if it were none (OQ-52)', async () => {
    registered({ ...UNCONFIRMED, createdAt: new Date(LATER.getTime() - UNVERIFIED_ACCOUNT_TTL_MS) });
    await expect(signIn.execute({ grant })).rejects.toBeInstanceOf(RegistrationGrantStaleError);
  });

  it('refuses a locked account, whose way back is a reset link', async () => {
    registered({}, LATER);
    await expect(signIn.execute({ grant })).rejects.toBeInstanceOf(RegistrationGrantStaleError);
    expect(store.sessions).toEqual([]);
  });

  // A sign-in asks such an account for a code; a grant that did not would be a way round it.
  it('refuses an account that has turned a second factor on, and leaves the grant unspent', async () => {
    secondFactor.enrolled.add('account-1');
    await expect(signIn.execute({ grant })).rejects.toBeInstanceOf(RegistrationGrantStaleError);
    expect(store.sessions).toEqual([]);
    expect(store.registrationGrants[0].consumedAt).toBeNull();
  });

  // The confirming tab and the waiting tab both present it: the conditional claim decides, not the read before it.
  it('lets one of two requests racing each other through', async () => {
    store.concurrently = () => {
      store.registrationGrants[0].consumedAt = LATER;
    };
    await expect(signIn.execute({ grant })).rejects.toBeInstanceOf(RegistrationGrantStaleError);
    expect(store.sessions).toEqual([]);
  });

  it('spends the grant and creates the session together, or does neither', async () => {
    store.failNextSession = new Error('the connection dropped');
    await expect(signIn.execute({ grant })).rejects.toThrow('the connection dropped');
    expect(store.registrationGrants[0].consumedAt).toBeNull();
    expect((await signIn.execute({ grant })).account.id).toBe('account-1');
  });
});
