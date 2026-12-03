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
  readonly relationship: Pick<AdvisorRelationship, 'state' | 'entityScope' | 'expiresOn' | 'stateChangedAt'>;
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
  | { readonly kind: typeof ADVISOR_ENTRY.REFUSED; readonly standing: AdvisorAccessStanding };
