import { AsyncLocalStorage } from 'node:async_hooks';
import type { QueryRunner } from 'typeorm';
import { SOURCE_LOCALE, type Locale } from '@easyesg/i18n';
import type { ActingFirm } from '@api/modules/core/advisor/models/advisor-entry.model';
import type { ActingRole } from '@api/modules/identity/membership/models/membership.model';

/**
 * The one AsyncLocalStorage in the process.
 *
 * Entered by middleware — before guards, not inside an interceptor. That ordering is
 * load-bearing: guards need to write the resolved actor and organization into the store,
 * and `als.run(ctx, () => next.handle())` from an interceptor only holds for the
 * synchronous subscription, so an awaiting handler can lose it.
 */
export interface RequestContext {
  correlationId: string;
  /**
   * Negotiated from `Accept-Language` by the middleware (OQ-46). Every user-facing string this
   * request produces — problem+json `title` and `detail`, envelope messages — is resolved in it.
   * Held here rather than passed down because the exception filter needs it and never sees a
   * service signature.
   */
  locale: Locale;
  /**
   * The caller's address, for §12.5.6's per-(IP, account) auth throttle (task 21). Until task 71
   * configures Express's `trust proxy` against the real edge topology this is the socket peer —
   * behind Caddy that is the proxy's address, which degrades the throttle to per-account rather
   * than disabling it. Never logged (NFR-30) and never persisted beyond the 15-minute window.
   */
  clientIp?: string;
  /** Resolved by AuthGuard from the session record — never read from a JWT claim (AD-12). */
  actorId?: string;
  /**
   * The session this request is acting on — AD-12's access token carries it as `sub`, and
   * `AuthGuard` has already verified and resolved it before writing it here.
   *
   * Added with task 26.2, for one caller: accepting an invitation points the session at the
   * organization just joined (§12.5.6), and the write needs to name the row. Held here rather than
   * threaded through a signature for the reason every other field is — a use case reached from a
   * queued job has no request, and the service layer is what resolves ambient context.
   *
   * **It is the session id, never the account's.** They are different rows with different
   * lifetimes: one account has many sessions, and writing an active organization against the wrong
   * one would move a tenant under a different device.
   */
  sessionId?: string;
  /** Resolved by the server-side membership lookup, which is what AD-2 grounds RLS on. */
  organizationId?: string;
  /**
   * The actor's role **in `organizationId`**, from the same membership lookup — never from a token
   * claim (AD-12 carries identity only). Resolved per request rather than per session, which is
   * exactly what makes FR-58's "next request, not next login" true by construction: a demotion
   * committed at 10:00 binds at 10:00:01 without the member re-authenticating.
   *
   * Read by `RequiresRoleGuard` (task 25.2). Written by `AuthGuard` (task 28); until then only the
   * e2e identity fixture writes it, and the guard refuses when it is absent — so a route carrying
   * `@RequiresRole` is closed rather than open while the resolver does not exist.
   */
  role?: ActingRole;
  /**
   * The reporting entities this request may reach inside `organizationId` — written by `AuthGuard` only where the
   * organization was entered through an advisor relationship, as the union of the grants the person may use (task
   * 117.1; §12.5.6's task-117 row (5)). **Absent for every direct member**, which binds nothing and narrows nothing; an
   * empty list reaches no entity. `TenantTransactionGuard` binds it beside the organization.
   */
  entityScope?: readonly string[];
  /**
   * The reports this request may reach inside `organizationId` — written by `AuthGuard` only where the organization was
   * entered through a monitor, as the reports the client names to it (task 248.1; §12.5.6's task-248 row (1), (b)).
   * **Absent for everyone else.** Present, `TenantTransactionGuard` opens the transaction `READ ONLY` and binds it, and
   * the database derives the entities from it.
   */
  reportScope?: readonly string[];
  /**
   * The advisor firms this request entered `organizationId` through — written by `AuthGuard` only where the organization
   * was entered through a relationship, every firm whose path admits the person (task 271; §12.5.6's task-271 row (1),
   * (a)). **Absent for everyone else.** `TenantTransactionGuard` binds it as `app.acting_through`, which the change
   * trail's capture trigger records beside every change.
   */
  actingThrough?: readonly ActingFirm[];
  /**
   * The operator an admin-realm request acts for — written by `AdminRealmGuard` (task 67.3), and
   * **never** into `actorId`, which is the tenant actor `core.capture_field_change` attributes
   * writes to. The two realms keep separate tables (NFR-65); their actors keep separate fields.
   */
  adminAccountId?: string;
  /**
   * The admin session the request acts on — written by `AdminRealmGuard` beside `adminAccountId` since
   * task 144, for one reader: a password change that ends the operator's other sessions spares this one.
   * `sessionId` is the tenant realm's field, and the realms keep separate fields.
   */
  adminSessionId?: string;
  /** Opened by TenantTransactionGuard. Every tenant query runs on this (AD-14). */
  queryRunner?: QueryRunner;
  /**
   * Reads this request shares between the reads it composes (task 244) — present only inside `withSharedReads`, which
   * a read-only route opens, so no request that writes ever answers from it (`shared-reads.ts`).
   */
  sharedReads?: Map<string, Promise<unknown>>;
  /**
   * Every `allow_with_warning` this request's entitlement checks answered (task 54.2): the decision's reason key and the
   * figures it is worded with. Written by `EntitlementGuard`, read once by `GlobalResponseInterceptor`, which turns each
   * into §6.8's `WARNING` message on the success it accompanies — a guard cannot write the response body, and the
   * interceptor sees no decision. **The figures travel with the key**: a reason worded with `{limit}` and resolved
   * without it would put the placeholder itself in front of the reader.
   */
  entitlementWarnings?: { readonly key: string; readonly params: Readonly<Record<string, number>> }[];
}

const storage = new AsyncLocalStorage<RequestContext>();

export const runInRequestContext = <T>(ctx: RequestContext, fn: () => T): T => storage.run(ctx, fn);

export const requestContext = (): RequestContext | undefined => storage.getStore();

/**
 * The language this request negotiated, or the source locale where none was (OQ-46) — the fallback every reader of
 * `requestContext().locale` had written for itself, nine times, before task 50.1's parent close gave it one home
 * beside the value it reads.
 */
export function requestLocale(): Locale {
  return requestContext()?.locale ?? SOURCE_LOCALE;
}
