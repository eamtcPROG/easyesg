import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AppModule } from '@api/app.module';
import { ACTING_ROLE, MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  REQUIRED_ROLES,
  REQUIRES_ACCOUNT,
} from '@api/modules/identity/membership/constants/membership.constants';
import { IS_PUBLIC } from '@api/app/decorators/public.decorator';
import { REQUIRED_ENTITLEMENT, type RequiredEntitlement } from '@api/app/constants/entitlement.constants';
import { ADMITS_ACCOUNT_IN_SETUP } from '@api/modules/identity/session/constants/account-setup-gate.constants';
import { ADMITS_PENDING_LEGAL_ACCEPTANCE } from '@api/modules/identity/session/constants/legal-acceptance-gate.constants';
import { ADMITS_VISITOR } from '@api/modules/identity/session/constants/visitor-gate.constants';
import {
  AUDIT_ACTION_METADATA,
  type AuditDeclaration,
} from '@api/app/decorators/audit-action.decorator';
import {
  REQUIRED_ADMIN_PERMISSION,
  REQUIRED_ADMIN_ROLES,
} from '@api/modules/platform/admin/constants/admin-realm.constants';
import { ADMIN_PERMISSION, type AdminPermission } from '@api/modules/platform/admin/models/console-role.model';
import { ADMIN_ROLE } from '@api/modules/platform/admin/models/admin-session.model';

/**
 * **Every route on the surface states its permission, and the statement is committed** (task 28.2).
 *
 * The task row asks for permissions "applied to every route rather than to the ones someone
 * remembered", and that is a claim about a *surface*, not about the routes a reviewer happened to
 * open. So this file does not check that each route has *something* — it pins **what** each route
 * has, as one table compared with `toEqual` against the whole surface derived from the source.
 *
 * That shape catches three different mistakes with one assertion, and the second two are the ones a
 * presence check would wave through:
 *
 *  - a **new route with no declaration** — it appears in the computed surface, is absent from the
 *    table, and the diff names it;
 *  - a route whose permission **changed** — `GET /members` quietly moving from
 *    `organization_administrator` to any authenticated account is a privilege escalation that
 *    compiles, passes every other test, and shows up here as one changed line;
 *  - a route that was **deleted** while its entry stayed, which is how a table like this normally
 *    rots into fiction.
 *
 * **It is hermetic, and deliberately so.** The surface is read from `@Module` and `@Controller`
 * metadata by walking the import graph from `AppModule` — no container, no provider instantiated,
 * no database. `emit-openapi.ts` established that decorator metadata is readable without a live
 * application; this needs even less, since it never builds the graph at all. Eight of the ten gates
 * run with no Docker and this one keeps that true.
 *
 * **What it deliberately does not check** is the *entitlement* axis — a second question with its own
 * guard and its own table: `testing/entitlement-seams.ts` enumerates the routes that consume an
 * entitlement (task 54.2), and `computeEntitlements` below is the walk its spec reads. Decided 27 Aug
 * 2026 with the project owner, and still the shape: a key, or an exemption, on every row here would put
 * assertions on the surface that say nothing, most of them exemptions.
 *
 * **This module is the table and the walk; the two gates over it live elsewhere.**
 * `route-permissions.spec.ts` is the hermetic one — it asserts that the surface *declares* what this
 * table says. `test/route-matrix.e2e-spec.ts` is the other half: it asserts the declarations are
 * *enforced*, by deriving each actor's expected outcome from this same table and driving real HTTP.
 * One table, two claims — a second copy of it would let "declared" and "enforced" drift apart, which
 * is precisely the pair that must not.
 *
 * **Two things about where it lives, and the second is the boundary rules teaching a lesson.** It
 * sits under `testing/` because `tsconfig.build.json` excludes that directory: the table describes
 * the surface for the gates and has no runtime caller, so it must not reach `dist` — while staying
 * inside `tsconfig.json`'s program, so a route renamed in a controller breaks `pnpm typecheck` here
 * rather than at a gate. And it sits at **`src/testing/` rather than `src/app/testing/`**, for
 * exactly the reason `app.module.ts` sits at `src/`: `cross-cutting-not-to-modules` forbids `app/`
 * from importing `modules/**`, and a table describing every module's routes names every module by
 * definition. Written under `app/` first; the rule rejected it, which is the rule working.
 */

/**
 * Every role, as `computeSurface` renders a multi-role declaration: sorted and joined, so the
 * table's spelling cannot depend on the order the decorator happened to list them in.
 */
/**
 * The ways a route may state who reaches it, and no default. There were three until task 67.3 gave the
 * admin realm a route beyond its handshake; the fourth is that realm's, and it is not a variant of
 * `role` — a different credential, a different guard and a different vocabulary of roles.
 */
export const PERMISSION = {
  /**
   * No session. Every use carries its own reason at the call site — see `public.decorator.ts`,
   * which enumerates the four legitimate classes and warns that the admin realm's `@Public()`
   * means public to the *tenant* guard and nothing more.
   */
  PUBLIC: 'public',
  /** An authenticated account, with no membership required (FR-12, UC-16). */
  ACCOUNT: 'account',
  /** An authenticated account holding one of these roles in the bound organization (FR-158). */
  ROLE: 'role',
  /**
   * A live admin-realm session holding one of these operator roles (task 67.3) — `@RequiresAdminRole`,
   * judged by `AdminRealmGuard` from the realm's sealed cookie, never by the tenant guard.
   */
  ADMIN: 'admin',
  /**
   * An authenticated account, **including one still completing its setup** (task 155) —
   * `@AdmitsAccountInSetup`, which composes `@RequiresAccount`. Its own kind rather than `account`,
   * because `AuthGuard` refuses an account in setup every `account` and `role` route: the two kinds
   * admit different people, so a table that spelled them alike would say something false.
   */
  SETUP: 'setup',
  /**
   * An authenticated account, **including one owing an acceptance of the terms or the privacy notice in force** (task
   * 195) — `@AdmitsPendingLegalAcceptance`, which composes `@RequiresAccount`. Its own kind for `setup`'s reason:
   * `AuthGuard` refuses such an account every `account` and `role` route, so the two admit different people.
   */
  LEGAL_ACCEPTANCE: 'legal-acceptance',
  /**
   * No session, **or any session** (task 223) — `@AdmitsVisitor`. Not `public`, which never reads a bearer: this one
   * admits a request with none and resolves one that comes, admitting an account in setup or owing an acceptance — so
   * it admits everyone, and says whose answer it was when it can.
   */
  VISITOR: 'visitor',
} as const;

type PermissionKind = (typeof PERMISSION)[keyof typeof PERMISSION];

/** `role` carries its roles; the other two are complete on their own. */
type Permission =
  | typeof PERMISSION.PUBLIC
  | typeof PERMISSION.ACCOUNT
  | typeof PERMISSION.SETUP
  | typeof PERMISSION.LEGAL_ACCEPTANCE
  | typeof PERMISSION.VISITOR
  | `${typeof PERMISSION.ROLE}:${string}`
  | `${typeof PERMISSION.ADMIN}:${string}`;

/**
 * Every role, as `computeSurface` renders a multi-role declaration: sorted and joined, so the
 * table's spelling cannot depend on the order the decorator happened to list them in.
 */
/**
 * Between an admin row's realms and the console permission its route declares (task 67.13) — `admin:<realms>#<permission>`.
 * A row with none after it admits every operator of its realms; `route-permissions.spec.ts` allows that only where the
 * realms are every realm, which is an operator's own credentials.
 */
export const ADMIN_PERMISSION_SEPARATOR = '#';

/** The admin realm's Platform Administrators — A-02 and A-08 (tasks 67.3, 67.4). */
const PLATFORM_ADMINISTRATORS = `${PERMISSION.ADMIN}:${ADMIN_ROLE.PLATFORM_ADMINISTRATOR}` as const;

/** A Platform Administrator holding a role that grants `permission` (task 67.13; FR-80 behaviour 10). */
const platformAdministratorsWith = (permission: AdminPermission): Permission =>
  `${PLATFORM_ADMINISTRATORS}${ADMIN_PERMISSION_SEPARATOR}${permission}`;

/** Every operator, of either role — A-19's own credentials, which every operator holds (task 144). */
const OPERATORS: Permission = `${PERMISSION.ADMIN}:${[
  ADMIN_ROLE.BILLING_OPERATOR,
  ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
]
  .sort()
  .join('+')}`;

export const ALL_MEMBERS: Permission = `${PERMISSION.ROLE}:${[
  MEMBERSHIP_ROLE.EDITOR,
  MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
  MEMBERSHIP_ROLE.VIEWER,
]
  .sort()
  .join('+')}`;

/**
 * Every member who can write — the Organization Administrator and the Editor, which is
 * `actors.md`'s Reporting Contributor. Introduced by task 31.3's report routes, and it is a
 * **third** shape rather than a variant of the two above: master data is administrator-only
 * (D-2), a read is everyone's, and a *report* write follows edit rights (FR-26).
 */
const WRITING_MEMBERS: Permission = `${PERMISSION.ROLE}:${[
  MEMBERSHIP_ROLE.EDITOR,
  MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
]
  .sort()
  .join('+')}`;

/**
 * Every member, and an officer of a monitoring organization inside the client (task 248.1; §12.5.6's task-248 row (a)):
 * every route that serves a viewer a read of the report. The request's report set bounds what the officer reaches.
 */
const READERS_AND_MONITORS: Permission = `${PERMISSION.ROLE}:${[
  MEMBERSHIP_ROLE.EDITOR,
  MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
  MEMBERSHIP_ROLE.VIEWER,
  ACTING_ROLE.MONITOR,
]
  .sort()
  .join('+')}`;

/** The writing members' reads an officer has too: the export history, its file and the two trail reads (row (a)). */
const WRITERS_AND_MONITORS: Permission = `${PERMISSION.ROLE}:${[
  MEMBERSHIP_ROLE.EDITOR,
  MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
  ACTING_ROLE.MONITOR,
]
  .sort()
  .join('+')}`;

/**
 * **The committed surface.** Sorted by route, so a diff reads as a diff.
 *
 * Adding a route means adding a line here, which is the point: the decision about who reaches it is
 * taken once, in a file a reviewer of the permission model reads, rather than inferred from a
 * decorator three directories away.
 */
export const SURFACE: Readonly<Record<string, Permission>> = {
  // Liveness. NFR-50's probe must not depend on a session or on the database being reachable.
  'GET /health': PERMISSION.PUBLIC,

  // ── The credential funnel. Public because these routes are how a session comes to exist;
  // requiring a token to obtain one is the circularity `public.decorator.ts` names.
  'POST /auth/register': PERMISSION.PUBLIC,
  'POST /auth/verify-email': PERMISSION.PUBLIC,
  'POST /auth/verification-email': PERMISSION.PUBLIC,
  'POST /auth/password-reset-email': PERMISSION.PUBLIC,
  'POST /auth/password-reset': PERMISSION.PUBLIC,
  'POST /auth/session': PERMISSION.PUBLIC,
  'POST /auth/session/factor': PERMISSION.PUBLIC,
  'POST /auth/session/refresh': PERMISSION.PUBLIC,
  // Task 308: how the browser a person registered from gets its first session — the single-use grant the registration
  // answered stands in for one, and only once the address is confirmed.
  'POST /auth/session/registration': PERMISSION.PUBLIC,
  // Authenticates by the refresh token itself, so it still works once the access token has expired
  // (AD-12) — which is exactly when someone wants it.
  'DELETE /auth/session': PERMISSION.PUBLIC,

  // ── Social sign-in, the other way a session comes to exist (UC-02, UC-05).
  'GET /auth/social/providers': PERMISSION.PUBLIC,
  // The operator the legal documents name (task 75; FR-205): read before anyone has an account, because the documents
  // are a precondition of registering — `public.decorator.ts`'s fourth kind.
  'GET /legal/controller': PERMISSION.PUBLIC,
  // FR-61's published content (task 76): the help centre is open to everyone and the home's pricing section is read
  // before an account exists — the same fourth kind. Each serves only what the store holds in force.
  'GET /content/help/topics': PERMISSION.PUBLIC,
  'GET /content/help/articles': PERMISSION.PUBLIC,
  'GET /content/help/articles/:key': PERMISSION.PUBLIC,
  'GET /content/plans': PERMISSION.PUBLIC,
  // Task 230: a reading names no reader, so its post reads no session either; the most-read set is the library's.
  'POST /content/help/articles/:key/readings': PERMISSION.PUBLIC,
  'GET /content/help/most-read': PERMISSION.PUBLIC,
  // Task 231: a vote names no reader either, and its counts are the article's.
  'POST /content/help/articles/:key/votes': PERMISSION.PUBLIC,
  'GET /content/help/articles/:key/votes': PERMISSION.PUBLIC,
  // Task 232: a search and *Nothing here answered it?* name no reader either; the chosen searches are the operators'.
  'POST /content/help/searches': PERMISSION.PUBLIC,
  'POST /content/help/unanswered': PERMISSION.PUBLIC,
  'GET /content/help/searches/chosen': PERMISSION.PUBLIC,
  // Task 234: the downloads and their files, the library's — the same fourth kind.
  'GET /content/help/downloads': PERMISSION.PUBLIC,
  'GET /content/help/downloads/:key/file': PERMISSION.PUBLIC,
  // Task 252: the locales offered — a visitor chooses a language too, so the same fourth kind.
  'GET /locales': PERMISSION.PUBLIC,
  // Task 223: the cookie banner's answer — a visitor's with no session, a member's with theirs.
  'POST /legal/cookie-choices': PERMISSION.VISITOR,
  // Task 77: a request to support — a visitor's with no session, a member's naming their account and organization.
  'GET /support/channel': PERMISSION.PUBLIC,
  'POST /support/requests': PERMISSION.VISITOR,
  // Task 239: a member's earlier requests, the account's whatever organization each was sent for.
  'GET /account/support-requests': PERMISSION.ACCOUNT,
  // Task 237: support opens a request's file from its mail — public, because the signed token in the path names the
  // one file and seven days, and nothing else is reachable from it.
  'GET /support/attachments/:token': PERMISSION.PUBLIC,
  // Task 233: the platform's status S-32 reports — the help centre reads no session.
  'GET /platform-status': PERMISSION.PUBLIC,
  'POST /auth/social/:provider/challenge': PERMISSION.PUBLIC,
  'POST /auth/social/:provider/session': PERMISSION.PUBLIC,
  // The confirmation link's first password (task 155). Public for the funnel's reason: the account
  // holds no session until this succeeds, and the single-use grant the link minted stands in for one.
  'POST /auth/account-setup/password': PERMISSION.PUBLIC,

  // ── The admin realm. **`public` here means public to the TENANT guard and nothing more**: this
  // surface carries no bearer, and NFR-65 gives it a separate credential store, a sealed
  // `SameSite=Strict` cookie its own handler verifies, an Origin proof and mandatory TOTP.
  // `AdminRealmGuard` — task 67.3, which is the first task that gives it a route to protect — is
  // what will make that a chain rather than a controller checking for itself — and since task 67.3
  // does, for every admin-realm route below; these four stay public because they are how a realm
  // session comes to exist.
  'POST /auth/admin/session/challenge': PERMISSION.PUBLIC,
  'POST /auth/admin/session': PERMISSION.PUBLIC,
  'GET /auth/admin/session': PERMISSION.PUBLIC,
  'DELETE /auth/admin/session': PERMISSION.PUBLIC,
  // Task 144: the recovery sign-in — a way a realm session comes to exist without an authenticator, so
  // public for the handshake's reason.
  'POST /auth/admin/session/recovery': PERMISSION.PUBLIC,
  // A-20 (task 67.4): the bearer of an administrator invitation's link holds no session of any kind —
  // the token is the capability, the tenant invitation preview's class.
  'POST /auth/admin/invitation/preview': PERMISSION.PUBLIC,
  'POST /auth/admin/invitation/enrolment': PERMISSION.PUBLIC,
  'POST /auth/admin/invitation/acceptance': PERMISSION.PUBLIC,

  // ── The admin realm's own surface (task 67.3) — reached with the realm's sealed cookie through
  // `AdminRealmGuard`, never through the tenant guard. The register is a Platform Administrator's:
  // actors.md §5 gives *Organization register* PA `Y` and BO `—`.
  'GET /admin/organizations': platformAdministratorsWith(ADMIN_PERMISSION.ORGANIZATIONS_READ),
  // One organization's register row — what A-07's request form names the organization with (task 67.9).
  'GET /admin/organizations/:organizationId': platformAdministratorsWith(ADMIN_PERMISSION.ORGANIZATIONS_READ),
  // Task 167 — A-02's record's people, and one member's phone at a time, logged.
  'GET /admin/organizations/:organizationId/members': platformAdministratorsWith(ADMIN_PERMISSION.ORGANIZATIONS_READ),
  'POST /admin/organizations/:organizationId/members/:accountId/phone-disclosure': platformAdministratorsWith(ADMIN_PERMISSION.MEMBER_PHONE_DISCLOSE),
  'POST /admin/organizations/:organizationId/members/:accountId/lockout-release': platformAdministratorsWith(ADMIN_PERMISSION.MEMBER_LOCKOUT_RELEASE),
  // Task 175 — A-02's record's entities, each with its IDNO.
  'GET /admin/organizations/:organizationId/entities': platformAdministratorsWith(ADMIN_PERMISSION.ORGANIZATIONS_READ),
  // ── A-07 (task 67.9): support access — the log, a request, ending a grant, and the reads a live grant
  // opens. The request and the end declare audit actions; the grant itself is the organization's, on the
  // tenant surface below, and a grant-scoped read admits only the operator the grant was given to.
  'GET /admin/support-access': platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_ACCESS_READ),
  'POST /admin/support-access': platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_ACCESS_REQUEST),
  'GET /admin/support-access/with-requests': platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_ACCESS_REQUEST),
  'POST /admin/organizations/:organizationId/support-access/:requestId/end': platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_ACCESS_REQUEST),
  'GET /admin/organizations/:organizationId/support-access/:requestId/reports': platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_ACCESS_REQUEST),
  'GET /admin/organizations/:organizationId/support-access/:requestId/reports/:reportId/modules':
    platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_ACCESS_REQUEST),
  'GET /admin/organizations/:organizationId/support-access/:requestId/reports/:reportId/modules/:module':
    platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_ACCESS_REQUEST),
  // ── A-08 (task 67.4): accounts, their lifecycle, invitations and the log. Every write here also
  // declares an audit action, which `route-permissions.spec.ts` holds to the permission table.
  'GET /admin/accounts': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_READ),
  'POST /admin/accounts/:accountId/suspension': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_MANAGE),
  'POST /admin/accounts/:accountId/reactivation': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_MANAGE),
  'POST /admin/accounts/:accountId/removal': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_MANAGE),
  'POST /admin/accounts/:accountId/lockout-release': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_MANAGE),
  'PUT /admin/accounts/:accountId/console-roles': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNT_ROLES_ASSIGN),
  'POST /admin/invitations': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_MANAGE),
  'POST /admin/invitations/:invitationId/email': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_MANAGE),
  'DELETE /admin/invitations/:invitationId': platformAdministratorsWith(ADMIN_PERMISSION.ACCOUNTS_MANAGE),
  'GET /admin/audit-log': platformAdministratorsWith(ADMIN_PERMISSION.AUDIT_LOG_READ),
  // A-06 (task 69): the read and its CSV, under the Operations role's permission.
  'GET /admin/metrics': platformAdministratorsWith(ADMIN_PERMISSION.METRICS_READ),
  'GET /admin/metrics/export': platformAdministratorsWith(ADMIN_PERMISSION.METRICS_READ),
  // ── A-18 (task 67.11): the social providers — their reading, and three writes that each publish a
  // configuration revision and declare an audit action naming it. actors.md §5 gives the row PA `Y`, BO `—`.
  'GET /admin/identity-providers': platformAdministratorsWith(ADMIN_PERMISSION.IDENTITY_PROVIDERS_MANAGE),
  'POST /admin/identity-providers/:provider/configuration': platformAdministratorsWith(ADMIN_PERMISSION.IDENTITY_PROVIDERS_MANAGE),
  'POST /admin/identity-providers/:provider/enablement': platformAdministratorsWith(ADMIN_PERMISSION.IDENTITY_PROVIDERS_MANAGE),
  'POST /admin/identity-providers/:provider/disablement': platformAdministratorsWith(ADMIN_PERMISSION.IDENTITY_PROVIDERS_MANAGE),
  // ── A-17 (task 67.10): the notification categories — their reading, a preview that writes nothing, and two writes
  // that each publish a configuration revision and declare an audit action naming it. actors.md §5: PA `Y`, BO `—`.
  'GET /admin/notification-categories': platformAdministratorsWith(ADMIN_PERMISSION.NOTIFICATION_CATEGORIES_MANAGE),
  'POST /admin/notification-categories/:category/preview': platformAdministratorsWith(ADMIN_PERMISSION.NOTIFICATION_CATEGORIES_MANAGE),
  'POST /admin/notification-categories/:category/publication': platformAdministratorsWith(ADMIN_PERMISSION.NOTIFICATION_CATEGORIES_MANAGE),
  'POST /admin/notification-categories/:category/reversion': platformAdministratorsWith(ADMIN_PERMISSION.NOTIFICATION_CATEGORIES_MANAGE),
  // ── A-21 (task 75): the platform operator the legal documents name — its reading, and one write that publishes a
  // configuration revision and declares an audit action naming it. A Platform Administrator's, as A-18's are.
  'GET /admin/legal-controller': platformAdministratorsWith(ADMIN_PERMISSION.LEGAL_CONTROLLER_MANAGE),
  'POST /admin/legal-controller/publication': platformAdministratorsWith(ADMIN_PERMISSION.LEGAL_CONTROLLER_MANAGE),
  // ── A-24 (task 233): the platform's status, Operations' to publish.
  'GET /admin/platform-status': platformAdministratorsWith(ADMIN_PERMISSION.PLATFORM_STATUS_PUBLISH),
  'POST /admin/platform-status/publication': platformAdministratorsWith(ADMIN_PERMISSION.PLATFORM_STATUS_PUBLISH),
  // ── A-19 (task 144): the operator's own credentials — both roles, because every operator holds a
  // password and a second factor, and each write declares an action naming the operator's own account.
  // ── A-03 (task 67.5): FR-61's content — drafts, review, publication with sign-off, revert — and the registration.
  'GET /admin/content': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_EDIT),
  'PUT /admin/content/:kind/:key/draft': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_EDIT),
  'POST /admin/content/:kind/:key/draft/submission': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_EDIT),
  'DELETE /admin/content/:kind/:key/draft': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_EDIT),
  'POST /admin/content/publication/preview': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_PUBLISH),
  'POST /admin/content/publication': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_PUBLISH),
  'POST /admin/content/:kind/:key/reversion': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_PUBLISH),
  'PUT /admin/content/locale-registration': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_PUBLISH),
  // Task 232: A-23 — read by the content roles, its chips chosen and removed by a publisher.
  'GET /admin/help-searches': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_EDIT),
  // Task 239: A-22, support's.
  'GET /admin/support-requests': platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_REQUESTS_MANAGE),
  'POST /admin/support-requests/:requestId/status': platformAdministratorsWith(ADMIN_PERMISSION.SUPPORT_REQUESTS_MANAGE),
  // Task 196 — A-22's record of data-subject requests, support's as the channel they arrive by is.
  'GET /admin/data-subject-requests': platformAdministratorsWith(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE),
  'POST /admin/data-subject-requests': platformAdministratorsWith(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE),
  // Task 197 — the erasure such a request asks for, and what it would do.
  'GET /admin/data-subject-requests/erasures/:reference': platformAdministratorsWith(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE),
  'POST /admin/data-subject-requests/erasures': platformAdministratorsWith(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE),
  // Task 198 — the copy of their data one asks for.
  'POST /admin/data-subject-requests/exports': platformAdministratorsWith(ADMIN_PERMISSION.DATA_SUBJECT_REQUESTS_MANAGE),
  'POST /admin/help-searches/chips': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_PUBLISH),
  'DELETE /admin/help-searches/chips/:chipId': platformAdministratorsWith(ADMIN_PERMISSION.CONTENT_PUBLISH),
  // ── A-04 (tasks 67.21, 67.22, 67.6): versions, mappings, adoption, exposure and EFRAG's label diff.
  'GET /admin/taxonomy': platformAdministratorsWith(ADMIN_PERMISSION.TAXONOMY_MANAGE),
  'POST /admin/taxonomy/versions': platformAdministratorsWith(ADMIN_PERMISSION.TAXONOMY_MANAGE),
  'GET /admin/taxonomy/mappings/:from/:to/proposal': platformAdministratorsWith(ADMIN_PERMISSION.TAXONOMY_MANAGE),
  'PUT /admin/taxonomy/mappings/:from/:to': platformAdministratorsWith(ADMIN_PERMISSION.TAXONOMY_MANAGE),
  'POST /admin/taxonomy/adoption': platformAdministratorsWith(ADMIN_PERMISSION.TAXONOMY_MANAGE),
  'GET /admin/taxonomy/exposure': platformAdministratorsWith(ADMIN_PERMISSION.TAXONOMY_MANAGE),
  'GET /admin/taxonomy/label-diff/:from/:to': platformAdministratorsWith(ADMIN_PERMISSION.TAXONOMY_MANAGE),
  // Task 67.23 — A-04's migration runs: the blast radius, the start, the reads, the retry and the revert.
  'POST /admin/taxonomy/migration-runs/preview': platformAdministratorsWith(ADMIN_PERMISSION.MIGRATION_RUNS_MANAGE),
  'POST /admin/taxonomy/migration-runs': platformAdministratorsWith(ADMIN_PERMISSION.MIGRATION_RUNS_MANAGE),
  'GET /admin/taxonomy/migration-runs': platformAdministratorsWith(ADMIN_PERMISSION.MIGRATION_RUNS_MANAGE),
  'GET /admin/taxonomy/migration-runs/:runId': platformAdministratorsWith(ADMIN_PERMISSION.MIGRATION_RUNS_MANAGE),
  'POST /admin/taxonomy/migration-runs/:runId/retry': platformAdministratorsWith(ADMIN_PERMISSION.MIGRATION_RUNS_MANAGE),
  'POST /admin/taxonomy/migration-runs/:runId/reversion': platformAdministratorsWith(ADMIN_PERMISSION.MIGRATION_RUNS_MANAGE),
  // Tasks 67.8 and 295 — A-05: the three rule families read and published, each set's draft, and the way back.
  'GET /admin/rules': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'GET /admin/rules/vocabulary': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'PUT /admin/rules/:family/:scope/draft': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'DELETE /admin/rules/:family/:scope/draft': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'PUT /admin/rules/:family/:scope': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'POST /admin/rules/:family/:scope/reversion': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  // Task 296 — how many a publication or a way back reaches, asked before either is confirmed.
  'POST /admin/rules/:family/:scope/preview': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'POST /admin/rules/:family/:scope/reversion/preview': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'GET /admin/rules/reach/:id': platformAdministratorsWith(ADMIN_PERMISSION.RULES_MANAGE),
  'GET /admin/credentials': OPERATORS,
  'POST /admin/credentials/password': OPERATORS,
  'POST /admin/credentials/totp/enrolment': OPERATORS,
  'POST /admin/credentials/totp/confirmation': OPERATORS,
  'POST /admin/credentials/recovery-codes': OPERATORS,

  // ── A person's own account: credentials, second factor, linked identities, and since task 52.1 notification
  // preferences, which follow the person across organizations (FR-163), and since task 52.3 the profile (FR-9) (actors.md §5's first
  // row — CA, held by every other human actor "via CA"). `account` and not `role`, because these
  // belong to a person rather than to an organization and are reachable before one is bound.
  'GET /account/notification-preferences': PERMISSION.ACCOUNT,
  'PUT /account/notification-preferences': PERMISSION.ACCOUNT,
  // Task 235: the help articles a person saved — the account's, whichever organization it acts for, or none.
  'GET /account/saved-articles': PERMISSION.ACCOUNT,
  'PUT /account/saved-articles/:key': PERMISSION.ACCOUNT,
  'DELETE /account/saved-articles/:key': PERMISSION.ACCOUNT,
  // FR-169's one-click unsubscribe (task 52.2.2): public, because the signed token in the body is the whole of who
  // and what — an optional email's reader is usually signed out, and one click is the requirement's word.
  'POST /account/notification-preferences/unsubscribe': PERMISSION.PUBLIC,
  'POST /account/notification-preferences/unsubscribe/preview': PERMISSION.PUBLIC,
  // Task 169: S-28's password row reads whether a password is held and when it changed — the account's own.
  'GET /account/password': PERMISSION.ACCOUNT,
  'POST /account/password': PERMISSION.ACCOUNT,
  'GET /account/profile': PERMISSION.ACCOUNT,
  'PUT /account/profile': PERMISSION.ACCOUNT,
  'PUT /account/appearance': PERMISSION.ACCOUNT,
  'GET /account/totp': PERMISSION.ACCOUNT,
  'POST /account/totp/enrolment': PERMISSION.ACCOUNT,
  'POST /account/totp/confirmation': PERMISSION.ACCOUNT,
  'POST /account/totp/removal': PERMISSION.ACCOUNT,
  'POST /account/totp/recovery-codes': PERMISSION.ACCOUNT,
  'POST /account/totp/prompt-dismissal': PERMISSION.ACCOUNT,
  'GET /account/providers': PERMISSION.ACCOUNT,
  'POST /account/providers/:provider': PERMISSION.ACCOUNT,
  'POST /account/providers/:provider/removal': PERMISSION.ACCOUNT,

  // ── An account's setup (task 155; S-36). The only session-bearing routes an account in setup
  // reaches, and open to every other signed-in account besides — an active account reading its own
  // setup is told it is complete, and its writes are refused as such.
  'GET /account/setup': PERMISSION.SETUP,
  'POST /account/setup/password': PERMISSION.SETUP,
  'POST /account/setup/profile': PERMISSION.SETUP,

  // ── An account's acceptance of the terms and the privacy notice (task 195; S-43). The only session-bearing routes an
  // account owing one reaches, and open to every other signed-in account besides — one owing nothing reads an empty
  // list, and its acceptance records nothing.
  'GET /account/legal-acceptance': PERMISSION.LEGAL_ACCEPTANCE,
  'POST /account/legal-acceptance': PERMISSION.LEGAL_ACCEPTANCE,

  // ── Memberships: which organizations this account belongs to (UC-16). `account`, not `role` —
  // its caller is by definition someone who may belong to nothing, and `@RequiresRole` would
  // refuse exactly the person the route exists for.
  'GET /memberships': PERMISSION.ACCOUNT,
  // Choosing among them (task 83.1), `account` for the same reason and more sharply: the caller it
  // exists for holds several memberships and has chosen none, so no role resolves until it is called.
  'PUT /session/organization': PERMISSION.ACCOUNT,
  // AD-15's handshake (task 147): the account's, in `platform/push`, reached through the web tier's pass-through.
  'POST /session/socket-ticket': PERMISSION.ACCOUNT,

  // ── The invitation a person was sent. `preview` is public because the invitee may have no
  // account at all; `acceptance` needs one, and the organization comes from the token rather than
  // from a membership the caller does not yet hold (UC-15).
  'POST /invitations/preview': PERMISSION.PUBLIC,
  'POST /invitations/acceptance': PERMISSION.ACCOUNT,

  // ── Organization users and access — actors.md §5: "Organization users: invite, re-role, remove,
  // promote to OA" is OA alone. RC and viewer are refused, which is what the matrix e2e proves.
  // The union of the two collections below, read-only (task 131). Same permission as its halves and
  // necessarily so: it publishes exactly the rows `GET /members` and `GET /invitations` publish, so
  // a weaker gate here would be a way around both.
  'GET /access': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // The seats that union holds, against the ceiling (task 142). Its halves' permission for its
  // halves' reason: the count is of exactly the rows the list above publishes.
  'GET /access/seats': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /members': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'PATCH /members/:membershipId': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'DELETE /members/:membershipId': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /invitations': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /invitations': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /invitations/:invitationId/email': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'DELETE /invitations/:invitationId': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,

  // ── The notification centre (task 50.1.2; UC-165 … UC-167). Every member has one — a notice reaches a person
  // whatever their role — and each sees and marks only their own, which the schema's policies hold (UC-165; BR-NOT-5 for the marks).
  'GET /notifications': ALL_MEMBERS,
  'GET /notifications/unread-count': ALL_MEMBERS,
  'POST /notifications/read': ALL_MEMBERS,
  'POST /notifications/:notificationId/read': ALL_MEMBERS,
  'POST /notifications/:notificationId/dismiss': ALL_MEMBERS,

  // ── Support access, the organization's side (task 67.9; UC-85, UX-124). Every member reads whether
  // EasyESG holds access right now — the banner is everyone's — and only an Organization Administrator
  // answers a request or ends running access, because consent is the organization's to give.
  'GET /support-access': ALL_MEMBERS,
  'GET /support-access/history': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /support-access/:requestId/grant': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /support-access/:requestId/decline': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /support-access/:requestId/end': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,

  // ── The advisor relationship (task 116; FR-191 … FR-197). The Organization Administrator's on both sides: the
  // Advisor Administrator is an advisor organization's (D-1, 182/2), and a client's grant, decline and revocation are its
  // administrator's (UC-201 … UC-203). Which side may act is the use case's — a client acting for the firm, or a firm
  // that is not an advisor, is refused `insufficient-role` inside the route, past this gate.
  'GET /advisor/clients': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /advisor/clients': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /advisor/clients/:relationshipId/end': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // The firm's workspace (task 118; FR-193, FR-200, FR-201): the Advisor Administrator's alone (182/144).
  'GET /advisor/roster': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /advisor/board': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /advisor/board/export': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /advisor/staff': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /advisor/staff/:accountId/clients': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'PUT /advisor/staff/:accountId/clients': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /advisor-access/:relationshipId/grant': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /advisor-access/:relationshipId/decline': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /advisor-access/:relationshipId/revoke': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // S-16's region, the change and the code (task 119): the same administrator's.
  'GET /advisor-access': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /advisor-access/codes': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /advisor-access/:relationshipId/change': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,

  // ── The monitoring organization (task 245; FR-213 … FR-217). Adding and ending a client and limiting an officer are
  // its administrator's; every member reads the roster, an officer as their limit has it (§12.5.6's task-245 row (7),
  // (12)). An organization that is not a monitor is refused `insufficient-role` inside the route, past this gate.
  'GET /monitor/clients': ALL_MEMBERS,
  'POST /monitor/clients': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /monitor/clients/:relationshipId/end': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /monitor/officers': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'PUT /monitor/officers/:accountId/clients': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // Report requests (task 247.1; FR-221): every member of the monitor's — an officer within their assigned clients, which
  // the use case judges past this gate (§12.5.6's task-247 row (d)).
  'GET /monitor/requests': ALL_MEMBERS,
  'POST /monitor/requests': ALL_MEMBERS,
  'POST /monitor/requests/:requestId/change': ALL_MEMBERS,
  'POST /monitor/requests/:requestId/withdraw': ALL_MEMBERS,
  // FR-228's reminder to late companies (task 251.2): every member's, an officer within their assigned clients (OQ-17).
  'POST /monitor/requests/reminders': ALL_MEMBERS,
  // The workspace (task 250; FR-223, FR-224, FR-227): every member's, an officer's cut to their clients by the requests'
  // own read past this gate (§12.5.6's task-250 row (2), (3)), and each read's workbook beside it.
  'GET /monitor/progress': ALL_MEMBERS,
  'GET /monitor/progress/export': ALL_MEMBERS,
  'GET /monitor/figures': ALL_MEMBERS,
  'GET /monitor/figures/export': ALL_MEMBERS,
  // ── The client's half (task 246.1; FR-218 … FR-220): its Organization Administrator reads, grants, declines and
  // revokes, and reads who opened its report (§12.5.6's task-246 row (3)).
  'GET /monitoring-access': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /monitoring-access/openings': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /monitoring-access/:relationshipId/grant': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /monitoring-access/:relationshipId/decline': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /monitoring-access/:relationshipId/revoke': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // The client's answer to a report request, and who can see a report as it is filled in (task 247.1; FR-222).
  'PUT /monitoring-access/requests/:requestId/named-report': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'DELETE /monitoring-access/requests/:requestId/named-report': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'GET /reports/:id/monitoring': ALL_MEMBERS,

  // ── Founding an organization, and the vocabulary the founding form is built from (UC-49).
  // `account`, not `role`, for `GET /memberships`' reason exactly: S-04's caller is a verified
  // account with **no** memberships, and `@RequiresRole` refuses the member-of-nothing this route
  // exists for. The legal-form list is behind the same gate rather than public — nothing here is
  // secret, but closed-by-default costs nothing on a route whose only readers are signed in.
  'POST /organizations': PERMISSION.ACCOUNT,
  'GET /organizations/legal-forms': PERMISSION.ACCOUNT,

  // ── The organization profile (UC-50). OA for the **read** as well as the write: actors.md gives
  // RC "explicitly no access to organization settings", and D-2 makes master data OA-owned while
  // the disclosure content is the Contributor's. Seeing the registered address is not a lesser
  // privilege than editing it.
  'GET /organization': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'PATCH /organization': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // Its change history (task 84; UC-47): the same settings, so the same reader — the OA alone.
  'GET /organization/history': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,

  // ── Reporting entities (UC-52, UC-53, UC-55). **The reads are the interesting rows**: D-2 makes
  // master data OA-*owned*, which is about who maintains it, and UC-19 has the Contributor
  // completing B1 from values that pre-populate from this record. Refusing an RC the read would put
  // the wizard's own source out of reach of the person filling it in. Writes stay OA.
  'GET /entities': READERS_AND_MONITORS,
  // The activity picker (task 30.4.1). Every member, like the entity reads beside it and for the
  // controller's stated reason: an RC completing B1 sees the entity, so refusing them the
  // vocabulary it is classified by would make the wizard's own source unreadable to its author.
  'GET /entities/nace-codes': READERS_AND_MONITORS,
  'GET /entities/:entityId': READERS_AND_MONITORS,
  // An entity's change history (task 84; UC-47) — an editor's or the OA's, refused to a view-only member (182/22), and
  // since task 248.1 a monitoring officer's, whose report set bounds the entity.
  'GET /entities/:id/history': WRITERS_AND_MONITORS,
  'POST /entities': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'PATCH /entities/:entityId': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /entities/:entityId/archive': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,

  // ── Reporting periods (UC-56). The same split as the entity rows above and for the same reason:
  // UC-56 names the OA as the actor who *opens* a period, and a Contributor works inside one — the
  // wizard has to name which period it is filling in, so refusing them the read would put their own
  // workspace out of reach.
  'GET /periods': READERS_AND_MONITORS,
  // The versions a start date would pin (task 312.1), read before a year is opened — a member's question, and no part of
  // a report a client named, so a monitoring officer is not admitted.
  'GET /periods/versions': ALL_MEMBERS,
  'GET /periods/:id': READERS_AND_MONITORS,
  'POST /periods': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'PATCH /periods/:id': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // UX-72: an amendment must look like an amendment, and to the person working inside the period as
  // much as to the administrator who made it — so the reopening history is a read every member has,
  // while the two actions that write it stay OA.
  'GET /periods/:id/reopenings': READERS_AND_MONITORS,
  'POST /periods/:id/lock': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /periods/:id/reopening': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,

  // ── Reports (UC-17, UC-18). **The writes break the pattern of the three blocks above, and that
  // is the decision rather than an oversight** (§12.5.6's task-31.3 row): an organization, an
  // entity and a period are master data, which D-2 makes Organization Administrator-owned, while
  // the report is the Contributor's own workspace — UC-18's actor is the RC and FR-26 grants the
  // editable session on *edit rights*, not on a role. A create route the Contributor could not
  // reach would mean the person who authors the report cannot start it. The reads stay open to
  // every member because FR-25 requires a view-only member to see the same entries.
  'GET /reports': READERS_AND_MONITORS,
  'GET /reports/:id': READERS_AND_MONITORS,
  'POST /reports': WRITING_MEMBERS,
  'PATCH /reports/:id': WRITING_MEMBERS,
  // UC-213's deletion (task 192; FR-210; 182/23): the administrator's alone — an editor and an advisor acting as one are
  // refused, since a report that disappears from every list is not an authoring act.
  'DELETE /reports/:id': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // UC-175's reminder about a report (task 50.3). The administrator's alone: UC-175's actor is the OA, and S-16,
  // where it is sent from, is the administrator's screen.
  'POST /reports/:id/reminders': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  // The prior period's answers for this report (task 34.3; UC-45, FR-45, FR-46). A read, so
  // every member, on FR-25's argument: a view-only member sees the same entries, and what last
  // year said is one of them.
  'GET /reports/:id/prior-period': READERS_AND_MONITORS,
  // The wizard's own surface (task 89; S-07, FR-24 … FR-32). Reads are every member's on FR-25's
  // argument; the write follows edit rights rather than a role, exactly as `PATCH /reports/:id` does.
  'GET /reports/:id/modules': READERS_AND_MONITORS,
  'GET /reports/:id/modules/:module': READERS_AND_MONITORS,
  // Task 235: where S-33's *Apply this to your report* leads — a read, so every member's, as the step's is.
  'GET /reports/:id/field-standings': READERS_AND_MONITORS,
  'PUT /reports/:id/derivation-inputs': WRITING_MEMBERS,
  'PUT /reports/:id/values': WRITING_MEMBERS,
  // A row taken out of a list (task 313) — an edit of the report's answers, so the write's own split.
  'POST /reports/:id/rows/removal': WRITING_MEMBERS,
  // S-09's invoice lines and the runs that retain them (task 38.1; UC-32, UC-33). The wizard's split, for its reason:
  // the lines are read by every member (FR-25) and written on edit rights (FR-26), and recording a run is the same
  // authoring act as entering the figure it computes.
  // S-09 as it opens (task 39.1): what a line may say, beside the lines — a read like the lines', so every member's.
  'GET /reports/:id/calculator': READERS_AND_MONITORS,
  'GET /reports/:id/calculator/sources': READERS_AND_MONITORS,
  'PUT /reports/:id/calculator/sources/:sourceId': WRITING_MEMBERS,
  'DELETE /reports/:id/calculator/sources/:sourceId': WRITING_MEMBERS,
  'POST /reports/:id/calculator/runs': WRITING_MEMBERS,
  // Task 292: a site found by its address and placed on a map. Both exist to fill an answer, so they are a writer's, and
  // the search is a POST so that no address is in a URL (§12.5.6's task-292 row (7)).
  'POST /addresses/search': WRITING_MEMBERS,
  'GET /map': WRITING_MEMBERS,
  'GET /map/tiles/:z/:x/:y': WRITING_MEMBERS,
  // Task 41.2: every member reads what the last run found, and an editor or the OA runs one (182/22) — and since task
  // 42.1 every member reads the rules a run would read, which is how the browser evaluates inline.
  'GET /reports/:id/validation': READERS_AND_MONITORS,
  'GET /reports/:id/validation/rules': READERS_AND_MONITORS,
  'POST /reports/:id/validation/runs': WRITING_MEMBERS,
  // S-07's step in one read (task 244): the reads above it composes, each every member's, so it is too.
  'GET /reports/:id/steps/:module': READERS_AND_MONITORS,
  // A recorded run computed again against its own factor set (task 38.4; UX-42, NFR-19) — a read, so every member's.
  'GET /reports/:id/calculator/runs/:runId': READERS_AND_MONITORS,
  // The figures B3 took from the calculator (task 39.3; UX-43): the latest run, read — every member's.
  'GET /reports/:id/calculator/figures': READERS_AND_MONITORS,
  'GET /reports/:id/factor-set': READERS_AND_MONITORS,
  // UC-34 over a computed B3 figure (task 38.4; FR-36): replacing, restoring or explaining it is authoring the figure.
  'PUT /reports/:id/calculator/figures/:elementKey/override': WRITING_MEMBERS,
  'DELETE /reports/:id/calculator/figures/:elementKey/override': WRITING_MEMBERS,
  'PUT /reports/:id/calculator/figures/:elementKey/explanation': WRITING_MEMBERS,
  // UC-41's preview (task 43.1; FR-48): the report as its document — an editor's or the OA's, and refused to a
  // view-only member, who reads findings and the roll-up only (182/22).
  'GET /reports/:id/preview': WRITING_MEMBERS,
  // One disclosure field's change history (task 84; UC-47), reached from S-07's field — an editor's or the OA's (182/22).
  'GET /reports/:id/values/:elementKey/history': WRITERS_AND_MONITORS,
  // S-11's api (tasks 47.1, 47.4; FR-44, FR-49 … FR-53): asking for an export, the history, watching one and its file —
  // an editor's or the OA's, and refused to a view-only member, for the history and the re-download too (182/22); the
  // reads a monitoring officer's too since task 248.1, who asks for none.
  'POST /reports/:id/exports': WRITING_MEMBERS,
  'GET /reports/:id/exports': WRITERS_AND_MONITORS,
  'GET /reports/:id/exports/languages': WRITERS_AND_MONITORS,
  'GET /exports/:id': WRITERS_AND_MONITORS,
  'GET /exports/:id/file': WRITERS_AND_MONITORS,
  // FR-41's filed mark on S-11 (task 47.5; 182/19): made and withdrawn by whoever may export.
  'PUT /reports/:id/filing': WRITING_MEMBERS,
  'DELETE /reports/:id/filing': WRITING_MEMBERS,
  // S-49 (task 67.20; 182/43): a migrated report's acceptance or decline is the Organization Administrator's alone.
  'GET /reports/:id/migration': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /reports/:id/migration/acceptance': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
  'POST /reports/:id/migration/decline': `${PERMISSION.ROLE}:${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}`,
};

type Constructor = new (...args: never[]) => object;

/** `@Module({ imports })` holds classes and `DynamicModule`s alike; only the latter wrap a class. */
const moduleClassOf = (entry: unknown): unknown =>
  typeof entry === 'object' && entry !== null && 'module' in entry
    ? entry.module
    : entry;

/** Every controller reachable from `AppModule`, found by walking rather than by a maintained list —
 *  the same discipline `message-keys.spec.ts` applies to error files. */
function controllersOf(root: unknown): Constructor[] {
  const seen = new Set<unknown>();
  const found: Constructor[] = [];

  const walk = (entry: unknown): void => {
    const module = moduleClassOf(entry);
    if (module === undefined || module === null || seen.has(module)) return;
    seen.add(module);

    found.push(...((Reflect.getMetadata('controllers', module) ?? []) as Constructor[]));
    for (const imported of (Reflect.getMetadata('imports', module) ?? []) as unknown[]) {
      walk(imported);
    }
  };

  walk(root);
  return found;
}

const METHOD_NAMES: Readonly<Record<number, string>> = {
  [RequestMethod.GET]: 'GET',
  [RequestMethod.POST]: 'POST',
  [RequestMethod.PUT]: 'PUT',
  [RequestMethod.DELETE]: 'DELETE',
  [RequestMethod.PATCH]: 'PATCH',
};

/** `''`, `'/'` and `'session/factor'` all reach here; the surface spells one of them. */
const joinPath = (base: string, own: string): string =>
  `/${[base, own].map((part) => part.replace(/^\/+|\/+$/gu, '')).filter(Boolean).join('/')}`;

/**
 * The permission a route actually resolves to — **method metadata over class metadata**, which is
 * `Reflector.getAllAndOverride`'s rule and therefore the guards' own.
 *
 * Answers `null` where a route declares none. That is not an error here: it is a row that will be
 * absent from the computed surface and therefore a difference the assertion reports, with the route
 * named — which is more useful than a throw from inside a helper.
 */
function permissionOf(controller: Constructor, handler: object): Permission | null {
  const read = <T>(key: string): T | undefined =>
    (Reflect.getMetadata(key, handler) as T | undefined) ??
    (Reflect.getMetadata(key, controller) as T | undefined);

  if (read<boolean>(IS_PUBLIC) === true) return PERMISSION.PUBLIC;
  if (read<boolean>(ADMITS_VISITOR) === true) return PERMISSION.VISITOR;

  const adminRoles = read<string[]>(REQUIRED_ADMIN_ROLES);
  if (adminRoles !== undefined) {
    const realms = `${PERMISSION.ADMIN}:${[...adminRoles].sort().join('+')}` as const;
    // Task 67.13: the permission the route needs within the realm, after `#`.
    const consolePermission = read<string>(REQUIRED_ADMIN_PERMISSION);
    return consolePermission === undefined ? realms : `${realms}${ADMIN_PERMISSION_SEPARATOR}${consolePermission}`;
  }

  const roles = read<string[]>(REQUIRED_ROLES);
  if (roles !== undefined && roles.length > 0) return `${PERMISSION.ROLE}:${[...roles].sort().join('+')}`;

  // Before `REQUIRES_ACCOUNT`, which the setup and acceptance markers compose and therefore always carry.
  if (read<boolean>(ADMITS_ACCOUNT_IN_SETUP) === true) return PERMISSION.SETUP;
  if (read<boolean>(ADMITS_PENDING_LEGAL_ACCEPTANCE) === true) return PERMISSION.LEGAL_ACCEPTANCE;
  if (read<boolean>(REQUIRES_ACCOUNT) === true) return PERMISSION.ACCOUNT;
  return null;
}

/**
 * Every handler on the surface, as `method path` mapped to what `read` answers for it — the walk both
 * tables below are computed by, so the permission table and the audit-action table cannot disagree
 * about which routes exist.
 */
function mapSurface<V>(read: (route: { controller: Constructor; handler: object }) => V): Record<string, V> {
  const surface: Record<string, V> = {};

  for (const controller of controllersOf(AppModule)) {
    const base = (Reflect.getMetadata(PATH_METADATA, controller) ?? '') as string;
    const prototype = controller.prototype as Record<string, unknown>;

    for (const name of Object.getOwnPropertyNames(prototype)) {
      const handler = prototype[name];
      if (typeof handler !== 'function') continue;

      // No `name === 'constructor'` guard: the constructor is a function and would survive the line
      // above, but it carries no `METHOD_METADATA` — that is set by `@Get`/`@Post` on methods — so
      // the check below already excludes it. One condition rather than two, and no bare literal.

      const verb = Reflect.getMetadata(METHOD_METADATA, handler) as number | undefined;
      if (verb === undefined) continue;

      const own = (Reflect.getMetadata(PATH_METADATA, handler) ?? '') as string;
      surface[`${METHOD_NAMES[verb] ?? String(verb)} ${joinPath(base, own)}`] = read({ controller, handler });
    }
  }

  return surface;
}

/** `method path` for every handler on the surface, mapped to what it declares. */
/**
 * **Admin-realm routes that are POSTs and change nothing** (task 67.10), which the audit gate reads as reads: a preview
 * takes a proposed behaviour in its body — a GET cannot carry one — and answers what it would do, writing no row and
 * publishing nothing, so an action for it would record in A-08 a change that never happened. Named here rather than
 * inferred from a path, so each is a decision; `route-permissions.spec.ts` fails one that names no route, and one that
 * declares an action.
 */
export const ADMIN_REALM_POST_READS: ReadonlySet<string> = new Set([
  'POST /admin/notification-categories/:category/preview',
  // Task 67.5 — A-03's preview of a set, UX-123's scope disclosure; it publishes nothing.
  'POST /admin/content/publication/preview',
  // Task 67.23 — A-04's blast radius before a run starts (UX-123); it starts nothing.
  'POST /admin/taxonomy/migration-runs/preview',
  // Task 296 — how many a change on A-05 reaches (UX-123); a threshold's leaves the worker a question, and no change.
  'POST /admin/rules/:family/:scope/preview',
  'POST /admin/rules/:family/:scope/reversion/preview',
]);

export function computeSurface(): Record<string, Permission | null> {
  return mapSurface(({ controller, handler }) => permissionOf(controller, handler));
}

/**
 * `method path` for every handler, mapped to the audit action it declares with `@AuditAction`, or null
 * (task 67.4; FR-159). Method-level only: an action names one change, and a class-level declaration
 * would put the same action on a controller's reads and writes alike.
 */
export function computeAuditActions(): Record<string, string | null> {
  return mapSurface(({ handler }) => {
    const declaration = Reflect.getMetadata(AUDIT_ACTION_METADATA, handler) as
      | AuditDeclaration
      | undefined;
    return declaration?.action ?? null;
  });
}

/**
 * `method path` for every handler, mapped to the entitlement it declares with `@RequiresEntitlement`, or null (task
 * 54.2; FR-100). Method-level only, as the guard reads it: a key names one action's consumption, and a class-level key
 * would put it on a controller's reads too. `entitlement-seams.spec.ts` holds this equal to `ENTITLEMENT_SEAMS`.
 */
export function computeEntitlements(): Record<string, RequiredEntitlement | null> {
  return mapSurface(({ handler }) => {
    const required = Reflect.getMetadata(REQUIRED_ENTITLEMENT, handler) as RequiredEntitlement | undefined;
    return required ?? null;
  });
}

export type { Permission, PermissionKind };
