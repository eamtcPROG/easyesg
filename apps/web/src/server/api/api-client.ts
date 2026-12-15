import 'server-only';
import {
  answersNoBody,
  readProblemDocument,
  readResultList,
  readResultObject,
} from '@easyesg/contracts';
import { cookies } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { API_OUTCOME, type ApiFailure, type ApiOutcome, type ListResult } from '@/lib/api-outcome';
import { buildListQuery, type ListQuery } from '@/lib/pagination';
import { REFRESH_COOKIE } from '@/lib/session-cookie';
import { env } from '@/lib/env';
import { outcomeEndsSession } from '@/lib/session-standing';
import { outcomeOwesLegalAcceptance } from '@/lib/legal-acceptance-standing';
import { clientRefusalOf, outcomeRefusesClientEntry } from '@/lib/client-refusal';
import { unsealLiveSession } from '../session/session-codec';
import { redirectToSignIn } from '../session/sign-in-redirect';
import { redirectToLegalAcceptance } from '../session/legal-acceptance-redirect';
import { redirectToClientRefusal } from '../session/client-refusal-redirect';

/**
 * The typed client for the public API. **The only place that knows the wire conventions — and
 * the only place that assembles ambient request context** (post-close review, 20 Aug 2026:
 * iftamaster's `GeneralAxiosRepository` is the reference shape — its call sites never attach a
 * token or a timezone header themselves, the seam does). Here the ambient context is the
 * active locale: `getLocale()` is resolved HERE and rides `Accept-Language` on every call, so
 * problem text and envelope messages arrive resolved in the language the user is reading —
 * and no action repeats the resolution. Since task 22 the access token is the second piece:
 * read from the sealed session cookie (never rotated here — see `sessionAuthorization`) and
 * attached as the `Authorization` bearer whenever a session exists.
 *
 * Three response shapes have to be told apart, and getting this wrong once means getting it
 * wrong everywhere — which is why it is written here and nowhere else (§6.8):
 *
 * 1. **Success is enveloped.** A global interceptor wraps every success in `ResultObjectDto<T>`
 *    (`htmlcode`, `object`, `messages`) or `ResultListDto<T>` (`htmlcode`, `objects`, `total`,
 *    `totalpages`, `messages`). There is no `error: boolean` field — failures never travel
 *    this way. `messages[]` is surfaced on the Ok outcome: `WARNING` is how AD-5's
 *    `allow_with_warning` reaches a caller, and a client that dropped it would swallow that
 *    surface silently.
 * 2. **Errors are not enveloped.** They leave as RFC 9457 `application/problem+json`, with
 *    `title`/`detail` already resolved in the request's negotiated locale (OQ-46) and in
 *    NFR-79's three-part shape — so a screen renders them as received and never maps a slug to
 *    a sentence.
 * 3. **Bypasses**: an explicit 204, and a 202 with no body (`value` is `undefined`) — **a 202 may carry the envelope**
 *    since task 47.4, when the route answers what it accepted (the export request's record, whose id is its job's), and
 *    then it is read like any other; and
 *    `StreamableFile`/`Buffer` byte streams — those are downloads, they must pass through the
 *    `/api/[...path]` proxy byte-for-byte (FR-53), and they are deliberately NOT this client's
 *    job.
 *
 * Every outcome leaves as one `ApiOutcome<T>` (`@/lib/api-outcome`), which travels unchanged
 * through a Server Action to the component — the action only projects the value with
 * `mapOutcome`. A list call's value is `ListResult<T>`, so lists ride the same container. The
 * `unreachable` member exists because the screens must render NFR-79's three-part explanation
 * from the *bundled* catalogue when the API is down (OQ-43) — it also absorbs the timeout and
 * any non-problem gateway failure, which to the user are the same fact with the same remedy.
 *
 * Types come from `@easyesg/contracts`, generated from `apps/api`'s OpenAPI and diffed in CI
 * (P-5). `apps/api` produces that package and must never import it; this app consumes it.
 * List queries are built by `@/lib/pagination`, the typed inverse of the API's
 * `ListQueryInterceptor`.
 *
 * `API_BASE_URL` carries the `/api/v1` prefix (the committed `.env.example` convention), so
 * `path` here is version-relative: `/auth/register`, never `/api/v1/auth/register`.
 *
 * **A session the api has ended is answered here, and nowhere else** (task 161; `architecture.md`
 * §12.5.6's task-161 row). The sealed cookie outlives a session ended elsewhere until its access token
 * falls due, so a request can carry a bearer the api refuses. When it does — `authentication-required`
 * or `session-expired`, on a request this seam attached the bearer to — the caller is sent to sign in
 * with the address it asked for kept, whatever it was: a read during render, a write from a Server
 * Action. Task 160 put that check on each screen and each data module instead, and two screens that
 * read during render were never given it; here a read added tomorrow has it already.
 */
const PROBLEM_MEDIA_TYPE = 'application/problem+json';

/**
 * A stuck upstream must fail the Server Action, not hang it: the interactive budgets are
 * sub-second (§8.5), so ten seconds is already the far side of wrong, and the abort surfaces
 * as `unreachable` — the outcome whose catalogue text tells the user to try again. One read sets a shorter limit of its
 * own, `detachedApi.get`, since it stands before every page (task 274).
 */
const REQUEST_TIMEOUT_MS = 10_000;

const METHOD = {
  Get: 'GET',
  Post: 'POST',
  Patch: 'PATCH',
  Put: 'PUT',
  Delete: 'DELETE',
} as const;

type Method = (typeof METHOD)[keyof typeof METHOD];

/**
 * Whether a call may assemble ambient request context — the active locale and the session's
 * bearer token.
 *
 * The seam's rule is that context is assembled here and never at call sites, and `Detached` does
 * not weaken it: it names the one caller for which the context does not exist. `proxy.ts` runs
 * before Next establishes a request scope, so `cookies()` and `getLocale()` have nothing to read
 * there — and the single call it makes, the refresh exchange, wants neither. It authenticates by
 * the token in its own body (task 21: possession is the proof, and it works after the access token
 * has expired), and its answer is read by machinery rather than rendered to a person, so no
 * `Accept-Language` changes what happens. **Since task 252 its second call is `GET /locales`**, a public read the proxy
 * routes by, which is bound to no one and worded in no language — the same two properties.
 *
 * Anything else reaching for `Detached` is a call that has quietly dropped the caller's language
 * and identity, which is exactly the drift the seam exists to prevent.
 */
const REQUEST_CONTEXT = {
  Ambient: 'ambient',
  /**
   * Ambient context, and **an ended session handed back as the outcome** rather than answered with a
   * redirect (task 161) — and since task 195 an acceptance owed, handed back the same way. For §4.3's
   * branch alone — `observingApi` below says why.
   */
  Observed: 'observed',
  /**
   * Ambient context, and **a refused entry into a client handed back** (task 267) — the switch's own refusal, which
   * keeps the session's organization and is the switcher's notice, not S-37's. For `switchingApi` alone.
   */
  Switching: 'switching',
  Detached: 'detached',
} as const;

type RequestContext = (typeof REQUEST_CONTEXT)[keyof typeof REQUEST_CONTEXT];

/**
 * The body READERS live in `@easyesg/contracts` since task 23 (`outcome.ts` there carries the
 * validate-never-cast argument in full) — this seam keeps what is its own: turning a reader's
 * throw into `unreachable`, and logging the reason for a developer without the body (NFR-30).
 *
 * **Every path to `unreachable` logs, and that sentence was false until 3 Sep 2026.** Three
 * failures produce it — the fetch never completing, a non-problem HTTP status, and a body no
 * reader can use — and only the third said anything. The first two are the ones an operator
 * actually needs: they mean the API is unreachable or something else answered for it, which is
 * a fact about the deployment rather than about one request.
 */
/**
 * Parses a JSON body, turning any failure — malformed JSON, or a body that is not the envelope
 * this tier expects — into `unreachable`. The reason is logged for a developer, without the body.
 */
async function readBody<T>(
  response: Response,
  path: string,
  read: (body: unknown) => T,
): Promise<T | null> {
  try {
    return read(await response.json());
  } catch (error) {
    console.error(`api-client: unusable response body`, {
      path,
      status: response.status,
      reason: error instanceof Error ? error.message : 'unparseable JSON',
    });
    return null;
  }
}

/**
 * The second piece of ambient context, joining the locale as task 20's docblock said it would:
 * the access token from the sealed session cookie (task 22, OQ-33). Read-only on purpose —
 * this seam serves Server Components, where cookie writes throw, so it must never rotate;
 * `session.ts` owns rotation and the callers that may. Attached whenever a session exists,
 * **access-token expiry included**: the API is the authority on token liveness, and withholding a
 * token this tier merely *believes* expired would turn clock skew into a 401 the API never issued.
 *
 * **That reasoning is about the access token and was reading one clause too few** (task 112). This
 * unsealed without checking the *refresh* bound, so a session past its absolute end still produced
 * a bearer — one the API would refuse anyway, from a session this tier already knows is over. It
 * was the last of four readings of *does this request carry a session*, and the one nobody had
 * looked at: the sweep that found the other three named `/api/[...path]` and that route reaches
 * this through `readSession`, already correct. `unsealLiveSession` is now the single reading, and
 * it lives in the codec rather than in `session.ts` because this module may not import that one.
 */
async function sessionAuthorization(): Promise<Record<string, string>> {
  const sealed = (await cookies()).get(REFRESH_COOKIE)?.value;
  const session = sealed ? unsealLiveSession({ sealed, secret: env.sessionSecret }) : null;
  return session ? { authorization: `Bearer ${session.accessToken}` } : {};
}

/** Everything up to reading a success body: fetch, ambient context, problem/unreachable. */
async function send(
  method: Method,
  path: string,
  body?: unknown,
  context: RequestContext = REQUEST_CONTEXT.Ambient,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<{ response: Response } | ApiFailure> {
  const ambient = context !== REQUEST_CONTEXT.Detached;
  const locale = ambient ? await getLocale() : null;
  const authorization = ambient ? await sessionAuthorization() : {};

  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers: {
        ...(locale ? { 'accept-language': locale } : {}),
        ...authorization,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    // **A request that never completed is the one failure an operator must be able to see**, and
    // until 3 Sep 2026 it was the one this seam said nothing about: the `catch` took no binding, so
    // a dead API, a DNS failure and a timed-out call were indistinguishable from each other and
    // from silence. Found while diagnosing a browser run in which every registration failed and the
    // server log was empty.
    //
    // The failure's CLASS, never the request: a register body carries an address and a password
    // (NFR-30), and a URL is enough to locate the call. `TimeoutError` is the name worth telling
    // apart — `AbortSignal.timeout` raises it, and a slow API and a dead one need different answers
    // from whoever is holding the pager.
    console.error('api-client: request did not complete', {
      method,
      path,
      reason: error instanceof Error ? error.name : 'unknown',
    });
    return { status: API_OUTCOME.Unreachable };
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes(PROBLEM_MEDIA_TYPE)) {
    const problem = await readBody(response, path, (body) =>
      readProblemDocument(body, response.status),
    );
    // Only unparseable JSON reaches null here — `readProblemDocument` repairs everything else.
    if (!problem) return { status: API_OUTCOME.Unreachable };
    const failure = { status: API_OUTCOME.Problem, problem } as const;
    // The switch is ambient for every refusal but its own (task 267): an ended session or an acceptance owed is still
    // answered here, whoever asked.
    const answersEndings = context === REQUEST_CONTEXT.Ambient || context === REQUEST_CONTEXT.Switching;
    // **Only where this seam sent the bearer**: without one the refusal is the caller's to answer —
    // S-02's setup grant holds no session — and a public route never reads a bearer, so sign-in's own
    // reads cannot send it to itself.
    if (answersEndings && 'authorization' in authorization && outcomeEndsSession(failure)) {
      return redirectToSignIn();
    }
    // Task 195, the same shape: the account owes an acceptance of the terms in force, which only the api knows — a
    // release moves a version while sessions are held — so the first request it refuses sends the reader to S-43.
    if (answersEndings && 'authorization' in authorization && outcomeOwesLegalAcceptance(failure)) {
      return redirectToLegalAcceptance();
    }
    // Task 267: a request that found the session inside a client it may no longer enter — through a firm, or since
    // task 248.2 through a monitor. The api refuses every such
    // request until the reader chooses again, so the reader goes to S-37, signed in, told why and which client — from a
    // read or a write, and from §4.3's branch too, which would otherwise read the refusal as *could not load*. Never from
    // the switch, whose refusal moves nothing and is answered where it was asked.
    if (
      context !== REQUEST_CONTEXT.Switching &&
      'authorization' in authorization &&
      outcomeRefusesClientEntry(failure)
    ) {
      return redirectToClientRefusal(clientRefusalOf(failure.problem));
    }
    return failure;
  }

  if (!response.ok) {
    // A non-problem failure means something other than the API answered (an edge 502, a
    // half-started stack). To the user that is indistinguishable from unreachable, and the
    // remedy — try again — is the same. **To an operator it is not**: the status says which
    // hop answered, and without it the two causes look alike in the only place they differ.
    console.error('api-client: non-problem failure from upstream', {
      method,
      path,
      status: response.status,
    });
    return { status: API_OUTCOME.Unreachable };
  }

  return { response };
}

async function requestObject<TObject>(
  method: Method,
  path: string,
  body?: unknown,
  context?: RequestContext,
  timeoutMs?: number,
): Promise<ApiOutcome<TObject>> {
  const sent = await send(method, path, body, context, timeoutMs);
  if (!('response' in sent)) return sent;

  // §6.8's bypasses — a 204, and a 202 with nothing to say; a 202 answering what it accepted is read (task 47.4).
  if (answersNoBody({ status: sent.response.status, contentType: sent.response.headers.get('content-type') })) {
    return { status: API_OUTCOME.Ok, value: undefined as TObject, messages: [] };
  }

  const envelope = await readBody(sent.response, path, (body) =>
    readResultObject<TObject>(body, path),
  );
  if (!envelope) return { status: API_OUTCOME.Unreachable };

  return { status: API_OUTCOME.Ok, value: envelope.object, messages: envelope.messages };
}

async function requestList<TObject>(
  path: string,
  query?: ListQuery,
  context?: RequestContext,
): Promise<ApiOutcome<ListResult<TObject>>> {
  const search = buildListQuery(query);
  // A path may carry a parameter of its own beside the grammar — S-16's `search` (task 203.2) — so the grammar joins it.
  const joined = search ? `${path}${path.includes('?') ? '&' : '?'}${search}` : path;
  return readList<TObject>({ sent: await send(METHOD.Get, joined, undefined, context), path });
}

/**
 * A write answered by a list — the ask for a report, one request per company asked (task 247). The list envelope is
 * read as a read's is; no list grammar is sent, since the route answers what it wrote rather than a page of a store.
 */
async function requestWrittenList<TBody, TObject>(
  path: string,
  body: TBody,
): Promise<ApiOutcome<ListResult<TObject>>> {
  return readList<TObject>({ sent: await send(METHOD.Post, path, body), path });
}

async function readList<TObject>(input: {
  readonly sent: { response: Response } | ApiFailure;
  readonly path: string;
}): Promise<ApiOutcome<ListResult<TObject>>> {
  const { sent, path } = input;
  if (!('response' in sent)) return sent;

  const envelope = await readBody(sent.response, path, (body) =>
    readResultList<TObject>(body, path),
  );
  if (!envelope) return { status: API_OUTCOME.Unreachable };

  const { messages, ...value } = envelope;
  return { status: API_OUTCOME.Ok, value, messages };
}

/**
 * The verb surface. One method per §6.8 shape a route can take; a new consumer picks a verb
 * and a projection, and nothing else. `delete` returns `undefined` by default because the
 * API's deletes answer 204.
 */
export const api = {
  get: <TObject>(path: string): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Get, path),

  getList: <TObject>(path: string, query?: ListQuery): Promise<ApiOutcome<ListResult<TObject>>> =>
    requestList<TObject>(path, query),

  post: <TBody, TObject>(path: string, body: TBody): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Post, path, body),

  postList: <TBody, TObject>(path: string, body: TBody): Promise<ApiOutcome<ListResult<TObject>>> =>
    requestWrittenList<TBody, TObject>(path, body),

  patch: <TBody, TObject>(path: string, body: TBody): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Patch, path, body),

  /** An idempotent write to a path naming what it replaces — the session's organization since task
   *  83.3. The API's one `PUT` answers 204, so `undefined` is its `TObject`. */
  put: <TBody, TObject>(path: string, body: TBody): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Put, path, body),

  /**
   * `delete` returns `undefined` by default because the API's deletes answer 204 — and it
   * accepts a body because `DELETE /auth/session` authenticates by the refresh token it
   * carries (task 21: possession is the proof, and it works after the access token expired).
   */
  delete: <TBody = undefined, TObject = undefined>(
    path: string,
    body?: TBody,
  ): Promise<ApiOutcome<TObject>> => requestObject<TObject>(METHOD.Delete, path, body),
} as const;

/**
 * The two reads with **an ended session handed back** instead of answered (task 161).
 *
 * One caller, named rather than general, like `detachedApi` below: §4.3's branch
 * (`server/session/post-sign-in.ts`), where *the session has ended* is an answer its callers act on
 * themselves. The sign-in gate serves the form for it — a redirect to sign-in would be a redirect to
 * itself — S-02's actions clear the cookie with it, S-03 offers sign-in beside the invitation with it,
 * and the branch after a sign-in maps it like any other answer. None of them renders the chrome, whose
 * memberships read goes through `api` and redirects. Anything else reaching for this is a read that has
 * quietly gone back to answering *could not load* for a session that has ended.
 */
export const observingApi = {
  get: <TObject>(path: string): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Get, path, undefined, REQUEST_CONTEXT.Observed),

  getList: <TObject>(path: string, query?: ListQuery): Promise<ApiOutcome<ListResult<TObject>>> =>
    requestList<TObject>(path, query, REQUEST_CONTEXT.Observed),
} as const;

/**
 * The session's switch with **a refused entry into a client handed back** (task 267) — `PUT /session/organization`
 * alone. Its refusal keeps the organization the session had, so it is the switcher's notice, S-37's own list's, or —
 * restoring after re-authentication — nobody's; sent to S-37 instead, it would say *taken out* of a client the reader
 * never entered. Every caller of the switch takes it — today the switcher, S-37's choice and `resumeSession`.
 */
export const switchingApi = {
  put: <TBody, TObject>(path: string, body: TBody): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Put, path, body, REQUEST_CONTEXT.Switching),
} as const;

/**
 * The same client with the ambient context withheld — see `REQUEST_CONTEXT`.
 *
 * Two callers, each named rather than general on purpose: `proxy.ts`'s page-load rotation
 * (architecture.md §12.5.6, task 26.4), and since task 252 the locales offered
 * (`server/data/locale-offer.ts`), which the proxy routes by before any request scope exists. `get`
 * is for that read alone — a public one, bound to no tenant and worded in no language; any other
 * `get` here would be a read whose tenant nobody bound. It is given its limit rather than the seam's ten
 * seconds (task 274), because what waits on it is every page.
 */
export const detachedApi = {
  get: <TObject>(path: string, { timeoutMs }: { readonly timeoutMs: number }): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Get, path, undefined, REQUEST_CONTEXT.Detached, timeoutMs),

  post: <TBody, TObject>(path: string, body: TBody): Promise<ApiOutcome<TObject>> =>
    requestObject<TObject>(METHOD.Post, path, body, REQUEST_CONTEXT.Detached),
} as const;
