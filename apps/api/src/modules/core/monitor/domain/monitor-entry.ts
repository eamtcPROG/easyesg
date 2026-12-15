import { isEnterable } from '@api/modules/core/advisor/domain/relationship-expiry';
import { RELATIONSHIP_STATE, type RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { MEMBERSHIP_ROLE } from '@api/modules/identity/membership/models/membership.model';
import {
  MONITOR_ACCESS_STANDING,
  MONITOR_ENTRY,
  type MonitorAccessStanding,
  type MonitorEntry,
  type MonitorEntryPath,
} from '../models/monitor-entry.model';

/**
 * Whether a person may enter a client through a monitoring organization, and over which reports (task 248.1; FR-225;
 * `architecture.md` §12.5.6's task-248 row (b)). `AuthGuard` judges every request into a client by this and the switch
 * judges the choice by it, so the two cannot disagree — the advisor's `judgeAdvisorEntry`, in a read-only role.
 *
 * **A path is usable** where its relationship is enterable today (116's one definition) and the person may use it: the
 * monitor's Administrator, bound by no limit, or an officer no limit excludes the client from (FR-214 behaviour 5).
 * **Entered**, the reports are the union of the usable paths' named reports — and a usable path naming none enters
 * nothing, so with no report named anywhere the answer is a refusal (FR-225 AC-3). **Refused**, the standing is the one
 * nearest to entry: no report named, then outside the assignment, then an `active` row past its last day, then the
 * latest relationship's own state.
 *
 * The caller passes every path it found; with none it has no business asking, so a call with no paths throws.
 */
export function judgeMonitorEntry(input: { readonly paths: readonly MonitorEntryPath[]; readonly now: Date }): MonitorEntry {
  if (input.paths.length === 0) throw new Error('judgeMonitorEntry needs at least one path');

  const enterable = input.paths.filter((path) => isEnterable({ relationship: path.relationship, now: input.now }));
  const usable = enterable.filter(reachesClient);
  const reading = usable.filter((path) => path.namedReportIds.length > 0);

  if (reading.length > 0) {
    return {
      kind: MONITOR_ENTRY.ENTERED,
      reportScope: [...new Set(reading.flatMap((path) => path.namedReportIds))].sort(),
      openings: reading.flatMap((path) =>
        [...new Set(path.namedReportIds)].sort().map((reportId) => ({
          monitorOrganizationId: path.monitorOrganizationId,
          monitorName: path.monitorName,
          reportId,
        })),
      ),
    };
  }

  return {
    kind: MONITOR_ENTRY.REFUSED,
    standing: standingOf({ paths: input.paths, enterable, usable }),
    clientName: latestFirst(input.paths)[0].relationship.clientName,
  };
}

/**
 * Whether one path admits the person today with something to read — enterable, theirs to use, and naming a report.
 * `GET /memberships` lists a client by it, so the list offers no client the switch would refuse.
 */
export const isReadablePath = (input: { readonly path: MonitorEntryPath; readonly now: Date }): boolean =>
  isEnterable({ relationship: input.path.relationship, now: input.now }) &&
  reachesClient(input.path) &&
  input.path.namedReportIds.length > 0;

/** The monitor's Administrator, or an officer whose limit admits the client. */
const reachesClient = (path: MonitorEntryPath): boolean =>
  path.monitorRole === MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR || path.inAssignment;

const latestFirst = (paths: readonly MonitorEntryPath[]): readonly MonitorEntryPath[] =>
  [...paths].sort((a, b) => b.relationship.stateChangedAt.getTime() - a.relationship.stateChangedAt.getTime());

/** A relationship's state read as a standing — every state but `active`, which a refusal never names as such. */
const STANDING_OF_STATE: Readonly<Record<Exclude<RelationshipState, typeof RELATIONSHIP_STATE.ACTIVE>, MonitorAccessStanding>> = {
  [RELATIONSHIP_STATE.PENDING]: MONITOR_ACCESS_STANDING.PENDING,
  [RELATIONSHIP_STATE.DECLINED]: MONITOR_ACCESS_STANDING.DECLINED,
  [RELATIONSHIP_STATE.REVOKED]: MONITOR_ACCESS_STANDING.REVOKED,
  [RELATIONSHIP_STATE.EXPIRED]: MONITOR_ACCESS_STANDING.EXPIRED,
  [RELATIONSHIP_STATE.ENDED]: MONITOR_ACCESS_STANDING.ENDED,
};

function standingOf(input: {
  readonly paths: readonly MonitorEntryPath[];
  readonly enterable: readonly MonitorEntryPath[];
  readonly usable: readonly MonitorEntryPath[];
}): MonitorAccessStanding {
  if (input.usable.length > 0) return MONITOR_ACCESS_STANDING.NO_REPORT_NAMED;
  if (input.enterable.length > 0) return MONITOR_ACCESS_STANDING.OUTSIDE_ASSIGNMENT;
  if (input.paths.some((path) => path.relationship.state === RELATIONSHIP_STATE.ACTIVE)) {
    return MONITOR_ACCESS_STANDING.EXPIRED;
  }
  const state = latestFirst(input.paths)[0].relationship.state;
  // Unreachable: an `active` relationship either is enterable or is past its last day, both answered above.
  return state === RELATIONSHIP_STATE.ACTIVE ? MONITOR_ACCESS_STANDING.EXPIRED : STANDING_OF_STATE[state];
}
