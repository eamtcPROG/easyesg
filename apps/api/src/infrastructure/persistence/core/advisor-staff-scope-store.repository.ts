import { Injectable } from '@nestjs/common';
import type {
  AdvisorStaffScopeStore,
  StaffScope,
} from '@api/modules/core/advisor/interfaces/advisor-staff-scope-store.interface';
import { MEMBERSHIP_STATUS, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import { TenantRepository } from '../tenant-repository';

/**
 * `ADVISOR_STAFF_SCOPE_STORE` — a firm's staff client scopes on the request's transaction (task 116.6). Every table it
 * reads is scoped to the bound firm by its policy, `identity.membership` included, so no statement names the firm.
 */
@Injectable()
export class AdvisorStaffScopeStoreRepository extends TenantRepository<never> implements AdvisorStaffScopeStore {
  protected readonly entity = 'core.advisor_staff_scope' as never;

  async memberRole(input: { readonly accountId: string }): Promise<MembershipRole | null> {
    const rows = await this.manager.query<{ role: MembershipRole }[]>(
      `SELECT role FROM identity.membership WHERE account_id = $1 AND status = $2`,
      [input.accountId, MEMBERSHIP_STATUS.ACTIVE],
    );
    return rows.length > 0 ? rows[0].role : null;
  }

  async clientsOf(input: { readonly accountId: string }): Promise<readonly string[]> {
    const rows = await this.manager.query<{ client_organization_id: string }[]>(
      `SELECT client_organization_id FROM core.advisor_staff_scope WHERE account_id = $1 ORDER BY created_at, client_organization_id`,
      [input.accountId],
    );
    return rows.map((row) => row.client_organization_id);
  }

  async allScopes(): Promise<readonly StaffScope[]> {
    const rows = await this.manager.query<{ account_id: string; clients: string[] }[]>(
      `SELECT account_id, array_agg(client_organization_id ORDER BY created_at, client_organization_id) AS clients
         FROM core.advisor_staff_scope
        GROUP BY account_id`,
    );
    return rows.map((row) => ({ accountId: row.account_id, clientOrganizationIds: row.clients }));
  }

  async replace(input: { readonly accountId: string; readonly clientOrganizationIds: readonly string[] }): Promise<void> {
    await this.manager.query(`DELETE FROM core.advisor_staff_scope WHERE account_id = $1`, [input.accountId]);
    if (input.clientOrganizationIds.length === 0) return;
    await this.manager.query(
      `INSERT INTO core.advisor_staff_scope (organization_id, account_id, client_organization_id)
       SELECT NULLIF(current_setting('app.current_org', true), '')::uuid, $1, client
         FROM unnest($2::uuid[]) AS client`,
      [input.accountId, input.clientOrganizationIds],
    );
  }
}
