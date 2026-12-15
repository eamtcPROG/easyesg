import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * What `POST /auth/session/refresh` answers (AD-12; task 281, `architecture.md` §12.5.6's task-281 row) — the
 * consumer-side mirror of `apps/api`'s `REFRESH_ANSWER` (`src/modules/identity/session/models/session.model.ts`), kept
 * here for `PROBLEM_TYPE`'s stated reason: the api produces this package and must never import it, so this is a copy
 * changed together with its source by hand.
 *
 * `signed_in` is the rotated session, its successor pair replacing the one presented. `renewed_elsewhere` answers a
 * request whose refresh token another request spent a moment ago: an access token for that request alone, and no
 * refresh token, so a client keeps what the other renewal answered and nothing from this one. A client **branches on
 * this**, never on the presence of `refreshToken`. Held to the wire at compile time below.
 */
export const REFRESH_ANSWER = {
  SIGNED_IN: 'signed_in',
  RENEWED_ELSEWHERE: 'renewed_elsewhere',
} as const;

export type RefreshAnswerKind = (typeof REFRESH_ANSWER)[keyof typeof REFRESH_ANSWER];

type WireRefreshAnswer =
  | components['schemas']['SessionResponseDto']['kind']
  | components['schemas']['RenewedElsewhereResponseDto']['kind'];

/** Compiles only while the mirror and the generated enums agree, in both directions. */
export const REFRESH_ANSWER_MIRRORS_WIRE: SameSet<RefreshAnswerKind, WireRefreshAnswer> = true;
