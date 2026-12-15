import { RELATIONSHIP_ACT } from '@api/modules/core/advisor/domain/relationship-transition';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import type { MonitoringAccessStore } from '../interfaces/monitoring-access-store.interface';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { MonitoringAccess } from '../models/monitoring-access.model';
import { actOnMonitoring } from './act-on-monitoring';

export interface RevokeMonitoringAccessCommand {
  readonly relationshipId: string;
  readonly organizationId: string;
}

/**
 * UC-223 — the client revokes an active monitoring relationship at any time (FR-219; task 246.1). The row takes
 * `revoked`; what the monitor is then refused is the state, read at its next request by task 248's entry check — before
 * which no officer can be inside a client (§12.5.6's task-246 row (4)), as task 116.3's revocation was for the firm.
 * Removing the monitor's shared figures is task 249's, there being none before it.
 */
export class RevokeMonitoringAccess {
  constructor(
    private readonly store: MonitoringAccessStore,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  execute(command: RevokeMonitoringAccessCommand): Promise<MonitoringAccess> {
    return actOnMonitoring({
      store: this.store,
      announcements: this.announcements,
      notice: MONITORING_NOTICE.REVOKED,
      relationshipId: command.relationshipId,
      organizationId: command.organizationId,
      act: RELATIONSHIP_ACT.REVOKE,
    });
  }
}
