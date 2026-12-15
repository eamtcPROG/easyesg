import { Injectable } from '@nestjs/common';
import type { RequestReminderStore } from '@api/modules/core/monitor/interfaces/request-reminder-store.interface';
import { TenantRepository } from '../tenant-repository';
import { BOUND } from './report-request-row';

/**
 * `REQUEST_REMINDER_STORE` (task 251.2): `core.monitor_request_reminder` on the request's transaction. Every statement
 * names the bound monitor; the insert policy admits a reminder of the monitor's own request alone, and no runtime role
 * may change or remove one.
 */
@Injectable()
export class RequestReminderStoreRepository extends TenantRepository<never> implements RequestReminderStore {
  protected readonly entity = 'core.monitor_request_reminder' as never;

  async lastSentAt(input: { readonly requestId: string }): Promise<Date | null> {
    const [row] = await this.manager.query<{ sent_at: Date }[]>(
      `SELECT sent_at FROM core.monitor_request_reminder
        WHERE request_id = $1 AND organization_id = ${BOUND}
        ORDER BY sent_at DESC LIMIT 1`,
      [input.requestId],
    );
    return row?.sent_at ?? null;
  }

  async record(input: { readonly requestId: string; readonly sentBy: string }): Promise<void> {
    await this.manager.query(
      `INSERT INTO core.monitor_request_reminder (organization_id, request_id, sent_by) VALUES (${BOUND}, $1, $2)`,
      [input.requestId, input.sentBy],
    );
  }
}
