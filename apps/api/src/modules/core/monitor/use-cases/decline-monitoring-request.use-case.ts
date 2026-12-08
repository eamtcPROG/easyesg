import { RELATIONSHIP_ACT } from '@api/modules/core/advisor/domain/relationship-transition';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import type { MonitoringAccessStore } from '../interfaces/monitoring-access-store.interface';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { MonitoringAccess } from '../models/monitoring-access.model';
import { actOnMonitoring } from './act-on-monitoring';

export interface DeclineMonitoringRequestCommand {
  readonly relationshipId: string;
  /** Optional, 1 … 500 characters once trimmed (the request DTO's bound); null where none was given. */
  readonly reason: string | null;
  readonly organizationId: string;
}

/**
 * UC-222 — the client declines a pending monitoring request, optionally saying why (FR-218 behaviour 7; task 246.1).
 * **Recorded, never deleted**: the row takes `declined` with its reason and its date, so repeated unsolicited requests
 * stay visible as a pattern, and a later request is a new row.
 */
export class DeclineMonitoringRequest {
  constructor(
    private readonly store: MonitoringAccessStore,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  execute(command: DeclineMonitoringRequestCommand): Promise<MonitoringAccess> {
    return actOnMonitoring({
      store: this.store,
      announcements: this.announcements,
      notice: MONITORING_NOTICE.DECLINED,
      relationshipId: command.relationshipId,
      organizationId: command.organizationId,
      act: RELATIONSHIP_ACT.DECLINE,
      write: { declineReason: command.reason },
    });
  }
}
