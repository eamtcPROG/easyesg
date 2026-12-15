import {
  ACTING_ROLE,
  MEMBERSHIP_ROLE,
  ORGANIZATION_TYPE,
  administersOrganization,
  isOrganizationType,
  type AccountMembership,
  type OrganizationType,
} from '@easyesg/contracts';

/*
 * What the membership a request acts through allows this app to draw — the predicates over `GET /memberships`' entry, as
 * `server/data/memberships.ts` reads it.
 *
 * **In `lib/` because both tiers ask** (task 269): a section reads the membership on the server and hands it whole to its
 * parts, some of them Client Components, and each asks here what it needs of it (`section-pass-what-was-read`). Beside the
 * read, under its `server-only`, they could be asked on the server alone, so a section had to hand a client part a boolean
 * instead.
 *
 * **Every one is presentation only** — the api refuses what it must whatever these answer — and every one reads no
 * membership, `null`, as *not*: the affordance disappears and the screen still renders.
 */

/**
 * Whether this membership may write in the organization it names — FR-25's *"a view-only member
 * sees the same entries and no edit affordances"*, as one predicate (extracted 7 Sep 2026, task
 * 32.4's review).
 *
 * **One predicate rather than an expression at each screen**, which is the root file's rule that an operation
 * over a vocabulary belongs with the vocabulary: `MEMBERSHIP_ROLE` is `@easyesg/contracts`' and the
 * narrowing *is this membership one of the writing roles* is derived from it. It had been written
 * twice in two different orders — `membership?.role !== VIEWER && membership !== null` on S-06 and
 * `membership !== null && membership.role !== VIEWER` on S-05 — which are equivalent only because
 * of the null conjunct, so a reader cannot see that they are one rule and nothing fails if one
 * drifts.
 *
 * **`null` reads as view-only, and that is the safe direction**: the affordance disappears and the
 * screen still renders, where guessing *editor* would offer a write the API refuses. A caller
 * holding several memberships with no active one resolves nothing, which is task 83's to end.
 *
 * It takes the membership rather than the role so a caller cannot reach for `.role` on a `null`
 * and get the answer by accident.
 */
export const mayWrite = (membership: AccountMembership | null): boolean =>
  membership?.role === MEMBERSHIP_ROLE.EDITOR || membership?.role === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR;

/**
 * Whether the session reads this organization through a monitoring organization (task 248.2; FR-225; `architecture.md`
 * §12.5.6's task-248 row (f)) — the role `GET /memberships` answers `monitor` for, which no membership stores. Such a
 * session reads the reports the client names and their exports and trail, and writes nothing: the tier offers
 * *Reports* alone, and S-07, S-09 and S-11 draw read-only. Presentation only, as the predicates beside it are — the api
 * refuses every write and every other read. **`mayWrite` answers `false` for it by naming the writing roles**, so a role
 * added later reads as view-only rather than as an editor.
 */
export const readsThroughMonitor = (membership: AccountMembership | null): boolean =>
  membership?.role === ACTING_ROLE.MONITOR;

/**
 * Whether this membership reads the change trail and downloads a report's exports — an editor's and the
 * administrator's (182/22), and since task 248.2 a monitor's officer's too (the owner's decision on OQ-10, 8 Dec 2026:
 * everything the named report holds, the trail included). A viewer reads neither, as before.
 */
export const mayReadReportRecord = (membership: AccountMembership | null): boolean =>
  mayWrite(membership) || readsThroughMonitor(membership);

/**
 * Whether this membership is an Organization Administrator's — the one role that answers a support-access request
 * or ends running access (task 67.9; FR-78 as amended 14 Sep 2026). Beside `mayWrite` for its reason, and like it
 * **presentation only**: it decides whether the banner offers *End access*, and the route refuses anyone else.
 * `null` reads as not, the safe direction.
 */
export const mayAdminister = (membership: AccountMembership | null): boolean =>
  administersOrganization(membership?.role);

/**
 * Whether this membership's organization is an advisory firm (task 116.5) — which holds no reports, lands on its
 * *Clients* entry rather than S-05's overview, and draws `FIRM_SECTIONS` as its tier. Beside `mayAdminister` for its
 * reason, and like it presentation only: the api refuses a firm a reporting entity or a period whatever this answers.
 * `null` reads as not.
 */
export const isFirm = (membership: AccountMembership | null): boolean =>
  membership?.organizationType === ORGANIZATION_TYPE.ADVISOR;

/**
 * Whether this membership's organization is a monitoring organization (task 245.3; `architecture.md` §12.5.6's task-245
 * row (6), (9)) — which holds no reports either, lands on S-44 and draws `MONITOR_SECTIONS`. `isFirm`'s twin, and
 * presentation only as it is. `null` reads as not.
 */
export const isMonitor = (membership: AccountMembership | null): boolean =>
  membership?.organizationType === ORGANIZATION_TYPE.MONITOR;

/**
 * Whether this membership is the Administrator's of a monitoring organization — who adds a client and ends a
 * relationship (`architecture.md` §12.5.6's task-245 row (7)), an officer doing neither. Both halves, since a company's
 * administrator who types S-44's address administers an organization that monitors nobody.
 */
export const administersMonitor = (membership: AccountMembership | null): boolean =>
  isMonitor(membership) && mayAdminister(membership);

/**
 * The membership's organization type as the vocabulary names it, or null — none resolved, or a value this bundle does not
 * know (task 245.3). What the tier's sections are chosen by (`workspaceSectionsFor`); presentation only, as `isFirm` is.
 */
export const organizationTypeOf = (membership: AccountMembership | null): OrganizationType | null =>
  isOrganizationType(membership?.organizationType) ? membership.organizationType : null;
