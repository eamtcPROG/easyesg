import type { Account } from '@api/modules/identity/account/models/account.model';
import type { SecondFactorAnswer } from '@api/modules/identity/account/models/totp.model';

/**
 * The session as it crosses the store port. Not a TypeORM entity (AD-14 constraint 1), and
 * instants are `Date` — epoch-ms is the wire's representation, converted in the DTO (OQ-50).
 */

/**
 * Why a session stopped being valid — the closed vocabulary of the migration's
 * `session_revoked_reason_known` CHECK, mirrored here as the house `as const` pattern
 * (apps/api/CLAUDE.md). Expiry is deliberately NOT a member: an expired session is computed from
 * its instants (`session-expiry.ts`), never written, so it cannot appear here.
 */
export const SESSION_REVOKED_REASON = {
  /** UC-06 — the user ended it. */
  SIGNED_OUT: 'signed_out',
  /** A rotated-away refresh token was presented outside the race grace — treated as theft. */
  REFRESH_REUSED: 'refresh_reused',
  /** FR-6 — a consumed reset link invalidates every session for the account. */
  PASSWORD_RESET: 'password_reset',
  /**
   * FR-7 — the user changed their password from a settings screen and elected to end their other
   * sessions. Distinct from `PASSWORD_RESET` because the events differ in every way that matters
   * to whoever answers the support call: this user was signed in, chose it, and keeps the session
   * they chose it from.
   */
  PASSWORD_CHANGED: 'password_changed',
} as const;

export type SessionRevokedReason =
  (typeof SESSION_REVOKED_REASON)[keyof typeof SESSION_REVOKED_REASON];

export interface Session {
  readonly id: string;
  readonly accountId: string;
  /** The absolute lifetime's anchor (§12.5.6, OQ-35). */
  readonly createdAt: Date;
  /**
   * S-01's *Keep me signed in on this device* — which of §12.5.6's two lifetime pairs bounds this
   * session (OQ-35 amended 4 Sep 2026). The row stores the CHOICE and never a deadline, so an
   * amendment to either pair is a constant here rather than a data migration.
   */
  readonly remembered: boolean;
  readonly revokedAt: Date | null;
}

/**
 * What creating a session needs — one named input rather than four positional arguments.
 *
 * `remembered` is why: `(accountId, hash, at)` were three distinct types and safe positionally, but
 * a bare `true` in fourth place says nothing at the call site about which of two lifetime policies
 * it selects. CLAUDE.md's rule is about parameters a swap could silently transpose; this is the
 * neighbouring case it exists for — an argument whose *meaning* is unreadable without counting.
 */
export interface NewSession {
  readonly accountId: string;
  /** The first refresh token's hash. Session and token are written together — see the store. */
  readonly refreshTokenHash: Buffer;
  /** The person's answer at sign-in. Never changed afterwards: the migration grants no UPDATE. */
  readonly remembered: boolean;
  readonly at: Date;
}

/**
 * A refresh token as looked up by its hash, flattened with the session facts every decision
 * needs — one shape for the refresh, sign-out and reuse-detection paths, so the store answers
 * "what did the caller present" in one query.
 */
export interface PresentedRefreshToken {
  readonly tokenId: string;
  readonly sessionId: string;
  readonly accountId: string;
  /** The idle lifetime's anchor for the current window. */
  readonly tokenIssuedAt: Date;
  /** Non-null means the token was rotated away — presenting it is the reuse signal. */
  readonly tokenConsumedAt: Date | null;
  readonly sessionCreatedAt: Date;
  /** The session's lifetime policy, carried so the refresh path judges expiry against the right pair. */
  readonly sessionRemembered: boolean;
  readonly sessionRevokedAt: Date | null;
}

/**
 * What a successful sign-in or refresh hands back through the service to the controller: the
 * tokens with their honest expiries, and the account for the response's identity block (the web
 * tier writes `NEXT_LOCALE` from `account.locale` at sign-in — OQ-32).
 */
export interface IssuedSession {
  readonly account: Account;
  readonly sessionId: string;
  readonly accessToken: string;
  readonly accessTokenExpiresAt: Date;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: Date;
}

/**
 * The second step's answer (task 190): the session, and which kind of code earned it. The kind is how the web knows to
 * say how many recovery codes remain (UC-195 step 3); it is a fact about this step, so it rides beside the session
 * rather than inside it.
 */
export interface CompletedFactorChallenge {
  readonly session: IssuedSession;
  readonly answeredWith: SecondFactorAnswer;
}

/**
 * What sign-in answers (UC-04, UC-194; task 27.3) — an `as const` with the union derived, like
 * every closed vocabulary here, because a literal compared at two sites does not error when it is
 * typo'd, it simply takes the wrong branch.
 *
 * Two members and not three: a *refusal* is a thrown `DomainError` mapped by the problem filter,
 * as it was before this task. These are the two ways sign-in **succeeds** — with a session, or
 * with one more step to take — and modelling a refusal here would give the controller two ways to
 * express failure and the reader no way to know which one a route uses.
 */
export const SIGN_IN_OUTCOME = {
  SIGNED_IN: 'signed_in',
  CHALLENGED: 'challenged',
} as const;

export type SignInOutcomeKind = (typeof SIGN_IN_OUTCOME)[keyof typeof SIGN_IN_OUTCOME];

/**
 * A discriminated union rather than one shape with optional halves, so "a challenge with a session
 * in it" is unrepresentable rather than merely never written.
 */
export type SignInOutcome =
  | { readonly kind: typeof SIGN_IN_OUTCOME.SIGNED_IN; readonly session: IssuedSession }
  | {
      readonly kind: typeof SIGN_IN_OUTCOME.CHALLENGED;
      /** Sealed and opaque; the client stores it and presents it back (§12.5.6, task 27.3). */
      readonly challenge: string;
      readonly expiresAt: Date;
    };

/**
 * What a refresh answers (AD-12; task 281) — the session rotated, as sign-in answers it, or, for a token another request
 * spent inside the race grace, an access token for the same session and nothing that could be renewed again. The
 * rotation keeps sign-in's own member, so a client that reads `kind` on every session answer reads one vocabulary.
 */
export const REFRESH_ANSWER = {
  SIGNED_IN: SIGN_IN_OUTCOME.SIGNED_IN,
  RENEWED_ELSEWHERE: 'renewed_elsewhere',
} as const;

export type RefreshAnswerKind = (typeof REFRESH_ANSWER)[keyof typeof REFRESH_ANSWER];

/**
 * An access token lent to the request that crossed another's renewal (§12.5.6's task-281 row (1)): the session's, signed
 * afresh, with the account for the identity block — and **no refresh token**, so the renewal it crossed holds the only
 * live one. A caller forwards with it and keeps nothing.
 */
export interface LentAccess {
  readonly account: Account;
  readonly sessionId: string;
  readonly accessToken: string;
  readonly accessTokenExpiresAt: Date;
}

export type RefreshAnswer =
  | { readonly kind: typeof REFRESH_ANSWER.SIGNED_IN; readonly session: IssuedSession }
  | { readonly kind: typeof REFRESH_ANSWER.RENEWED_ELSEWHERE; readonly access: LentAccess };
