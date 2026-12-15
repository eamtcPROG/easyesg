import { Injectable } from '@nestjs/common';
import { OPEN_RELATIONSHIP_STATES, RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { MONITOR_DAY_TIMEZONE } from '@api/modules/core/monitor/constants/monitor.constants';
import type {
  MonitorClientKey,
  MonitorRequestStore,
} from '@api/modules/core/monitor/interfaces/monitor-request-store.interface';
import { ORGANIZATION_TYPE, ORG_RELATIONSHIP_KIND } from '@api/modules/core/organization/models/organization.model';
import { violatesUniqueIndex } from '../sql-state';
import { TenantRepository } from '../tenant-repository';
import { stateIn } from './advisor-relationship-row';
import { OWNED_BY_MONITOR } from './monitor-relationship-row';

/** The two partial unique indexes an insert can meet: one open relationship per client, one waiting per address. */
const OPEN_KEY = 'org_relationship_open_key';
const WAITING_KEY = 'org_relationship_waiting_key';

/** Midnight today in the cap's zone, as an instant (§12.5.6's task-245 row (4)). */
const TODAY_STARTS = `(date_trunc('day', now() AT TIME ZONE '${MONITOR_DAY_TIMEZONE}') AT TIME ZONE '${MONITOR_DAY_TIMEZONE}')`;

/**
 * `MONITOR_REQUEST_STORE` — the monitor's half of adding a client, on the request's transaction (task 245.1).
 *
 * **A client is keyed as the request keys it** (§12.5.6's task-245 row (3)): the matched organization, or the invited
 * address while the request waits — compared lower-cased, as the waiting key and the binding policy compare it.
 */
@Injectable()
export class MonitorRequestStoreRepository extends TenantRepository<never> implements MonitorRequestStore {
  protected readonly entity = 'core.org_relationship' as never;

  async lockMonitor(): Promise<void> {
    await this.manager.query(
      `SELECT pg_advisory_xact_lock(hashtextextended('monitor-requests:' || current_setting('app.current_org', true), 0))`,
    );
  }

  async hasOpen(input: MonitorClientKey): Promise<boolean> {
    const rows = await this.manager.query<{ open: boolean }[]>(
      `SELECT EXISTS (
         SELECT 1 FROM core.org_relationship r
          WHERE ${OWNED_BY_MONITOR} AND ${this.clientIs(input)} AND ${stateIn('r.state', OPEN_RELATIONSHIP_STATES)}
       ) AS open`,
      [this.keyOf(input)],
    );
    return rows[0].open;
  }

  async lastRequestedAt(input: MonitorClientKey): Promise<Date | null> {
    const rows = await this.manager.query<{ at: Date | null }[]>(
      `SELECT max(r.created_at) AS at FROM core.org_relationship r WHERE ${OWNED_BY_MONITOR} AND ${this.clientKeyed(input)}`,
      [this.keyOf(input)],
    );
    return rows[0].at;
  }

  async invitationsToday(): Promise<number> {
    const rows = await this.manager.query<{ sent: number }[]>(
      `SELECT count(*)::int AS sent FROM core.org_relationship r
        WHERE ${OWNED_BY_MONITOR} AND r.invited_email IS NOT NULL AND r.created_at >= ${TODAY_STARTS}`,
    );
    return rows[0].sent;
  }

  createPending(input: { readonly clientOrganizationId: string; readonly clientName: string }): Promise<string | null> {
    return this.insert({
      columns: 'related_organization_id, client_name',
      values: [input.clientOrganizationId, input.clientName],
      key: OPEN_KEY,
    });
  }

  createWaiting(input: {
    readonly email: string;
    readonly clientName: string;
    readonly nameKey: string;
  }): Promise<string | null> {
    return this.insert({
      columns: 'invited_email, client_name, invited_name_key',
      values: [input.email, input.clientName, input.nameKey],
      key: WAITING_KEY,
    });
  }

  /** The current client of the key: the organization's open rows, or the address's waiting one. */
  private clientIs(key: MonitorClientKey): string {
    return 'email' in key
      ? `r.related_organization_id IS NULL AND r.state = '${RELATIONSHIP_STATE.PENDING}' AND lower(r.invited_email) = lower($1)`
      : `r.related_organization_id = $1::uuid`;
  }

  /** Every row the key ever named — a bound request still counts against the address that was invited. */
  private clientKeyed(key: MonitorClientKey): string {
    return 'email' in key ? `lower(r.invited_email) = lower($1)` : `r.related_organization_id = $1::uuid`;
  }

  private keyOf(key: MonitorClientKey): string {
    return 'email' in key ? key.email : key.clientOrganizationId;
  }

  private async insert(input: {
    readonly columns: string;
    readonly values: readonly string[];
    readonly key: string;
  }): Promise<string | null> {
    // A savepoint, so a refusal by the key leaves the request's transaction usable for the next candidate.
    // The kind and the type are $1 and $2, so the columns' own values follow from $3.
    const placeholders = input.values.map((_, index) => `$${index + 3}`).join(', ');
    await this.manager.query('SAVEPOINT monitor_request');
    try {
      const rows = await this.manager.query<{ id: string }[]>(
        `INSERT INTO core.org_relationship (organization_id, kind, organization_type, ${input.columns})
         VALUES (NULLIF(current_setting('app.current_org', true), '')::uuid, $1, $2, ${placeholders})
         RETURNING id`,
        [ORG_RELATIONSHIP_KIND.PEER, ORGANIZATION_TYPE.MONITOR, ...input.values],
      );
      await this.manager.query('RELEASE SAVEPOINT monitor_request');
      return rows[0].id;
    } catch (error) {
      if (!violatesUniqueIndex({ error, index: input.key })) throw error;
      await this.manager.query('ROLLBACK TO SAVEPOINT monitor_request');
      return null;
    }
  }
}
