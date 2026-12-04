import { Injectable } from '@nestjs/common';
import type { AdvisorRequestStore } from '@api/modules/core/advisor/interfaces/advisor-request-store.interface';
import { ORGANIZATION_TYPE, ORG_RELATIONSHIP_KIND } from '@api/modules/core/organization/models/organization.model';
import { OPEN_RELATIONSHIP_STATES } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { violatesUniqueIndex } from '../sql-state';
import { stateIn } from './advisor-relationship-row';
import { TenantRepository } from '../tenant-repository';

/** The partial unique index over a firm and client's open relationships (migration `1795478400000`). */
const OPEN_KEY = 'org_relationship_open_key';

/**
 * `ADVISOR_REQUEST_STORE` — the firm's half of a request, on the request's transaction (task 116.7).
 *
 * **The firm's rows are the ones it owns**: `organization_id` is the bound organization by the INSERT policy, and the
 * reads below say so as `organization_id = current_setting(...)` only because the SELECT policy admits the rows the firm
 * is the client of too — a firm that is someone's client must not count those against its roster.
 */
@Injectable()
export class AdvisorRequestStoreRepository extends TenantRepository<never> implements AdvisorRequestStore {
  protected readonly entity = 'core.org_relationship' as never;

  private readonly owned = `organization_id = NULLIF(current_setting('app.current_org', true), '')::uuid
       AND kind = '${ORG_RELATIONSHIP_KIND.PEER}' AND organization_type = '${ORGANIZATION_TYPE.ADVISOR}'`;

  async lockFirm(): Promise<void> {
    await this.manager.query(
      `SELECT pg_advisory_xact_lock(hashtextextended('advisor-requests:' || current_setting('app.current_org', true), 0))`,
    );
  }

  async hasOpen(input: { readonly clientOrganizationId: string }): Promise<boolean> {
    const rows = await this.manager.query<{ open: boolean }[]>(
      `SELECT EXISTS (
         SELECT 1 FROM core.org_relationship
          WHERE ${this.owned} AND related_organization_id = $1 AND ${stateIn('state', OPEN_RELATIONSHIP_STATES)}
       ) AS open`,
      [input.clientOrganizationId],
    );
    return rows[0].open;
  }

  async lastRequestedAt(input: { readonly clientOrganizationId: string }): Promise<Date | null> {
    const rows = await this.manager.query<{ at: Date | null }[]>(
      `SELECT max(created_at) AS at FROM core.org_relationship WHERE ${this.owned} AND related_organization_id = $1`,
      [input.clientOrganizationId],
    );
    return rows[0].at;
  }

  async countOpen(): Promise<number> {
    const rows = await this.manager.query<{ open: number }[]>(
      `SELECT count(*)::int AS open FROM core.org_relationship WHERE ${this.owned} AND ${stateIn('state', OPEN_RELATIONSHIP_STATES)}`,
    );
    return rows[0].open;
  }

  async createPending(input: {
    readonly clientOrganizationId: string;
    readonly clientName: string;
  }): Promise<string | null> {
    // A savepoint, so a refusal by the key leaves the request's transaction usable for the next candidate.
    await this.manager.query('SAVEPOINT advisor_request');
    try {
      const rows = await this.manager.query<{ id: string }[]>(
        `INSERT INTO core.org_relationship
           (organization_id, related_organization_id, kind, organization_type, client_name)
         VALUES (NULLIF(current_setting('app.current_org', true), '')::uuid, $1, $2, $3, $4)
         RETURNING id`,
        [input.clientOrganizationId, ORG_RELATIONSHIP_KIND.PEER, ORGANIZATION_TYPE.ADVISOR, input.clientName],
      );
      await this.manager.query('RELEASE SAVEPOINT advisor_request');
      return rows[0].id;
    } catch (error) {
      if (!violatesUniqueIndex({ error, index: OPEN_KEY })) throw error;
      await this.manager.query('ROLLBACK TO SAVEPOINT advisor_request');
      return null;
    }
  }
}
