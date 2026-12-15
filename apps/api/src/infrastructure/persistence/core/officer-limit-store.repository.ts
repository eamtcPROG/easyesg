import { Injectable } from '@nestjs/common';
import type { OfficerLimitStore } from '@api/modules/core/monitor/interfaces/officer-limit-store.interface';
import type { OfficerLimit } from '@api/modules/core/monitor/models/monitor-relationship.model';
import { MEMBERSHIP_STATUS, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import { TenantRepository } from '../tenant-repository';

/**
 * `OFFICER_LIMIT_STORE` — `core.monitor_officer_limit` on the request's transaction (task 245.2). Every table it reads is
 * scoped to the bound monitor by its policy, `identity.membership` included, so no statement names the monitor.
 */
@Injectable()
export class OfficerLimitStoreRepository extends TenantRepository<never> implements OfficerLimitStore {
  protected readonly entity = 'core.monitor_officer_limit' as never;

  async memberRole(input: { readonly accountId: string }): Promise<MembershipRole | null> {
    const rows = await this.manager.query<{ role: MembershipRole }[]>(
      `SELECT role FROM identity.membership WHERE account_id = $1 AND status = $2`,
      [input.accountId, MEMBERSHIP_STATUS.ACTIVE],
    );
    return rows.length > 0 ? rows[0].role : null;
  }

  async limitOf(input: { readonly accountId: string }): Promise<readonly string[] | null> {
    const rows = await this.manager.query<{ client_organization_ids: string[] }[]>(
      `SELECT client_organization_ids FROM core.monitor_officer_limit WHERE account_id = $1`,
      [input.accountId],
    );
    return rows.length > 0 ? rows[0].client_organization_ids : null;
  }

  async all(): Promise<readonly OfficerLimit[]> {
    const rows = await this.manager.query<{ account_id: string; client_organization_ids: string[] }[]>(
      `SELECT account_id, client_organization_ids FROM core.monitor_officer_limit ORDER BY created_at, account_id`,
    );
    return rows.map((row) => ({ accountId: row.account_id, clientOrganizationIds: row.client_organization_ids }));
  }

  async replace(input: {
    readonly accountId: string;
    readonly clientOrganizationIds: readonly string[] | null;
  }): Promise<void> {
    if (input.clientOrganizationIds === null) {
      await this.manager.query(`DELETE FROM core.monitor_officer_limit WHERE account_id = $1`, [input.accountId]);
      return;
    }
    await this.manager.query(
      `INSERT INTO core.monitor_officer_limit (organization_id, account_id, client_organization_ids)
       VALUES (NULLIF(current_setting('app.current_org', true), '')::uuid, $1, $2::uuid[])
       ON CONFLICT (organization_id, account_id)
       DO UPDATE SET client_organization_ids = EXCLUDED.client_organization_ids, updated_at = now()`,
      [input.accountId, input.clientOrganizationIds],
    );
  }
}
