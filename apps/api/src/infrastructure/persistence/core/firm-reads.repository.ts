import { Injectable } from '@nestjs/common';
import { displayName } from '@api/modules/identity/account/domain/display-name';
import { MEMBERSHIP_ROLE, MEMBERSHIP_STATUS } from '@api/modules/identity/membership/models/membership.model';
import type { FirmReads } from '@api/modules/core/advisor/interfaces/firm-reads.interface';
import type { FirmPerson, FirmSide } from '@api/modules/core/advisor/models/client-access.model';
import { collated } from '../collation';
import { TenantRepository } from '../tenant-repository';

interface PersonRow {
  given_name: string | null;
  family_name: string | null;
  email: string;
}

const toPerson = (row: PersonRow): FirmPerson => ({
  displayName: displayName({ givenName: row.given_name, familyName: row.family_name }, row.email),
  email: row.email,
});

/**
 * `FIRM_READS` (task 119.2) — on the transaction `FIRM_WORK` opened inside one firm, so **no statement names the
 * firm**: `core.organization`, `identity.membership` and `core.advisor_staff_scope` answer for the bound firm by their
 * own policies (§12.5.6's task-119 row (1)). `identity.account` carries no row security (an account precedes every
 * organization), and is reached only through a membership of the firm or the relationship's own `requested_by`.
 *
 * **The name is derived in TypeScript by `displayName`** and the ordering is by the same parts, collated — the shape
 * `organization-members-store.repository.ts` states for itself.
 */
@Injectable()
export class FirmReadsRepository extends TenantRepository<never> implements FirmReads {
  protected readonly entity = 'core.organization' as never;

  async firmSide(input: {
    readonly clientOrganizationId: string;
    readonly requestedBy: string | null;
    readonly withEnterers: boolean;
  }): Promise<FirmSide> {
    const [firm] = await this.manager.query<{ name: string }[]>(
      `SELECT name FROM core.organization WHERE id = NULLIF(current_setting('app.current_org', true), '')::uuid`,
    );
    const requester =
      input.requestedBy === null
        ? []
        : await this.manager.query<PersonRow[]>(
            `SELECT given_name, family_name, email FROM identity.account WHERE id = $1`,
            [input.requestedBy],
          );
    const enterers = input.withEnterers
      ? await this.manager.query<PersonRow[]>(
          `SELECT a.given_name, a.family_name, a.email
             FROM identity.membership m
             JOIN identity.account a ON a.id = m.account_id
            WHERE m.status = $1
              AND (m.role = $2
                   OR EXISTS (SELECT 1 FROM core.advisor_staff_scope s
                               WHERE s.account_id = m.account_id AND s.client_organization_id = $3))
            ORDER BY ${collated("COALESCE(NULLIF(btrim(concat_ws(' ', a.given_name, a.family_name)), ''), a.email)")}, a.id`,
          [MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, input.clientOrganizationId],
        )
      : [];
    // The relationship's foreign key cascades from the firm, so a listed relationship always has one.
    if (firm === undefined) throw new Error('A firm read found no firm: FIRM_WORK was opened for another organization');
    return {
      firmName: firm.name,
      requester: requester.length > 0 ? toPerson(requester[0]) : null,
      enterers: enterers.map(toPerson),
    };
  }
}
