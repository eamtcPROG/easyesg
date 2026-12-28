import type { Clock } from '@api/contracts/clock.port';
import { accountHasLapsed } from '@api/modules/identity/account/domain/account-expiry';
import { hashPasswordResetToken } from '@api/modules/identity/account/domain/password-reset-token';
import type { SecondFactor } from '@api/modules/identity/account/interfaces/second-factor.interface';
import { ACCOUNT_STATUS, type Account } from '@api/modules/identity/account/models/account.model';
import { finaliseIssuedSession } from '../domain/issue-session';
import { mintRefreshToken } from '../domain/refresh-token';
import { EmailUnverifiedError, RegistrationGrantStaleError } from '../errors/session.errors';
import type { AccessTokenSigner } from '../interfaces/access-token-signer.interface';
import type { SessionStore } from '../interfaces/session-store.interface';
import type { IssuedSession } from '../models/session.model';

export interface SignInFromRegistrationCommand {
  /** The single-use value `POST /auth/register` answered with. */
  readonly grant: string;
}

/**
 * Signs in the browser a person registered from, once their address is confirmed (task 308; UC-01, UC-03; §12.5.6's
 * task-308 row).
 *
 * **Two proofs, and neither is enough alone.** The grant says this browser typed the password; the account's status
 * says somebody holding the mailbox confirmed the address. Anyone may register an address that is not theirs, so the
 * confirmation link by itself signs nobody in — and the grant, held by the registrant, opens nothing until it is used.
 *
 * **Refused wherever the password itself would not have been enough**: a locked credential, an account past its
 * window, and a second factor since turned on, which sign-in answers with a challenge and this must not step round.
 *
 * **An unconfirmed address spends nothing**, so the page that waits may ask again; every other state is read before the
 * claim too, and the claim is the conditional write that lets one of two tabs through. It and the session are one
 * transaction: a grant spent for a session that was never created would send the person to type the password anyway.
 *
 * **The session is not one kept signed in** (OQ-35): nobody was asked. No throttle, unlike sign-in: a 256-bit value
 * cannot be guessed, and a page asking every few seconds would spend §12.5.6's window at once.
 */
export class SignInFromRegistration {
  constructor(
    private readonly store: SessionStore,
    private readonly secondFactor: SecondFactor,
    private readonly signer: AccessTokenSigner,
    private readonly now: Clock,
  ) {}

  async execute(command: SignInFromRegistrationCommand): Promise<IssuedSession> {
    const grantHash = hashPasswordResetToken(command.grant);
    const now = this.now();

    const account = await this.admittedAccount(grantHash, now);
    if (await this.secondFactor.isEnrolled(account.id)) throw new RegistrationGrantStaleError();

    const minted = mintRefreshToken();
    const session = await this.store.run(async (tx) => {
      if (!(await tx.claimRegistrationGrant(grantHash, now))) throw new RegistrationGrantStaleError();
      return tx.createSession({ accountId: account.id, refreshTokenHash: minted.hash, remembered: false, at: now });
    });

    return finaliseIssuedSession({ account, session, refreshTokenValue: minted.value, now }, this.signer);
  }

  /** The grant's account, where its own state admits it — or the refusal that state answers. */
  private async admittedAccount(grantHash: Buffer, now: Date): Promise<Account> {
    const { account, credential } = await this.store.run(async (tx) => {
      const accountId = await tx.findRegistrationGrantAccount(grantHash, now);
      if (accountId === null) return { account: null, credential: null };
      return { account: await tx.findAccountById(accountId), credential: await tx.findCredential(accountId) };
    });

    if (account === null || credential === null) throw new RegistrationGrantStaleError();
    if (accountHasLapsed(account, now) || credential.lockedAt !== null) throw new RegistrationGrantStaleError();
    if (account.status === ACCOUNT_STATUS.UNVERIFIED) throw new EmailUnverifiedError();
    return account;
  }
}
