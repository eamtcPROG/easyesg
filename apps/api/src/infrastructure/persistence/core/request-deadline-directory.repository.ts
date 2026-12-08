import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type {
  OpenRequestDeadline,
  RequestDeadlineDirectory,
} from '@api/modules/core/monitor/interfaces/request-deadline-directory.interface';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `REQUEST_DEADLINE_DIRECTORY` on the worker, as `esg_worker`, with **no organization bound** (task 251.1).
 *
 * **Not a `TenantRepository`, and on purpose** — one of the tenancy exceptions `apps/api/CLAUDE.md` lists, in
 * `RelationshipExpiryDirectoryRepository`'s shape: `monitor_report_request_worker_directory_select` and
 * `org_relationship_worker_directory_select` hold only while nothing is bound, so inside a `TENANT_WORK` unit this would
 * see one organization's requests. It reads the due dates and the two parties and nothing a notice says: each client is
 * read again bound to itself before anything is raised.
 */
@Injectable()
export class RequestDeadlineDirectoryRepository implements RequestDeadlineDirectory {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async openRequests(): Promise<readonly OpenRequestDeadline[]> {
    const rows = await this.dataSource.query<
      {
        id: string;
        organization_id: string;
        client_organization_id: string;
        due_date: string;
        due_date_tz: string;
        expires_on: string | null;
        expires_on_tz: string | null;
      }[]
    >(
      `SELECT q.id, q.organization_id, q.client_organization_id, q.due_date::text AS due_date, q.due_date_tz,
              r.expires_on::text AS expires_on, r.expires_on_tz
         FROM core.monitor_report_request q
         JOIN core.org_relationship r ON r.id = q.relationship_id
        WHERE q.withdrawn_at IS NULL AND r.state = '${RELATIONSHIP_STATE.ACTIVE}'
        ORDER BY q.id`,
    );
    return rows.map((row) => ({
      requestId: row.id,
      monitorOrganizationId: row.organization_id,
      clientOrganizationId: row.client_organization_id,
      dueDate: { date: row.due_date, timezone: row.due_date_tz },
      relationshipExpiresOn:
        row.expires_on === null || row.expires_on_tz === null ? null : { date: row.expires_on, timezone: row.expires_on_tz },
    }));
  }
}
