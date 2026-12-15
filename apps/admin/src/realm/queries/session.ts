import { queryOptions, type QueryClient } from '@tanstack/react-query';
import {
  API_OUTCOME,
  type AdminChallengeRequest,
  type AdminChallengeResponse,
  type AdminFactorRequest,
  type AdminRecoveredSession,
  type AdminRecoveryRequest,
  type AdminSessionResponse,
  type ApiOutcome,
} from '@easyesg/contracts';
import { api } from '../api/api-client';
import { operatorOf, type ConsoleOperator } from '../tools/console-operator';

/**
 * The administrative auth realm — session handling for `admin.<host>` (task 23).
 *
 * The session itself lives NOWHERE in this app: it is the sealed httpOnly cookie the api set
 * (OQ-17 — the token handler is `POST /auth/admin/session` on the api), rotated server-side
 * inside `GET`'s resolve. What this module holds is the console's *view* of it — the operator's
 * identity block — as a TanStack Query entry, because "am I signed in" is server state like any
 * other (§11.2) and the router's guard and the strip both read it.
 *
 * Sign-in is A-01's two-step handshake (24 Aug 2026): the credential opens a sealed
 * five-minute challenge, the factor completes it — both cookies the api's, neither readable
 * here. §12.5.6's task-23 rows carry the whole design: 8 h idle / 12 h absolute, `SameSite=Strict`,
 * mandatory TOTP (FR-75), and the CSRF stance the api enforces (Origin proof + CORS pinned to
 * this origin — which is why `vite.config.ts` deliberately has no dev proxy).
 *
 * **`realm/` is a leaf, and it is not a feature.** `admin-realm-is-a-leaf` forbids it importing
 * `features/**`: the session, the API client and A-01's screen are what every feature depends on,
 * so a reference back would make whatever it reached a dependency of both bounded contexts at once.
 * A-01 lives here rather than in `features/` because it serves PA and BO and belongs to neither.
 */
export const ADMIN_SESSION_QUERY_KEY = ['admin-session'] as const;

/** The one route this realm speaks to — OQ-17's token handler. */
const ADMIN_SESSION_PATH = '/auth/admin/session';

/**
 * `null` means "no session — sign in", and it is a VALUE, not an error: the guard branches on
 * it, and an error would make Query retry an answer that is already final. Network failure
 * stays thrown, so an unreachable api reads as the error it is rather than as signed-out.
 */
export const adminSessionQuery = queryOptions({
  queryKey: ADMIN_SESSION_QUERY_KEY,
  queryFn: async (): Promise<ConsoleOperator | null> => {
    const outcome = await api.get<AdminSessionResponse>(ADMIN_SESSION_PATH);
    if (outcome.status === API_OUTCOME.Ok) return operatorOf(outcome.value);
    if (outcome.status === API_OUTCOME.Problem) return null;
    throw new Error('admin session probe: the API is unreachable');
  },
  // A 401 is final until someone signs in; a live session is re-proven on the realm's own
  // navigations rather than by a poll — the cookie's rotation happens server-side regardless.
  staleTime: 60 * 1000,
  retry: false,
});

/**
 * A-01's exit: the operator the api has just signed in, and nothing read before them (task 277.1). **What the cache
 * holds is dropped first** — a cold address starts its screen's reads beside the probe, so an arrival with no session
 * leaves their refusals behind, and a screen drawing one sends the operator back here. The same goes for an answer read
 * by whoever was signed in on this tab before.
 */
export function holdSession({
  queryClient,
  operator,
}: {
  readonly queryClient: QueryClient;
  readonly operator: ConsoleOperator;
}): void {
  queryClient.removeQueries();
  queryClient.setQueryData(adminSessionQuery.queryKey, operator);
}

/** UC-68 step one: the credential. The sealed five-minute challenge rides an httpOnly cookie
 *  the api set; what returns is only whose factor is awaited, and until when. */
export function beginSignIn(
  command: AdminChallengeRequest,
): Promise<ApiOutcome<AdminChallengeResponse>> {
  return api.post<AdminChallengeRequest, AdminChallengeResponse>(
    `${ADMIN_SESSION_PATH}/challenge`,
    command,
  );
}

/** UC-68 step two: the factor against the challenge cookie. Success answers the operator. */
export function completeSignIn(
  command: AdminFactorRequest,
): Promise<ApiOutcome<ConsoleOperator>> {
  return api
    .post<AdminFactorRequest, AdminSessionResponse>(ADMIN_SESSION_PATH, command)
    .then((outcome) =>
      outcome.status === API_OUTCOME.Ok
        ? { ...outcome, value: operatorOf(outcome.value) }
        : outcome,
    );
}

/**
 * UC-212's way back (task 144; A-01's third step since task 151): the address, the password and one
 * recovery code together. The code is judged before the password, it is spent, a lock is released,
 * and success is a full session that says how many codes remain.
 */
export function recoverSignIn(
  command: AdminRecoveryRequest,
): Promise<ApiOutcome<AdminRecoveredSession>> {
  return api.post<AdminRecoveryRequest, AdminRecoveredSession>(
    `${ADMIN_SESSION_PATH}/recovery`,
    command,
  );
}

/** FR-5's shape for the realm: server-side revocation plus the cleared cookie, in one call. */
export function signOut(): Promise<ApiOutcome<undefined>> {
  return api.delete(ADMIN_SESSION_PATH);
}
