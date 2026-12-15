import { Injectable } from '@nestjs/common';
import type { MonitoringAccessStore } from '@api/modules/core/monitor/interfaces/monitoring-access-store.interface';
import type { MonitoringAccess } from '@api/modules/core/monitor/models/monitoring-access.model';
import { ORGANIZATION_TYPE, ORG_RELATIONSHIP_KIND } from '@api/modules/core/organization/models/organization.model';
import { returnedRows } from '../returned-rows';
import { TenantRepository } from '../tenant-repository';
import { CLIENT_LISTED_STATES, stateIn } from './advisor-relationship-row';

interface MonitoringAccessRow {
  id: string;
  organization_id: string;
  related_organization_id: string;
  state: MonitoringAccess['state'];
  expires_on: string | null;
  expires_on_tz: string | null;
  requested_by: string | null;
  decline_reason: string | null;
  created_at: Date;
  state_changed_at: Date;
}

/** `expires_on::text`, for the reason `advisor-relationship-row.ts` gives. */
const COLUMNS = `r.id, r.organization_id, r.related_organization_id, r.state, r.expires_on::text AS expires_on,
  r.expires_on_tz, r.requested_by, r.decline_reason, r.created_at, r.state_changed_at`;

const IS_MONITOR_EDGE = `r.kind = '${ORG_RELATIONSHIP_KIND.PEER}' AND r.organization_type = '${ORGANIZATION_TYPE.MONITOR}'`;

const BOUND = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

const toAccess = (row: MonitoringAccessRow): MonitoringAccess => ({
  id: row.id,
  monitorOrganizationId: row.organization_id,
  clientOrganizationId: row.related_organization_id,
  state: row.state,
  expiresOn:
    row.expires_on === null || row.expires_on_tz === null ? null : { date: row.expires_on, timezone: row.expires_on_tz },
  requestedBy: row.requested_by,
  declineReason: row.decline_reason,
  requestedAt: row.created_at,
  stateChangedAt: row.state_changed_at,
});

/**
 * `MONITORING_ACCESS_STORE` — the client's side of a monitoring relationship on the request's transaction (task 246.1).
 * The tenant policies admit either side's rows, so the client's list names its side as a predicate, and `find` reads
 * either side so that the monitor's own attempt at a client's act is refused as the wrong side rather than as unknown.
 * **A waiting request is never read here**: it names no client, so neither side's binding reaches it as the client.
 */
@Injectable()
export class MonitoringAccessStoreRepository extends TenantRepository<never> implements MonitoringAccessStore {
  protected readonly entity = 'core.org_relationship' as never;

  async listClient(): Promise<readonly MonitoringAccess[]> {
    const rows = await this.manager.query<MonitoringAccessRow[]>(
      `SELECT ${COLUMNS} FROM core.org_relationship r
        WHERE r.related_organization_id = ${BOUND} AND ${IS_MONITOR_EDGE} AND ${stateIn('r.state', CLIENT_LISTED_STATES)}
        ORDER BY r.created_at DESC, r.id DESC`,
    );
    return rows.map(toAccess);
  }

  async find(input: { readonly id: string }): Promise<MonitoringAccess | null> {
    const rows = await this.manager.query<MonitoringAccessRow[]>(
      `SELECT ${COLUMNS} FROM core.org_relationship r
        WHERE r.id = $1 AND ${IS_MONITOR_EDGE} AND r.related_organization_id IS NOT NULL`,
      [input.id],
    );
    return rows.length > 0 ? toAccess(rows[0]) : null;
  }

  async settle(input: Parameters<MonitoringAccessStore['settle']>[0]): Promise<MonitoringAccess | null> {
    const parameters: unknown[] = [input.id, input.from, input.to];
    const assignments = ['state = $3', 'state_changed_at = now()', 'updated_at = now()'];
    if (input.grant !== undefined) {
      // No entity scope (UC-221's rule): the bound is the report the client names, task 247's.
      assignments.push(`entity_scope = '{}'::uuid[]`);
      parameters.push(input.grant.expiresOn?.date ?? null);
      assignments.push(`expires_on = $${parameters.length}::date`);
      parameters.push(input.grant.expiresOn?.timezone ?? null);
      assignments.push(`expires_on_tz = $${parameters.length}`);
      parameters.push(input.grant.clientName);
      assignments.push(`client_name = $${parameters.length}`);
    }
    if (input.declineReason !== undefined) {
      parameters.push(input.declineReason);
      assignments.push(`decline_reason = $${parameters.length}`);
    }
    const rows = returnedRows<MonitoringAccessRow>(
      await this.manager.query(
        `UPDATE core.org_relationship r SET ${assignments.join(', ')}
          WHERE r.id = $1 AND r.state = ANY($2::text[]) AND ${IS_MONITOR_EDGE} AND r.related_organization_id = ${BOUND}
          RETURNING ${COLUMNS}`,
        parameters,
      ),
    );
    return rows.length > 0 ? toAccess(rows[0]) : null;
  }
}
