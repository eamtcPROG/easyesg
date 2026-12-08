import { Injectable } from '@nestjs/common';
import { writeOutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import type {
  MonitoringAnnouncements,
  MonitoringChange,
} from '@api/modules/core/monitor/interfaces/monitoring-announcements.interface';
import { TenantRepository } from '../tenant-repository';
import { monitoringChangedEvent } from './monitoring-changed-event';

/**
 * `MONITORING_ANNOUNCEMENTS` (task 251.1): the change as an outbox row on the act's own transaction — the request's
 * runner, bound to the side that acted — so it commits with the change or not at all (P-8). The worker's
 * `MonitoringChangedHandler` reads it.
 */
@Injectable()
export class MonitoringAnnouncementsRepository extends TenantRepository<never> implements MonitoringAnnouncements {
  protected readonly entity = 'core.org_relationship' as never;

  async announce(change: MonitoringChange): Promise<void> {
    await writeOutboxEvent(this.runner, monitoringChangedEvent(change));
  }
}
