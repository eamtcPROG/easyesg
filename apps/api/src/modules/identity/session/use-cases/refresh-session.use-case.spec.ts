import {
  ACCOUNT_STATUS,
  APPEARANCE,
  type Account,
} from '@api/modules/identity/account/models/account.model';
import { REFRESH_REUSE_GRACE_MS, hashRefreshToken } from '../domain/refresh-token';
import {
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_IDLE_TTL_MS,
  SESSION_SHORT_ABSOLUTE_TTL_MS,
} from '../domain/session-expiry';
import { SessionExpiredError, SessionInvalidError } from '../errors/session.errors';
import { REFRESH_ANSWER, SESSION_REVOKED_REASON, type IssuedSession } from '../models/session.model';
import { FakeAccessTokenSigner, FakeSessionStore } from '../testing/session-store.fake';
import { RefreshSession } from './refresh-session.use-case';

describe('RefreshSession (AD-12)', () => {
  const now = new Date('2026-08-21T10:00:00Z');
  const raw = 'refresh-token-under-test';

  let store: FakeSessionStore;
  let signer: FakeAccessTokenSigner;
  let refresh: RefreshSession;

  const account: Account = {
    id: 'account-1',
    email: 'ana.popescu@example.md',
    status: ACCOUNT_STATUS.ACTIVE,
    locale: 'ro',
    appearance: APPEARANCE.AUTOMATIC,
    givenName: null,
    familyName: null,
    verifiedAt: new Date('2026-08-01T00:00:00Z'),
    setupExpiresAt: null,
    createdAt: new Date('2026-08-01T00:00:00Z'),
    updatedAt: new Date('2026-08-01T00:00:00Z'),
  };

  /** A session holding `raw` as its live token, aged as the spec needs. */
  const seedSession = (options: {
    sessionAgeMs?: number;
    tokenAgeMs?: number;
    consumedAgoMs?: number;
    revoked?: boolean;
    /** §12.5.6's two pairs (OQ-35). Remembered by default — every case below predates the choice. */
    remembered?: boolean;
  } = {}) => {
    const createdAt = new Date(now.getTime() - (options.sessionAgeMs ?? 0));
    const issuedAt = new Date(now.getTime() - (options.tokenAgeMs ?? 0));
    store.sessions.push({
      id: 'session-1',
      accountId: account.id,
      createdAt,
      remembered: options.remembered ?? true,
      revokedAt: options.revoked ? new Date(now.getTime() - 1000) : null,
      revokedReason: options.revoked ? SESSION_REVOKED_REASON.SIGNED_OUT : null,
    });
    store.refreshTokens.push({
      id: 'token-1',
      sessionId: 'session-1',
      tokenHash: hashRefreshToken(raw),
      issuedAt,
      consumedAt:
        options.consumedAgoMs === undefined
          ? null
          : new Date(now.getTime() - options.consumedAgoMs),
    });
  };

  beforeEach(() => {
    store = new FakeSessionStore();
    store.seedAccount(account);
    signer = new FakeAccessTokenSigner();
    refresh = new RefreshSession(store, signer, () => now);
  });

  /** The rotation's session — or the case fails naming what was answered instead (task 281). */
  const rotate = async (): Promise<IssuedSession> => {
    const answer = await refresh.execute({ refreshToken: raw });
    if (answer.kind !== REFRESH_ANSWER.SIGNED_IN) throw new Error(`expected a rotation, answered ${answer.kind}`);
    return answer.session;
  };

  it('rotates: consumes the presented token, issues a successor, same session', async () => {
    seedSession();

    const issued = await rotate();

    expect(issued.sessionId).toBe('session-1');
    expect(issued.refreshToken).not.toBe(raw);
    const live = store.liveTokensFor('session-1');
    expect(live).toHaveLength(1);
    expect(live[0].tokenHash.equals(hashRefreshToken(issued.refreshToken))).toBe(true);
    expect(store.refreshTokens[0].consumedAt).toEqual(now);
  });

  it('reports the idle bound rolled from this rotation — until the absolute cap is nearer', async () => {
    seedSession({ sessionAgeMs: SESSION_ABSOLUTE_TTL_MS - 60_000, tokenAgeMs: 24 * 60 * 60 * 1000 });

    const issued = await rotate();

    // 30 days minus a minute into the session, the absolute cap is what remains — not 7 days.
    expect(issued.refreshTokenExpiresAt.getTime()).toBe(now.getTime() + 60_000);
  });

  it('refuses a token that was never issued', async () => {
    await expect(refresh.execute({ refreshToken: 'never-issued' })).rejects.toBeInstanceOf(
      SessionInvalidError,
    );
  });

  it('refuses anything presented against a revoked session', async () => {
    seedSession({ revoked: true });

    await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(
      SessionInvalidError,
    );
  });

  describe('reuse detection', () => {
    it('revokes the whole session when a rotated-away token resurfaces past the grace', async () => {
      seedSession({ consumedAgoMs: REFRESH_REUSE_GRACE_MS + 1000 });

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(
        SessionInvalidError,
      );

      // The refusal is uniform; the revocation is the silent alarm — and it COMMITTED.
      expect(store.sessions[0].revokedReason).toBe(SESSION_REVOKED_REASON.REFRESH_REUSED);
      expect(store.rollbacks).toBe(0);
    });

    /**
     * Task 281 (§12.5.6's task-281 row (1)): a token another request spent a moment ago is a race, not a theft, and the
     * request that crossed the renewal is answered — with an access token for the same session and nothing that could be
     * renewed again, so the winner's successor stays the only live refresh token. Refusing it was what signed a member out.
     */
    it('answers a token spent within the grace with an access token alone, spending and issuing nothing', async () => {
      seedSession({ consumedAgoMs: 1000 });

      const answer = await refresh.execute({ refreshToken: raw });

      expect(answer.kind).toBe(REFRESH_ANSWER.RENEWED_ELSEWHERE);
      if (answer.kind !== REFRESH_ANSWER.RENEWED_ELSEWHERE) return;
      expect(answer.access.sessionId).toBe('session-1');
      expect(answer.access.account.id).toBe(account.id);
      expect(signer.signed).toEqual([{ sessionId: 'session-1', expiresAt: answer.access.accessTokenExpiresAt }]);
      expect(answer.access.accessTokenExpiresAt.getTime()).toBe(now.getTime() + 15 * 60 * 1000);
      expect(answer.access).not.toHaveProperty('refreshToken');
      // Nothing written: no successor of its own, the spent token's spending moment untouched, the session alive.
      expect(store.refreshTokens).toHaveLength(1);
      expect(store.refreshTokens[0].consumedAt).toEqual(new Date(now.getTime() - 1000));
      expect(store.sessions[0].revokedAt).toBeNull();
    });

    /**
     * The idle clock of a session whose token was spent runs from the spending, when its successor was issued — the
     * spent token's own issuance would end a live session that was renewed in the last second of its idle window.
     */
    it('counts a crossing session’s idle time from the renewal that spent the token', async () => {
      seedSession({ tokenAgeMs: SESSION_IDLE_TTL_MS + 1000, consumedAgoMs: 2000 });

      const answer = await refresh.execute({ refreshToken: raw });

      expect(answer.kind).toBe(REFRESH_ANSWER.RENEWED_ELSEWHERE);
    });

    it('answers a crossing past the session’s absolute cap session-expired', async () => {
      seedSession({ sessionAgeMs: SESSION_ABSOLUTE_TTL_MS, tokenAgeMs: 60_000, consumedAgoMs: 1000 });

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(SessionExpiredError);
      expect(signer.signed).toHaveLength(0);
    });

    it('refuses a crossing for an account past its setup deadline', async () => {
      store.accounts[0] = { ...account, status: ACCOUNT_STATUS.AWAITING_SETUP, setupExpiresAt: new Date(now.getTime() - 1) };
      seedSession({ consumedAgoMs: 1000 });

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(SessionInvalidError);
      expect(signer.signed).toHaveLength(0);
    });

    /**
     * The same race at its last instant: both requests read the token unspent, and the conditional consume picks the
     * other. Refused, this loser signed a member out as surely as the later one did — and two requests sent together
     * reach the api together.
     */
    it('answers the request that loses a simultaneous renewal as a crossing', async () => {
      seedSession();
      store.concurrently = () => {
        store.refreshTokens[0].consumedAt = now;
      };

      const answer = await refresh.execute({ refreshToken: raw });

      expect(answer.kind).toBe(REFRESH_ANSWER.RENEWED_ELSEWHERE);
      expect(store.refreshTokens).toHaveLength(1);
    });

    it('refuses the losing request when what spent the token ended the session', async () => {
      seedSession();
      store.concurrently = () => {
        store.refreshTokens[0].consumedAt = now;
        store.sessions[0].revokedAt = now;
      };

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(SessionInvalidError);
      expect(signer.signed).toHaveLength(0);
    });

    it('refuses a crossing on a revoked session, whatever the grace says', async () => {
      seedSession({ consumedAgoMs: 1000, revoked: true });

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(SessionInvalidError);
      expect(signer.signed).toHaveLength(0);
    });
  });

  describe('expiry honoured (§12.5.6, OQ-35)', () => {
    it('a token idle past 7 days answers session-expired', async () => {
      seedSession({ sessionAgeMs: SESSION_IDLE_TTL_MS + 1000, tokenAgeMs: SESSION_IDLE_TTL_MS + 1000 });

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(
        SessionExpiredError,
      );
      // Left unconsumed: the row still says what state the session died in.
      expect(store.refreshTokens[0].consumedAt).toBeNull();
    });

    it('rotation cannot outlive the 30-day absolute cap', async () => {
      seedSession({ sessionAgeMs: SESSION_ABSOLUTE_TTL_MS, tokenAgeMs: 60_000 });

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(
        SessionExpiredError,
      );
    });

    /**
     * The amendment of 4 Sep 2026 reaching the refresh path (OQ-35). A 13 h-old session with a
     * token minted a minute ago is well inside the *remembered* idle window and outside the
     * not-remembered cap — so this case passes for the wrong reason unless the flag is actually
     * read from the row. It is the refresh-side twin of `session-expiry.spec.ts`'s last case.
     */
    /**
     * The value the web tier writes into the cookie's `Max-Age` and checks staleness against — so a
     * refresh that reported the remembered bound for a declined session would hand the browser a
     * month-long cookie over a 12 h session. Proven absent by the gate review: hardcoding the flag
     * here left all 639 api tests green.
     */
    it('reports the shorter bound when it rotates a not-remembered session (OQ-35)', async () => {
      seedSession({ sessionAgeMs: 60 * 60 * 1000, tokenAgeMs: 60 * 60 * 1000, remembered: false });

      const issued = await rotate();

      // From SIGN-IN, not from this rotation: with the pair equal, the absolute cap binds.
      expect(issued.refreshTokenExpiresAt.getTime()).toBe(
        now.getTime() - 60 * 60 * 1000 + SESSION_SHORT_ABSOLUTE_TTL_MS,
      );
    });

    it('refuses a not-remembered session past its 12 h cap, however fresh its token', async () => {
      seedSession({
        sessionAgeMs: 13 * 60 * 60 * 1000,
        tokenAgeMs: 60_000,
        remembered: false,
      });

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(
        SessionExpiredError,
      );
    });
  });

  /**
   * Task 155 (OQ-52, §12.5.6's task-155 row): an account past its setup deadline is no account, so its
   * session ends at the next rotation rather than minting a token every route would refuse — and it
   * ends before anything is spent, so a moved account's absent deadline is no deadline at all.
   */
  describe('an account in setup', () => {
    const inSetup = (setupExpiresAt: Date | null): Account => ({
      ...account,
      status: ACCOUNT_STATUS.AWAITING_SETUP,
      setupExpiresAt,
    });

    it('ends the session of an account past its setup deadline, spending nothing', async () => {
      store.accounts[0] = inSetup(new Date(now.getTime() - 1));
      seedSession();

      await expect(refresh.execute({ refreshToken: raw })).rejects.toBeInstanceOf(
        SessionInvalidError,
      );
      // Nothing spent and nothing issued: the presented token is still unconsumed, and no successor exists.
      expect(store.refreshTokens).toHaveLength(1);
      expect(store.refreshTokens[0].consumedAt).toBeNull();
    });

    it('rotates the session of an account moved into setup, which carries no deadline', async () => {
      store.accounts[0] = inSetup(null);
      seedSession();

      const issued = await rotate();

      expect(issued.account.status).toBe('awaiting_setup');
    });
  });
});
