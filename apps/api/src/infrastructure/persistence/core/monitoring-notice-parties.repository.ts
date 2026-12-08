import { Injectable } from '@nestjs/common';
import type {
  MonitoringNoticeClient,
  MonitoringNoticeMonitor,
  MonitoringNoticeParties,
  RequestDeadline,
} from '@api/modules/core/monitor/interfaces/monitoring-notice-parties.interface';
import { MEMBERSHIP_ROLE, MEMBERSHIP_STATUS } from '@api/modules/identity/membership/models/membership.model';
import { TenantRepository } from '../tenant-repository';
import { editAudience, entitiesOfReports } from './edit-audience';
import { readyToFileOf } from './report-readiness';

const BOUND = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

/**
 * `MONITORING_NOTICE_PARTIES` on the worker (task 251.1): each side read on the `TENANT_WORK` unit's own transaction, bound
 * to it. No statement names the organization — the binding does, through `core.organization`'s, `identity.membership`'s,
 * `core.monitor_officer_limit`'s and `core.monitor_report_request`'s tenant policies.
 */
@Injectable()
export class MonitoringNoticePartiesRepository extends TenantRepository<never> implements MonitoringNoticeParties {
  protected readonly entity = 'core.organization' as never;

  async client(input: { readonly reportId: string | null }): Promise<MonitoringNoticeClient | null> {
    const name = await this.boundName();
    if (name === null) return null;
    const administrators = await this.manager.query<{ account_id: string }[]>(
      `SELECT account_id FROM identity.membership
        WHERE organization_id = ${BOUND} AND status = $1 AND role = $2
        ORDER BY account_id`,
      [MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
    );
    // The editors of the named report's entity, read as every deadline notice reads them (task 121.2's one reading).
    const editors =
      input.reportId === null
        ? []
        : await editAudience(this.manager, { entityIds: await entitiesOfReports(this.manager, [input.reportId]) });
    return { name, administrators: administrators.map((row) => row.account_id), editors };
  }

  async monitor(input: { readonly clientOrganizationId: string }): Promise<MonitoringNoticeMonitor | null> {
    const name = await this.boundName();
    if (name === null) return null;
    // An Administrator works every client; an officer those their limit names, or every one where they have none
    // (`officerReach`, §12.5.6's task-245 row (7)).
    const rows = await this.manager.query<{ account_id: string }[]>(
      `SELECT m.account_id
         FROM identity.membership m
         LEFT JOIN core.monitor_officer_limit l ON l.organization_id = m.organization_id AND l.account_id = m.account_id
        WHERE m.organization_id = ${BOUND} AND m.status = $1
          AND (m.role = $2 OR l.account_id IS NULL OR $3::uuid = ANY (l.client_organization_ids))
        ORDER BY m.account_id`,
      [MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, input.clientOrganizationId],
    );
    return { name, recipients: rows.map((row) => row.account_id) };
  }

  async requestsOf(input: { readonly relationshipId: string }): Promise<readonly string[]> {
    const rows = await this.manager.query<{ id: string }[]>(
      `SELECT id FROM core.monitor_report_request
        WHERE relationship_id = $1 AND client_organization_id = ${BOUND}
        ORDER BY id`,
      [input.relationshipId],
    );
    return rows.map((row) => row.id);
  }

  async deadlineOf(input: { readonly requestId: string }): Promise<RequestDeadline | null> {
    const [row] = await this.manager.query<
      { fiscal_year: number; report_id: string | null; entity_name: string | null; settled: boolean | null }[]
    >(
      // The named report read in the client's own tenant: filed by its mark, ready by its last run (task 51.2's reading).
      `SELECT q.fiscal_year, rep.id AS report_id, e.name AS entity_name,
              (rep.filed_on IS NOT NULL OR ${readyToFileOf('rep')}) AS settled
         FROM core.monitor_report_request q
         LEFT JOIN core.report rep ON rep.id = q.named_report_id AND rep.organization_id = q.client_organization_id
         LEFT JOIN core.reporting_period p ON p.id = rep.reporting_period_id
         LEFT JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
        WHERE q.id = $1 AND q.client_organization_id = ${BOUND} AND q.withdrawn_at IS NULL`,
      [input.requestId],
    );
    if (row === undefined) return null;
    return {
      fiscalYear: row.fiscal_year,
      named:
        row.report_id === null
          ? null
          : { reportId: row.report_id, entityName: row.entity_name ?? '', settled: row.settled === true },
    };
  }

  private async boundName(): Promise<string | null> {
    const [organization] = await this.manager.query<{ name: string }[]>(
      `SELECT name FROM core.organization WHERE id = ${BOUND}`,
    );
    return organization?.name ?? null;
  }
}
