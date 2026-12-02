import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { SupportAccessGrants } from '@api/contracts/support-access-grants.port';
import { SUPPORT_ACCESS_ENTRY_KIND } from '@api/modules/platform/support-access/models/support-access-log.model';
import { SUPPORT_ACCESS_ACTOR_REALM } from '@api/modules/platform/support-access/models/support-access-request.model';
import { TenantRepository } from '../tenant-repository';
import { insertLogRow, type Run } from './support-access.queries';

/**
 * A grant given with a support request (task 238; §12.5.6's task-238 row (4), (6)), written on the tenant request's own
 * transaction — **which is what lets the log's policy see who is consenting**: the organization's insert policy admits
 * a `report_grant` only for the bound organization and only with the bound member as its actor, so this row can speak
 * for nobody but the member sending the request.
 *
 * Provided by `platform/support`, which asks for it, rather than by `platform/support-access`, which already imports
 * that module for `SUPPORT_TICKETS` — the reverse import would be a cycle. The row is the log's; this is its writer.
 */
@Injectable()
export class SupportAccessGrantsRepository extends TenantRepository<never> implements SupportAccessGrants {
  protected readonly entity = 'audit.support_access_log' as never;

  private readonly run: Run = (sql, parameters) => this.manager.query(sql, parameters as unknown[]);

  async grantWithRequest(command: {
    readonly organizationId: string;
    readonly ticketReference: string;
    readonly reportId: string;
    readonly memberId: string;
    readonly at: Date;
  }): Promise<void> {
    await insertLogRow(this.run, {
      id: randomUUID(),
      at: command.at,
      kind: SUPPORT_ACCESS_ENTRY_KIND.REPORT_GRANT,
      requestId: null,
      requesterId: command.memberId,
      organizationId: command.organizationId,
      actorId: command.memberId,
      actorRealm: SUPPORT_ACCESS_ACTOR_REALM.ORGANIZATION,
      ticketReference: command.ticketReference,
      reason: null,
      purpose: null,
      subject: null,
      reportId: command.reportId,
    });
  }
}
