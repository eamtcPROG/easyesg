import { Injectable } from '@nestjs/common';
import type {
  RelationshipNoticeParties,
  RelationshipNoticeParty,
} from '@api/modules/core/advisor/interfaces/relationship-notice-parties.interface';
import { MEMBERSHIP_ROLE, MEMBERSHIP_STATUS } from '@api/modules/identity/membership/models/membership.model';
import { TenantRepository } from '../tenant-repository';

/**
 * `RELATIONSHIP_NOTICE_PARTIES` on the worker (task 121.1): the bound organization's name and its active
 * administrators, on the `TENANT_WORK` unit's own transaction. Neither statement names the organization — the binding
 * does, through `core.organization`'s and `identity.membership`'s tenant policies.
 */
@Injectable()
export class RelationshipNoticePartiesRepository extends TenantRepository<never> implements RelationshipNoticeParties {
  protected readonly entity = 'core.organization' as never;

  async bound(): Promise<RelationshipNoticeParty | null> {
    const [organization] = await this.manager.query<{ name: string }[]>(
      `SELECT name FROM core.organization WHERE id = NULLIF(current_setting('app.current_org', true), '')::uuid`,
    );
    if (organization === undefined) return null;
    const administrators = await this.manager.query<{ account_id: string }[]>(
      `SELECT account_id FROM identity.membership
        WHERE organization_id = NULLIF(current_setting('app.current_org', true), '')::uuid
          AND status = $1 AND role = $2
        ORDER BY account_id`,
      [MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
    );
    return { name: organization.name, administrators: administrators.map((row) => row.account_id) };
  }
}
