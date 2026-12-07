import { Injectable } from '@nestjs/common';
import { displayName } from '@api/modules/identity/account/domain/display-name';
import { MEMBERSHIP_ROLE, MEMBERSHIP_STATUS } from '@api/modules/identity/membership/models/membership.model';
import type { MonitorReads } from '@api/modules/core/monitor/interfaces/monitor-reads.interface';
import type { MonitorPerson, MonitorSide } from '@api/modules/core/monitor/models/monitoring-access.model';
import { collated } from '../collation';
import { TenantRepository } from '../tenant-repository';

interface PersonRow {
  given_name: string | null;
  family_name: string | null;
  email: string;
}

const toPerson = (row: PersonRow): MonitorPerson => ({
  displayName: displayName({ givenName: row.given_name, familyName: row.family_name }, row.email),
  email: row.email,
});

/**
 * `MONITOR_READS` (task 246.1) — on the transaction `FIRM_WORK` opened inside one monitoring organization, so **no
 * statement names the monitor**: `core.organization`, `identity.membership` and `core.monitor_officer_limit` answer for
 * the bound monitor by their own policies (§12.5.6's task-246 row (3)). `FirmReadsRepository`'s shape, with the
 * officer's limit in place of the staff scope and its opposite default: **no row is every client** (task-245 row (8)).
 */
@Injectable()
export class MonitorReadsRepository extends TenantRepository<never> implements MonitorReads {
  protected readonly entity = 'core.organization' as never;

  async monitorSide(input: {
    readonly clientOrganizationId: string;
    readonly requestedBy: string | null;
    readonly withOpeners: boolean;
  }): Promise<MonitorSide> {
    const [monitor] = await this.manager.query<{ name: string }[]>(
      `SELECT name FROM core.organization WHERE id = NULLIF(current_setting('app.current_org', true), '')::uuid`,
    );
    const requester =
      input.requestedBy === null
        ? []
        : await this.manager.query<PersonRow[]>(
            `SELECT given_name, family_name, email FROM identity.account WHERE id = $1`,
            [input.requestedBy],
          );
    const openers = input.withOpeners
      ? await this.manager.query<PersonRow[]>(
          `SELECT a.given_name, a.family_name, a.email
             FROM identity.membership m
             JOIN identity.account a ON a.id = m.account_id
             LEFT JOIN core.monitor_officer_limit l ON l.account_id = m.account_id
            WHERE m.status = $1
              AND (m.role = $2 OR l.id IS NULL OR $3::uuid = ANY(l.client_organization_ids))
            ORDER BY ${collated("COALESCE(NULLIF(btrim(concat_ws(' ', a.given_name, a.family_name)), ''), a.email)")}, a.id`,
          [MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR, input.clientOrganizationId],
        )
      : [];
    // The relationship's foreign key cascades from the monitor, so a listed relationship always has one.
    if (monitor === undefined) {
      throw new Error('A monitor read found no organization: FIRM_WORK was opened for another organization');
    }
    return {
      monitorName: monitor.name,
      requester: requester.length > 0 ? toPerson(requester[0]) : null,
      openers: openers.map(toPerson),
    };
  }
}
