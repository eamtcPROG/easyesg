import 'server-only';
import {
  REFRESH_ANSWER,
  type RefreshSessionRequest,
  type RefreshSessionResponse,
  type SessionResponse,
} from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { cookies } from 'next/headers';
import { API_OUTCOME, type ApiFailure, type ApiOutcome } from '@/lib/api-outcome';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE_SECONDS, REFRESH_COOKIE } from '@/lib/session-cookie';
import { env } from '@/lib/env';
import { detachedApi } from '../api/api-client';
import { dropRegistrationGrant } from '../sealed/registration-grant';
import { sealSession, unsealLiveSession, type SessionPayload } from './session-codec';

/**
 * The session tier — the one file that touches credentials (AD-9, AD-12; task 22).
 *
 * AD-12: the access token is a short-lived (≤ 15 min) HS256 JWT carrying `session_id` and
 * **nothing else of authorization consequence** — no role, no organization, no entitlement
 * snapshot. Refresh tokens are opaque, stored server-side, rotated on use and revocable; the
 * session lives 7 days idle / 30 days absolute (OQ-35), both bounds computed by the API and
 * stated on the wire, never inferred here.
 *
 * OQ-33 (closed 21 Aug 2026, §12.5.6): the whole session travels as ONE httpOnly cookie —
 * both tokens, both expiries, the identity block — sealed AES-256-GCM under `SESSION_SECRET`.
 * `Secure; SameSite=Lax; Path=/`, `Max-Age` to the refresh expiry the API stated. Role, active
 * organization and per-report rights are read server-side per request from the session and
 * membership records; carrying `role` in a token was rejected as a live footgun (AD-12).
 *
 * **Cookie writes are legal only in Server Actions and Route Handlers** (pinned Next 16 docs,
 * `cookies.md`) — never during Server Component rendering. That constraint is load-bearing for
 * rotation: a refresh CONSUMES the single-use token (task 21), so refreshing anywhere the
 * successor cannot be persisted would leave the cookie holding a consumed value, and its next
 * presentation past the 30 s race grace reads as theft and revokes the session. Callers that
 * render must therefore read only; refresh happens in the `/api/[...path]` pass-through, in
 * actions, and — since task 26.4 — in `proxy.ts`, which is the **page-load** rotation point
 * (architecture.md §12.5.6). That last one was recorded here as a note for "task 29+" and arrived
 * early, because S-16 is the first Server Component to read the API on load and nothing else
 * rotates before a render.
 *
 * Next's two cookie-writing surfaces share no API — `next/headers` in actions and route handlers,
 * `NextResponse.cookies` in the proxy — so the write is a `SessionJar` and everything around it
 * (the staleness rule, the single flight, what each failure means) is written once, below.
 */

/**
 * Refresh slightly BEFORE the stated expiry, so a token that would die mid-flight to the API
 * is rotated instead of answered 401. 30 s also absorbs ordinary clock skew between the two
 * containers, which share a host in Compose but not in the §10.4 topology.
 */
const ACCESS_TOKEN_REFRESH_SKEW_MS = 30_000;


/**
 * `remembered` is the caller's, not the response's: the API states the session's *expiry* and never
 * the choice behind it, so on rotation it is carried forward from the payload being replaced.
 */
const toPayload = (session: SessionResponse, remembered: boolean): SessionPayload => ({
  accessToken: session.accessToken,
  accessTokenExpiresAt: session.accessTokenExpiresAt,
  refreshToken: session.refreshToken,
  refreshTokenExpiresAt: session.refreshTokenExpiresAt,
  remembered,
  account: session.account,
});

/** A sealed session and the OQ-33 attributes it must carry, ready for whichever jar places it. */
export interface SessionCookie {
  readonly name: string;
  readonly value: string;
  readonly httpOnly: true;
  readonly secure: true;
  readonly sameSite: 'lax';
  readonly path: '/';
  /**
   * Absent where the session is not remembered — a browser-session cookie, gone when the browser
   * closes (§12.5.6's web-session-cookie row, amended with OQ-35). The API's 12 h cap is the
   * authority; this is the half the person on a shared machine actually experiences.
   */
  readonly maxAge?: number;
}

/**
 * Where a rotated session is written. Two implementations because Next has two cookie-writing
 * surfaces with no common API, and neither is a superset of the other: `next/headers` reaches the
 * store Server Actions and Route Handlers own, `NextResponse.cookies` reaches the response the
 * proxy is building. The jar is the *only* thing that differs between them — deciding whether to
 * refresh, spending the single-use token exactly once, and reading a failure correctly are one
 * implementation, which is what stops the proxy growing a second, subtly different session tier.
 */
export interface SessionJar {
  write(cookie: SessionCookie): void | Promise<void>;
  clear(): void | Promise<void>;
  /**
   * The session this request alone carries, never the browser (task 281; §12.5.6's task-281 row (2)): an access token the
   * api lent a request that crossed another's renewal, sealed beside the refresh token that renewal spent. The request
   * that renewed writes the successor; this one must write nothing, or the browser would keep a spent refresh token.
   */
  lend(cookie: SessionCookie): void | Promise<void>;
}

/** The seal plus OQ-33's attributes — the `what`, leaving the jar only the `where`. */
export function sessionCookie(payload: SessionPayload): SessionCookie {
  return {
    name: REFRESH_COOKIE,
    value: sealSession(payload, env.sessionSecret),
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    // `undefined`, not 0: zero is a valid `Max-Age` meaning *expire immediately*, so it would
    // delete the cookie rather than make it session-scoped. Omitting the attribute is the only
    // spelling of "until the browser closes".
    maxAge: payload.remembered
      ? Math.max(0, Math.floor((payload.refreshTokenExpiresAt - Date.now()) / 1000))
      : undefined,
  };
}

/** The jar backed by `next/headers` — legal in a Server Action or a Route Handler, and nowhere
 *  else: a write during Server Component rendering throws. */
export const headerJar: SessionJar = {
  async write(cookie) {
    const { name, value, ...attributes } = cookie;
    (await cookies()).set(name, value, attributes);
  },
  async clear() {
    (await cookies()).delete(REFRESH_COOKIE);
  },
  /**
   * Nothing: here a write is a `Set-Cookie`. A Route Handler forwards with the session it is handed back, and a Server
   * Action's own token was renewed or lent by the proxy before the action ran.
   */
  lend() {
    return undefined;
  },
};

/**
 * Whether the access token is close enough to its stated expiry to be worth rotating.
 *
 * Exported because the proxy asks it before doing anything at all: the answer is false on all but
 * roughly one request in fifteen minutes, and on that answer the proxy does no work beyond
 * unsealing a cookie it had to read anyway.
 */
export function accessTokenIsStale(payload: SessionPayload): boolean {
  return payload.accessTokenExpiresAt <= Date.now() + ACCESS_TOKEN_REFRESH_SKEW_MS;
}

/**
 * The session a sealed cookie value carries, or `null` — absent, unsealable and past its refresh
 * bound are all the same fact. `Max-Age` should make the expired case unreachable (the browser
 * drops the cookie), but a skewed client clock is not a security boundary.
 *
 * **It takes the value rather than reading the store, because the proxy has no store** — Next's
 * two cookie surfaces share no API, exactly as `SessionJar` exists for on the writing side. That
 * asymmetry is why this sentence used to be written twice and disagreed with itself (task 112):
 * `readSession` said *absent, unsealable or expired*, and `proxy.ts`'s gate said only *absent*, so
 * a cookie that failed to unseal — a rotated `SESSION_SECRET`, a corrupted value, a tampered
 * one — passed the closed-by-default gate and rendered an authenticated screen with no token to
 * call the API with. The reader met an error state holding a session they did not have, in place
 * of the sign-in screen that would have given them one.
 */
export function liveSession(sealed: string | undefined): SessionPayload | null {
  return sealed ? unsealLiveSession({ sealed, secret: env.sessionSecret }) : null;
}

/** The same fact, read from the request scope a Server Component or action runs in. */
export async function readSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return liveSession(store.get(REFRESH_COOKIE)?.value);
}

/**
 * Sign-in: seal the issued session and write the locale cookie from the profile preference —
 * OQ-32's stated mechanism, which is how a signed-in user's language reaches the bare-path
 * redirect without the redirect knowing about sessions. Rotation deliberately does NOT come
 * through here: refreshing must not overwrite a language the user has since navigated to.
 *
 * **A session begun here ends a registration still waiting in this browser** (task 308), whoever it is for: left behind,
 * its grant would sign that account in under a reader who has since signed in as another.
 */
export async function establishSession(issued: {
  readonly session: SessionResponse;
  /** Whether the cookie persists. Named, not positional: `establishSession(x, true)` reads as
   *  nothing at all, and it is the argument that decides how long the session survives. */
  readonly remembered: boolean;
}): Promise<SessionPayload> {
  const { session, remembered } = issued;
  const payload = toPayload(session, remembered);
  await headerJar.write(sessionCookie(payload));
  await dropRegistrationGrant();
  await rememberLocale(session.account.locale);
  return payload;
}

/**
 * OQ-32's locale cookie, from a profile preference the caller has just learned — at sign-in, and since
 * task 155 when S-36's second step saves the language the person chose. One writer, so the two cannot
 * disagree about the cookie's attributes.
 */
export async function rememberLocale(locale: Locale): Promise<void> {
  (await cookies()).set(LOCALE_COOKIE, locale, {
    sameSite: 'lax',
    path: '/',
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
  });
}

/** Sign-out's local half: the cookie is gone whatever the API answered (FR-5's server-side
 *  termination is the action's half; a failed attempt leaves a row its lifetimes still bound). */
export async function destroySession(): Promise<void> {
  await headerJar.clear();
}

export type RefreshResult = { session: SessionPayload } | { failure: ApiFailure };

/** What the api answered an exchange, before any jar has seen it. */
type ExchangeOutcome = ApiOutcome<RefreshSessionResponse>;

/**
 * Task 21's build log asks exactly this of task 22: **single-flight the refreshes.** Rotation
 * consumes the presented token, so two concurrent holders of one cookie racing the refresh
 * route would each spend it. One in-flight exchange per token value; concurrent callers await the same answer and
 * **each settles it into its own jar** (§12.5.6's task-281 row (3)) — the proxy's jar is the request's own, so a flight
 * that wrote only its first caller's left the second page rendering with the stale token. The map is per bundle and
 * per process: a request crossing it from another bundle or another replica is the api's to answer, with an access
 * token alone inside the race grace (task 281).
 */
const inflightRefreshes = new Map<string, Promise<ExchangeOutcome>>();

/**
 * `detachedApi`, not `api`: the refresh authenticates by the token in its body, so attaching the
 * expiring bearer this call exists to replace adds nothing, and the proxy — one of the three
 * callers — has no request scope for `cookies()` or `getLocale()` to read. Uniform across all
 * three rather than branching, since a second code path here is a second thing to get wrong about
 * a single-use token. Nothing renders this call's problem document, so the withheld
 * `Accept-Language` costs no one a sentence.
 */
function exchangeOnce(current: SessionPayload): Promise<ExchangeOutcome> {
  const existing = inflightRefreshes.get(current.refreshToken);
  if (existing) return existing;
  const flight = detachedApi
    .post<RefreshSessionRequest, RefreshSessionResponse>('/auth/session/refresh', {
      refreshToken: current.refreshToken,
    })
    .finally(() => {
      inflightRefreshes.delete(current.refreshToken);
    });
  inflightRefreshes.set(current.refreshToken, flight);
  return flight;
}

/** One caller's half of an exchange: its answer, placed in that caller's jar. */
async function settle(input: {
  readonly outcome: ExchangeOutcome;
  readonly current: SessionPayload;
  readonly jar: SessionJar;
}): Promise<RefreshResult> {
  const { outcome, current, jar } = input;
  if (outcome.status === API_OUTCOME.Ok) {
    if (outcome.value.kind === REFRESH_ANSWER.RENEWED_ELSEWHERE) {
      // Another request renewed with this token a moment ago (task 281). This request goes on with the access token it
      // was lent; the refresh token stays the spent one, carried for this request alone and never written back.
      const lent: SessionPayload = {
        ...current,
        accessToken: outcome.value.accessToken,
        accessTokenExpiresAt: outcome.value.accessTokenExpiresAt,
        account: outcome.value.account,
      };
      await jar.lend(sessionCookie(lent));
      return { session: lent };
    }
    // The choice survives rotation — see `toPayload`. Re-deriving it here would make every
    // refreshed session persistent.
    const payload = toPayload(outcome.value, current.remembered);
    await jar.write(sessionCookie(payload));
    return { session: payload };
  }
  if (outcome.status === API_OUTCOME.Problem) {
    // The API judged the session dead (expired bound, a token spent past the race grace, revocation). The cookie
    // is now worthless: drop it so the next navigation redirects to sign-in instead of
    // presenting a dead token forever. `unreachable` deliberately keeps the cookie — a network
    // blip must not sign anyone out.
    await jar.clear();
  }
  return { failure: outcome };
}

/**
 * Rotate if the access token is stale, writing the successor into `jar`. The single flight is
 * keyed on the token being spent, so concurrent callers — a page issuing several parallel reads,
 * or a proxy pass racing an action — await one exchange rather than each spending it.
 */
export async function refreshSession(input: {
  readonly current: SessionPayload;
  readonly jar: SessionJar;
}): Promise<RefreshResult> {
  if (!accessTokenIsStale(input.current)) return { session: input.current };
  return settle({ outcome: await exchangeOnce(input.current), ...input });
}

/**
 * Rotate **now**, whatever the access token's age (task 155) — for a Server Action whose own write has
 * changed what the session's identity block says: an account completing its setup is `active`, with a
 * name and a language it did not have. The API answers a refresh with the account as it stands, so
 * rotation is the honest way to re-read it; patching the sealed payload here would be a second copy of
 * the account, free to disagree with the first. Where another request renewed with the same token a moment
 * before (task 281), the cookie is the one that renewal writes, and its identity block is re-read at the next.
 */
export async function renewSession(current: SessionPayload): Promise<RefreshResult> {
  return settle({ outcome: await exchangeOnce(current), current, jar: headerJar });
}

/** Refresh-on-expiry seam for Route Handlers and Server Actions — `refreshSession` with the jar
 *  those two surfaces own. Returns the live session, or the failure that says why there is none. */
export function withFreshAccessToken(current: SessionPayload): Promise<RefreshResult> {
  return refreshSession({ current, jar: headerJar });
}
