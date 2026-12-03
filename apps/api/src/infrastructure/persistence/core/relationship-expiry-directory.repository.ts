import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { LegalDate } from '@api/contracts/types/time';
import type { RelationshipExpiryDirectory } from '@api/modules/core/advisor/interfaces/relationship-expiry-directory.interface';
import { CORE_DATA_SOURCE } from '../data-source';
import { returnedRows } from '../returned-rows';
import { IS_ADVISOR_EDGE } from './advisor-relationship-row';

/**
 * `RELATIONSHIP_EXPIRY_DIRECTORY` on the worker, as `esg_worker`, with **no organization bound** (task 116.3).
 *
 * **Not a `TenantRepository`, and on purpose** — one of the tenancy exceptions `apps/api/CLAUDE.md` lists, in
 * `FactorSetUsersRepository`'s shape: `org_relationship_worker_directory_select` and `org_relationship_worker_expire`
 * hold only while nothing is bound, so inside a `TENANT_WORK` unit this would see one organization's rows and expire
 * the rest never. The update policy admits an `active` row with an expiry, moved to `expired`, and nothing else — so
 * nothing written here can end a relationship any other way.
 */
@Injectable()
export class RelationshipExpiryDirectoryRepository implements RelationshipExpiryDirectory {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async activeWithExpiry(): Promise<readonly { readonly id: string; readonly expiresOn: LegalDate }[]> {
    const rows = await this.dataSource.query<{ id: string; expires_on: string; expires_on_tz: string }[]>(
      `SELECT r.id, r.expires_on::text AS expires_on, r.expires_on_tz FROM core.org_relationship r
        WHERE r.state = 'active' AND r.expires_on IS NOT NULL AND ${IS_ADVISOR_EDGE}
        ORDER BY r.id`,
    );
    return rows.map((row) => ({ id: row.id, expiresOn: { date: row.expires_on, timezone: row.expires_on_tz } }));
  }

  async expire(ids: readonly string[]): Promise<number> {
    const rows = returnedRows<{ id: string }>(
      await this.dataSource.query(
        `UPDATE core.org_relationship r SET state = 'expired', state_changed_at = now(), updated_at = now()
          WHERE r.id = ANY($1::uuid[]) AND r.state = 'active'
          RETURNING r.id`,
        [ids],
      ),
    );
    return rows.length;
  }
}
