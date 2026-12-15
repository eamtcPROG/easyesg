import { Injectable } from '@nestjs/common';
import { OPEN_RELATIONSHIP_STATES } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MonitorRelationshipStore } from '@api/modules/core/monitor/interfaces/monitor-relationship-store.interface';
import type { MonitorRelationship } from '@api/modules/core/monitor/models/monitor-relationship.model';
import { collated } from '../collation';
import { returnedRows } from '../returned-rows';
import { TenantRepository } from '../tenant-repository';
import { stateIn } from './advisor-relationship-row';
import {
  MONITOR_RELATIONSHIP_COLUMNS,
  OWNED_BY_MONITOR,
  toMonitorRelationship,
  type MonitorRelationshipRow,
} from './monitor-relationship-row';

/** `MONITOR_RELATIONSHIP_STORE` — the monitor's relationships on the request's transaction (task 245.1). */
@Injectable()
export class MonitorRelationshipStoreRepository extends TenantRepository<never> implements MonitorRelationshipStore {
  protected readonly entity = 'core.org_relationship' as never;

  async list(): Promise<readonly MonitorRelationship[]> {
    const rows = await this.manager.query<MonitorRelationshipRow[]>(
      `SELECT ${MONITOR_RELATIONSHIP_COLUMNS} FROM core.org_relationship r
        WHERE ${OWNED_BY_MONITOR}
        ORDER BY ${collated('r.client_name')}, r.created_at DESC, r.id DESC`,
    );
    return rows.map(toMonitorRelationship);
  }

  async find(input: { readonly id: string }): Promise<MonitorRelationship | null> {
    const rows = await this.manager.query<MonitorRelationshipRow[]>(
      `SELECT ${MONITOR_RELATIONSHIP_COLUMNS} FROM core.org_relationship r WHERE r.id = $1 AND ${OWNED_BY_MONITOR}`,
      [input.id],
    );
    return rows.length > 0 ? toMonitorRelationship(rows[0]) : null;
  }

  async assignable(): Promise<readonly string[]> {
    const rows = await this.manager.query<{ related_organization_id: string }[]>(
      `SELECT r.related_organization_id FROM core.org_relationship r
        WHERE ${OWNED_BY_MONITOR} AND r.related_organization_id IS NOT NULL
          AND ${stateIn('r.state', OPEN_RELATIONSHIP_STATES)}`,
    );
    return rows.map((row) => row.related_organization_id);
  }

  async settle(input: Parameters<MonitorRelationshipStore['settle']>[0]): Promise<MonitorRelationship | null> {
    const rows = returnedRows<MonitorRelationshipRow>(
      await this.manager.query(
        `UPDATE core.org_relationship r
            SET state = $3, state_changed_at = now(), updated_at = now()
          WHERE r.id = $1 AND ${OWNED_BY_MONITOR} AND r.state = ANY($2::text[])
        RETURNING ${MONITOR_RELATIONSHIP_COLUMNS}`,
        [input.id, input.from, input.to],
      ),
    );
    return rows.length > 0 ? toMonitorRelationship(rows[0]) : null;
  }
}
