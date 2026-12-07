import type { Clock } from '@api/contracts/clock.port';
import type { FirmWork } from '@api/contracts/firm-work.port';
import { stateAsRead } from '@api/modules/core/advisor/domain/state-as-read';
import { RELATIONSHIP_STATE, type RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MonitorReads } from '../interfaces/monitor-reads.interface';
import type { MonitoringAccessStore } from '../interfaces/monitoring-access-store.interface';
import type { MonitoringAccessEntry } from '../models/monitoring-access.model';

/** The region's order (S-16): pending first, then active, then declined. Within each, the store's newest first. */
const REGION_ORDER: readonly RelationshipState[] = [
  RELATIONSHIP_STATE.PENDING,
  RELATIONSHIP_STATE.ACTIVE,
  RELATIONSHIP_STATE.DECLINED,
];

/**
 * UC-224 — the client's Organization Administrator reads, beside its members and advisors, every monitoring
 * organization that asked to follow it and every one that may (FR-220; task 246.1; §12.5.6's task-246 row (3)).
 *
 * **Task 119's rule, carried over**: `pending`, `active` and `declined` are listed; an `active` row past its last day
 * reads `expired` and is not listed, so a revoked monitor no longer appears among those holding access (AC-3). The
 * monitor's side — its name, who asked, and for an active grant the officers able to open — is read inside the monitor's
 * own scoped query, one monitor at a time, opened only for a relationship this read found listed.
 */
export class ListMonitoringAccess {
  constructor(
    private readonly store: MonitoringAccessStore,
    private readonly monitorWork: FirmWork,
    private readonly monitorReads: MonitorReads,
    private readonly now: Clock,
  ) {}

  async execute(command: { readonly organizationId: string }): Promise<readonly MonitoringAccessEntry[]> {
    const now = this.now();
    const listed = (await this.store.listClient())
      .map((access) => ({ access, state: stateAsRead({ relationship: access, now }) }))
      .filter((row) => REGION_ORDER.includes(row.state))
      .sort((a, b) => REGION_ORDER.indexOf(a.state) - REGION_ORDER.indexOf(b.state));

    const entries: MonitoringAccessEntry[] = [];
    // One monitor at a time: each read is a transaction of its own, and the region holds the few that asked.
    for (const { access, state } of listed) {
      const monitor = await this.monitorWork.inFirm({ organizationId: access.monitorOrganizationId }, () =>
        this.monitorReads.monitorSide({
          clientOrganizationId: command.organizationId,
          requestedBy: access.requestedBy,
          withOpeners: state === RELATIONSHIP_STATE.ACTIVE,
        }),
      );
      entries.push({ access, monitor });
    }
    return entries;
  }
}
