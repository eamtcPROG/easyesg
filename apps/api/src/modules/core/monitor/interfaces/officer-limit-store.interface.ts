import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { OfficerLimit } from '../models/monitor-relationship.model';

/**
 * The monitor's officers' limits, `core.monitor_officer_limit`, on the request's transaction (task 245.2; FR-214
 * behaviour 5; §12.5.6's task-245 row (8)). No row is every client; a row is exactly its clients.
 */
export interface OfficerLimitStore {
  /** The member's role in the monitor; null where the account is no active member of it. */
  memberRole(input: { readonly accountId: string }): Promise<MembershipRole | null>;

  /** The member's limit; null for none, which is every client. */
  limitOf(input: { readonly accountId: string }): Promise<readonly string[] | null>;

  /** Every limit the monitor holds. */
  all(): Promise<readonly OfficerLimit[]>;

  /** Sets the member's limit to exactly these clients, or lifts it with null. */
  replace(input: { readonly accountId: string; readonly clientOrganizationIds: readonly string[] | null }): Promise<void>;
}

export const OFFICER_LIMIT_STORE = Symbol('OFFICER_LIMIT_STORE');
