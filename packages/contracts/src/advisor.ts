import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * An advisor firm's relationship to a client organization, consumer side (task 116; FR-190 … FR-197, FR-203;
 * `architecture.md` §12.5.6's task-116 row) — the mirror of `apps/api`'s `RELATIONSHIP_STATE`, which the api derives its
 * contract enum from and may not import from here. **What it adds over the generated union is the runtime value**: a
 * screen words each state and offers a client's or a firm's action only on the states that admit it. Held to the
 * generated enum at compile time, so a state the api gains and this file lacks fails `typecheck`.
 */
export const RELATIONSHIP_STATE = {
  PENDING: 'pending',
  ACTIVE: 'active',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
  DECLINED: 'declined',
  ENDED: 'ended',
} as const;

export type RelationshipState = (typeof RELATIONSHIP_STATE)[keyof typeof RELATIONSHIP_STATE];

export const RELATIONSHIP_STATE_MIRRORS_WIRE: SameSet<
  RelationshipState,
  components['schemas']['AdvisorRelationshipResponseDto']['state']
> = true;

/**
 * The organization types a screen gives a behaviour of its own (task 116.5) — the api's `ORGANIZATION_TYPE`, which is
 * **not the vocabulary**: which types an organization may be founded with is the registered
 * `organization_relationship_type` artefact (NFR-9), so the wire carries a string. S-04 offers these two and the band
 * reads the active organization's type against `ADVISOR`; a registered type named here nowhere behaves as a direct SME.
 */
export const ORGANIZATION_TYPE = {
  DIRECT_SME: 'direct_sme',
  ADVISOR: 'advisor',
  /** A monitoring organization (task 245; FR-213): S-04 offers it third, and the band gives it its own sections. */
  MONITOR: 'monitor',
} as const;

export type OrganizationType = (typeof ORGANIZATION_TYPE)[keyof typeof ORGANIZATION_TYPE];

const TYPES: readonly string[] = Object.values(ORGANIZATION_TYPE);

/** Whether an unvalidated value — a form's choice, say — is one of them. Beside the vocabulary it narrows to. */
export const isOrganizationType = (value: unknown): value is OrganizationType =>
  typeof value === 'string' && TYPES.includes(value);

/**
 * Why a person may not enter a client (task 267; FR-197, FR-199; 182/147) — the `standing` member of a 403
 * `advisor-access-refused`, the mirror of `apps/api`'s `ADVISOR_ACCESS_STANDING`. **A problem's extension has no
 * schema to generate an enum from**, so it is held as `PROBLEM_TYPE` is: a copy changed with its source by hand, and
 * the browser journey that drives a revocation to S-37 reads the wire value. S-37 says each in its own words.
 */
export const ADVISOR_ACCESS_STANDING = {
  PENDING: 'pending',
  DECLINED: 'declined',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
  ENDED: 'ended',
  OUTSIDE_STAFF_SCOPE: 'outside_staff_scope',
} as const;

export type AdvisorAccessStanding = (typeof ADVISOR_ACCESS_STANDING)[keyof typeof ADVISOR_ACCESS_STANDING];

const STANDINGS: readonly string[] = Object.values(ADVISOR_ACCESS_STANDING);

/** Whether an unvalidated value — a refusal's extension, an address's parameter — is one of the standings. */
export const isAdvisorAccessStanding = (value: unknown): value is AdvisorAccessStanding =>
  typeof value === 'string' && STANDINGS.includes(value);

/**
 * Whether a client's rows were read on S-42 (task 118.3) — the mirror of `apps/api`'s `BOARD_CLIENT_OUTCOME`. A client
 * read as `unavailable` is named with a retry and nothing else (the board's *partial* state). Held to the wire.
 */
export const BOARD_CLIENT_OUTCOME = {
  READ: 'read',
  UNAVAILABLE: 'unavailable',
} as const;

export type BoardClientOutcome = (typeof BOARD_CLIENT_OUTCOME)[keyof typeof BOARD_CLIENT_OUTCOME];

export const BOARD_CLIENT_OUTCOME_MIRRORS_WIRE: SameSet<
  BoardClientOutcome,
  components['schemas']['BoardClientDto']['outcome']
> = true;
