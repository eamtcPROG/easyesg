import type { Clock } from '@api/contracts/clock.port';
import { isLegalDate, type LegalDate } from '@api/contracts/types/time';
import { isBeforeToday } from '@api/modules/core/advisor/domain/relationship-expiry';
import { RELATIONSHIP_ACT } from '@api/modules/core/advisor/domain/relationship-transition';
import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import { MonitorExpiryBeforeTodayError, MonitorGrantInvalidError, MonitorRelationshipNotFoundError } from '../errors/monitor.errors';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import type { MonitoringAccessStore } from '../interfaces/monitoring-access-store.interface';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { MonitoringAccess } from '../models/monitoring-access.model';
import { actOnMonitoring } from './act-on-monitoring';

export interface GrantMonitoringAccessCommand {
  readonly relationshipId: string;
  /** The grant's last day in its zone, or null for none (FR-218 behaviour 2). */
  readonly expiresOn: LegalDate | null;
  /** The bound organization — the client — resolved by the service from the session. */
  readonly organizationId: string;
}

/**
 * UC-221 — the client's Organization Administrator grants a pending monitoring request **read-only**, with an optional
 * last day (FR-218; task 246.1). **Granting opens the relationship and not a report** (behaviour 3): nothing is readable
 * until the client names one (FR-222, task 247). **No entity scope** (behaviour 4), and the client's name copied again,
 * as the advisor's grant does (§12.5.6's task-246 row (6)).
 */
export class GrantMonitoringAccess {
  constructor(
    private readonly store: MonitoringAccessStore,
    private readonly organizations: OrganizationStore,
    private readonly now: Clock,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  async execute(command: GrantMonitoringAccessCommand): Promise<MonitoringAccess> {
    const client = await this.organizations.findBoundOrganization();
    if (client === null) throw new MonitorRelationshipNotFoundError();
    return actOnMonitoring({
      store: this.store,
      announcements: this.announcements,
      notice: MONITORING_NOTICE.GRANTED,
      relationshipId: command.relationshipId,
      organizationId: command.organizationId,
      act: RELATIONSHIP_ACT.GRANT,
      admit: () => {
        if (command.expiresOn === null) return;
        if (!isLegalDate(command.expiresOn)) throw new MonitorGrantInvalidError();
        if (isBeforeToday({ expiresOn: command.expiresOn, now: this.now() })) throw new MonitorExpiryBeforeTodayError();
      },
      write: { grant: { expiresOn: command.expiresOn, clientName: client.name } },
    });
  }
}
