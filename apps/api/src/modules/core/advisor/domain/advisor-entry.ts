import { MEMBERSHIP_ROLE, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import {
  ADVISOR_ACCESS_STANDING,
  ADVISOR_ENTRY,
  type ActingFirm,
  type AdvisorAccessStanding,
  type AdvisorEntry,
  type AdvisorEntryPath,
  type NamedEntryPath,
} from '../models/advisor-entry.model';
import { RELATIONSHIP_STATE, type RelationshipState } from '../models/advisor-relationship.model';
import { isEnterable } from './relationship-expiry';

/**
 * Whether a person may enter a client, and as what (task 117.1; FR-199, FR-191; §12.5.6's task-117 row). `AuthGuard`
 * judges every request into a client by this, and the switch judges the choice by it, so the two cannot disagree.
 *
 * **A path is usable** where its relationship is enterable today — 116's one definition — and the person is the firm's
 * administrator, bound by no scope (182/144), or their staff scope names the client (FR-191). **Entered**, the role is
 * the higher carried role (row (3): the administrator and an editor hold `editor`, a viewer `viewer`) and the entities
 * are the union of the usable grants (row (5)) — empty where every grant is, which reaches no entity. **Refused**, the
 * standing is the one nearest to entry, so the person reads the reason that is theirs to act on.
 *
 * The caller passes every path it found; with none it has no business asking, and the answer is a refusal by the
 * latest state there is not — so a call with no paths is a programming error and throws.
 */
export function judgeAdvisorEntry(input: { readonly paths: readonly AdvisorEntryPath[]; readonly now: Date }): AdvisorEntry {
  if (input.paths.length === 0) throw new Error('judgeAdvisorEntry needs at least one path');

  const enterable = input.paths.filter((path) => isEnterable({ relationship: path.relationship, now: input.now }));
  const usable = enterable.filter(reachesClient);

  if (usable.length > 0) {
    const roles = usable.map((path) => CLIENT_ROLE_OF[path.firmRole]);
    return {
      kind: ADVISOR_ENTRY.ENTERED,
      role: roles.includes(MEMBERSHIP_ROLE.EDITOR) ? MEMBERSHIP_ROLE.EDITOR : MEMBERSHIP_ROLE.VIEWER,
      entityScope: [...new Set(usable.flatMap((path) => path.relationship.entityScope))].sort(),
    };
  }

  return {
    kind: ADVISOR_ENTRY.REFUSED,
    standing: standingOf({ paths: input.paths, enterable }),
    clientName: clientNameOf(input.paths),
  };
}

/** The paths, the latest relationship first — the one a refusal's standing and name are read from. */
const latestFirst = (paths: readonly AdvisorEntryPath[]): readonly AdvisorEntryPath[] =>
  [...paths].sort((a, b) => b.relationship.stateChangedAt.getTime() - a.relationship.stateChangedAt.getTime());

/** The client's name as the latest relationship that copies one has it (task 267). */
const clientNameOf = (paths: readonly AdvisorEntryPath[]): string | null =>
  latestFirst(paths).find((path) => path.relationship.clientName !== null)?.relationship.clientName ?? null;

/** Whether the person may use a path the relationship admits: the firm's administrator, or a scope naming the client. */
const reachesClient = (path: AdvisorEntryPath): boolean =>
  path.firmRole === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR || path.inStaffScope;

/**
 * Whether one path admits the person today — enterable, and theirs to use (task 118.2 reads it to name the firms a
 * client is reached through; the judge above reads the same two tests).
 */
export const isUsablePath = (input: { readonly path: AdvisorEntryPath; readonly now: Date }): boolean =>
  isEnterable({ relationship: input.path.relationship, now: input.now }) && reachesClient(input.path);

/**
 * The firms a request into the client runs through (task 271; §12.5.6's task-271 row (a)): every firm whose path admits
 * the person today, by the judge's own test, once each and sorted by name — what the change trail records beside each
 * change the request makes. Empty where no path admits the person, an entry through a monitor's included.
 */
export function actingFirms(input: { readonly paths: readonly NamedEntryPath[]; readonly now: Date }): readonly ActingFirm[] {
  const firms = new Map<string, string>();
  for (const path of input.paths) {
    if (isUsablePath({ path, now: input.now })) firms.set(path.firmOrganizationId, path.firmName);
  }
  return [...firms]
    .map(([organizationId, name]) => ({ organizationId, name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.organizationId.localeCompare(b.organizationId));
}

/**
 * A firm role as held in a client (row (3)). Never the administrator's: a firm administers its own organization, not
 * its client's, and the client's Organization Administrator rights are the client's alone (`actors.md` §5).
 */
const CLIENT_ROLE_OF: Readonly<Record<MembershipRole, MembershipRole>> = {
  [MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR]: MEMBERSHIP_ROLE.EDITOR,
  [MEMBERSHIP_ROLE.EDITOR]: MEMBERSHIP_ROLE.EDITOR,
  [MEMBERSHIP_ROLE.VIEWER]: MEMBERSHIP_ROLE.VIEWER,
};

/** A relationship's state read as a standing — every state but `active`, which a refusal never names as such. */
const STANDING_OF_STATE: Readonly<Record<Exclude<RelationshipState, typeof RELATIONSHIP_STATE.ACTIVE>, AdvisorAccessStanding>> = {
  [RELATIONSHIP_STATE.PENDING]: ADVISOR_ACCESS_STANDING.PENDING,
  [RELATIONSHIP_STATE.DECLINED]: ADVISOR_ACCESS_STANDING.DECLINED,
  [RELATIONSHIP_STATE.REVOKED]: ADVISOR_ACCESS_STANDING.REVOKED,
  [RELATIONSHIP_STATE.EXPIRED]: ADVISOR_ACCESS_STANDING.EXPIRED,
  [RELATIONSHIP_STATE.ENDED]: ADVISOR_ACCESS_STANDING.ENDED,
};

/**
 * The standing nearest to entry: an enterable relationship the person's scope does not reach, then an `active` one past
 * its last day, then the latest relationship's own state.
 */
function standingOf(input: {
  readonly paths: readonly AdvisorEntryPath[];
  readonly enterable: readonly AdvisorEntryPath[];
}): AdvisorAccessStanding {
  if (input.enterable.length > 0) return ADVISOR_ACCESS_STANDING.OUTSIDE_STAFF_SCOPE;
  if (input.paths.some((path) => path.relationship.state === RELATIONSHIP_STATE.ACTIVE)) {
    return ADVISOR_ACCESS_STANDING.EXPIRED;
  }
  const latest = latestFirst(input.paths)[0];
  const state = latest.relationship.state;
  // Unreachable: an `active` relationship either is enterable or is past its last day, both answered above.
  return state === RELATIONSHIP_STATE.ACTIVE ? ADVISOR_ACCESS_STANDING.EXPIRED : STANDING_OF_STATE[state];
}
