import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { AdvisorRelationship } from './advisor-relationship.model';

/**
 * One way a person may reach a client through a firm (task 117.1; FR-199; §12.5.6's task-117 row, *the resolver*): the
 * latest relationship of one firm the person is an active member of with that client, the role they hold in the firm,
 * and whether their staff scope names the client. Read before any organization is bound, by `AuthGuard`'s one read and
 * by the switch; judged by `domain/advisor-entry.ts`. Not a TypeORM entity (AD-14 constraint 1).
 */
export interface AdvisorEntryPath {
  readonly firmOrganizationId: string;
  /** The person's role in the firm — what carries into the client (row (3)). */
  readonly firmRole: MembershipRole;
  /** Whether the person's staff scope names the client. The firm's administrator is bound by none (182/144). */
  readonly inStaffScope: boolean;
  readonly relationship: Pick<AdvisorRelationship, 'state' | 'entityScope' | 'expiresOn' | 'stateChangedAt' | 'clientName'>;
}

/**
 * A path with its firm's name (task 271; §12.5.6's task-271 row (1)) — what the request's own read and the switch read,
 * so the firms a request entered through can be recorded with every change it makes. The name is the firm's own, an
 * organization the person is a member of, so theirs to read while no organization is bound.
 */
export interface NamedEntryPath extends AdvisorEntryPath {
  /** The firm's own name — an organization the person is a member of, so theirs to read. */
  readonly firmName: string;
}

/** A firm a request entered a client through, as the change trail records it (task 271). */
export interface ActingFirm {
  readonly organizationId: string;
  readonly name: string;
}

/**
 * One way a person may reach some client, with what names it (task 118.2; §12.5.6's task-118 row (1)): the path
 * `judgeAdvisorEntry` reads, the client it leads into and the firm it runs through by name, and the relationship's id.
 * Read by `GET /memberships`, which lists every client a person may enter today beside their memberships.
 */
export interface AdvisorClientPath extends NamedEntryPath {
  readonly relationshipId: string;
  readonly clientOrganizationId: string;
  /** The client's name as the relationship copies it (§12.5.6's task-116 row (9)). */
  readonly clientName: string | null;
}

/**
 * Why a person may not enter a client — the `standing` member of a 403 `advisor-access-refused` (182/147; §12.5.6's
 * task-117 row). The relationship's closed states, `pending` too, and `outside_staff_scope` where the relationship would
 * admit the firm and the person's scope does not name the client. `expired` covers an `active` row past its last day that
 * the night's job has not yet recorded.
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

/** The two answers an entry gets. */
export const ADVISOR_ENTRY = {
  ENTERED: 'entered',
  REFUSED: 'refused',
} as const;

export type AdvisorEntry =
  | {
      readonly kind: typeof ADVISOR_ENTRY.ENTERED;
      /** The role held in the client: the higher of the usable paths' carried roles (rows (3), (5)). */
      readonly role: MembershipRole;
      /** The entities the request may reach: the union of the usable paths' grants, sorted, possibly empty. */
      readonly entityScope: readonly string[];
    }
  | {
      readonly kind: typeof ADVISOR_ENTRY.REFUSED;
      readonly standing: AdvisorAccessStanding;
      /**
       * The client's name as the latest of its relationships copies it, or null where none does (task 267; S-37) — for
       * the refusal to name the client the person was taken out of, since nothing of the client's is theirs to read once
       * entry is refused.
       */
      readonly clientName: string | null;
    };
