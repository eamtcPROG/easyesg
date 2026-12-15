import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { MonitorRelationship } from './monitor-relationship.model';

/**
 * One way a person may reach a client through a monitoring organization (task 248.1; FR-225; `architecture.md` §12.5.6's
 * task-248 row (b)): the latest relationship of one monitor the person is an active member of with that client, the role
 * they hold in the monitor, their officer limit, and the reports the client names to the monitor on that relationship's
 * open requests. Read before any organization is bound, by `AuthGuard`'s one read and by the switch; judged by
 * `domain/monitor-entry.ts`. Not a TypeORM entity (AD-14 constraint 1).
 */
export interface MonitorEntryPath {
  readonly monitorOrganizationId: string;
  /** The monitor's name, read as its member reads it — what the opening records (row (2)). */
  readonly monitorName: string;
  /** The person's role in the monitor: its Administrator is bound by no limit (the task-245 row (d)). */
  readonly monitorRole: MembershipRole;
  /** Whether the person's officer limit admits the client — no limit, or one naming it (FR-214 behaviour 5). */
  readonly inAssignment: boolean;
  readonly relationship: Pick<MonitorRelationship, 'state' | 'expiresOn' | 'stateChangedAt' | 'clientName'>;
  /** The reports the client names to the monitor on this relationship's requests that are not withdrawn. */
  readonly namedReportIds: readonly string[];
}

/**
 * One way a person may reach some client through a monitor, with what names it — the path `judgeMonitorEntry` reads, the
 * client it leads into. Read by `GET /memberships`, which lists every client a person may enter today (row (a)).
 */
export interface MonitorClientPath extends MonitorEntryPath {
  readonly clientOrganizationId: string;
  /** The relationship's id — what the list names the entry by, as an advisor's client is named by its relationship. */
  readonly relationshipId: string;
}

/**
 * Why a person may not enter a client through a monitor — the `standing` member of a 403 `monitoring-access-refused`
 * (row (c)): the relationship's closed states and `pending`, `outside_assignment` where the relationship admits the
 * monitor and the officer's limit does not name the client, and `no_report_named` where everything admits the person and
 * the client names no report to read. `expired` covers an `active` row past its last day the night has not recorded.
 */
export const MONITOR_ACCESS_STANDING = {
  PENDING: 'pending',
  DECLINED: 'declined',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
  ENDED: 'ended',
  OUTSIDE_ASSIGNMENT: 'outside_assignment',
  NO_REPORT_NAMED: 'no_report_named',
} as const;

export type MonitorAccessStanding = (typeof MONITOR_ACCESS_STANDING)[keyof typeof MONITOR_ACCESS_STANDING];

/** The two answers an entry gets. */
export const MONITOR_ENTRY = {
  ENTERED: 'entered',
  REFUSED: 'refused',
} as const;

export type MonitorEntry =
  | {
      readonly kind: typeof MONITOR_ENTRY.ENTERED;
      /** The reports the request may read: the union of the usable paths' named reports, sorted, never empty. */
      readonly reportScope: readonly string[];
      /** The monitors the entry runs through, each with the reports it reads — one opening row per pair (row (2)). */
      readonly openings: readonly { readonly monitorOrganizationId: string; readonly monitorName: string; readonly reportId: string }[];
    }
  | {
      readonly kind: typeof MONITOR_ENTRY.REFUSED;
      readonly standing: MonitorAccessStanding;
      /** The client's name as the latest relationship copies it, or null where none does — what S-37 names (row (c)). */
      readonly clientName: string | null;
    };
