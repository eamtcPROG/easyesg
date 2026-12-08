import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { MONITOR_SHARED_COPY_STALE } from '@api/modules/core/monitor/constants/monitor.constants';
import type { SharedCopyDirectory } from '@api/modules/core/monitor/interfaces/shared-copy-directory.interface';
import { ORGANIZATION_TYPE } from '@api/modules/core/organization/models/organization.model';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `SHARED_COPY_DIRECTORY` on the worker, as `esg_worker` with **no organization bound** (task 249.3) — one of the tenancy
 * exceptions `apps/api/CLAUDE.md` lists, in `RelationshipExpiryDirectoryRepository`'s shape. The monitors are read under
 * `org_relationship_worker_directory_select`, which holds only while nothing is bound; the outbox carries no policy and
 * `esg_worker` reads it. Neither read names a figure: a monitor's id, and whether a change is on its way.
 */
@Injectable()
export class SharedCopyDirectoryRepository implements SharedCopyDirectory {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async monitors(): Promise<readonly string[]> {
    const rows = await this.dataSource.query<{ organization_id: string }[]>(
      `SELECT DISTINCT organization_id FROM core.org_relationship
        WHERE organization_type = '${ORGANIZATION_TYPE.MONITOR}'
        ORDER BY organization_id`,
    );
    return rows.map((row) => row.organization_id);
  }

  async staleSince(input: { readonly relationshipId: string; readonly since: Date }): Promise<boolean> {
    const [{ stale }] = await this.dataSource.query<{ stale: boolean }[]>(
      `SELECT EXISTS (
         SELECT 1 FROM audit.outbox_event
          WHERE event_type = $1 AND payload->>'relationshipId' = $2 AND occurred_at >= $3
       ) AS stale`,
      [MONITOR_SHARED_COPY_STALE, input.relationshipId, input.since],
    );
    return stale;
  }
}
