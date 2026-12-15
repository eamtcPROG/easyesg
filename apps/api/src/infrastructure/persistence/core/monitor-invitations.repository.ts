import { Injectable } from '@nestjs/common';
import { writeOutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import { MONITOR_CLIENT_INVITED, type MonitorClientInvited } from '@api/modules/core/monitor/constants/monitor.constants';
import type { MonitorInvitations } from '@api/modules/core/monitor/interfaces/monitor-invitations.interface';
import { TenantRepository } from '../tenant-repository';

/**
 * `MONITOR_INVITATIONS` — the invitation to register as an outbox row on the request's transaction (task 245.1;
 * §12.5.6's task-245 row (11)), keyed by the waiting request so a redelivered job mails once.
 */
@Injectable()
export class MonitorInvitationsRepository extends TenantRepository<never> implements MonitorInvitations {
  protected readonly entity = 'core.org_relationship' as never;

  async invite(invitation: MonitorClientInvited): Promise<void> {
    await writeOutboxEvent(this.runner, {
      eventType: MONITOR_CLIENT_INVITED,
      idempotencyKey: `monitor-invitation/${invitation.relationshipId}`,
      payload: { ...invitation },
    });
  }
}
