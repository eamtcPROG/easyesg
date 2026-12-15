import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import type {
  SupportAccessLogReader,
  SupportAccessLogRequestRecord,
  SupportAccessLogRows,
} from '@api/modules/platform/support-access/interfaces/support-access-log-reader.interface';
import {
  ACQUISITION_PURPOSE,
  SUPPORT_ACCESS_ENTRY_KIND,
} from '@api/modules/platform/support-access/models/support-access-log.model';
import { AdminReadOnly } from '../admin-readonly';
import {
  REQUEST_KINDS,
  accessesFor,
  decisionsFor,
  toRequestRecord,
  type RequestRow,
  type Run,
} from './support-access.queries';

/**
 * A-07's log (task 67.9; UC-86, FR-79) — through `esg_admin_ro`, logged first.
 *
 * **Why the `BYPASSRLS` role**: the log crosses every organization, and a request row is visible to `esg_app`
 * only with its own organization bound. So reading A-07's log leaves an acquisition in the very log it reads,
 * which is the honest consequence of reading something only a bypass can — A-08's reason, once more.
 *
 * **Names come from three tables the role reads**: the organization's from `core.organization`, the
 * requester's and a platform ender's from `identity.admin_account (id, email)`, and a deciding member's from
 * `identity.account` — since task 238 also the requester of a grant given with a support request, who is a member.
 * **Acquisitions are never selected** — they are the log of reading, not of support access, and A-07 lists requests.
 */
@Injectable()
export class SupportAccessLogReaderRepository implements SupportAccessLogReader {
  constructor(private readonly adminReadOnly: AdminReadOnly) {}

  list(read: {
    readonly requesterId: string;
    readonly take: number;
    readonly skip: number;
  }): Promise<SupportAccessLogRows> {
    return this.acquired(read.requesterId, async (run) => {
      const [counted] = (await run(
        `SELECT count(*)::int AS total FROM audit.support_access_log WHERE entry_kind = ANY($1::text[])`,
        [REQUEST_KINDS],
      )) as { total: number }[];
      const requests = await requestsWhere(run, {
        where: 'l.entry_kind = ANY($1::text[]) ORDER BY l.occurred_at DESC, l.id DESC LIMIT $2 OFFSET $3',
        parameters: [REQUEST_KINDS, read.take, read.skip],
      });
      return { ...(await withRows(run, requests)), total: counted.total };
    });
  }

  grantsWithRequests(read: { readonly requesterId: string; readonly since: Date }): Promise<SupportAccessLogRows> {
    return this.acquired(read.requesterId, async (run) => {
      const requests = await requestsWhere(run, {
        where: 'l.entry_kind = $1 AND l.occurred_at >= $2 ORDER BY l.occurred_at DESC, l.id DESC',
        parameters: [SUPPORT_ACCESS_ENTRY_KIND.REPORT_GRANT, read.since],
      });
      return { ...(await withRows(run, requests)), total: requests.length };
    });
  }

  private acquired(
    requesterId: string,
    work: (run: Run) => Promise<SupportAccessLogRows>,
  ): Promise<SupportAccessLogRows> {
    return this.adminReadOnly.acquire(
      { requesterId, purpose: ACQUISITION_PURPOSE.SUPPORT_ACCESS_LOG, organizationId: null },
      (runner: QueryRunner) => work((sql, parameters) => runner.query(sql, parameters as unknown[])),
    );
  }
}

/**
 * Both kinds of request (task 238): an operator's, whose requester is an admin account, and a grant given with a support
 * request, whose requester is the member who gave it. `esg_admin_ro` reads neither the request's recorded report nor its
 * entity, so the console names the report by id alone. `where` carries its own order and window.
 */
const requestsWhere = async (
  run: Run,
  query: { readonly where: string; readonly parameters: readonly unknown[] },
): Promise<SupportAccessLogRequestRecord[]> => {
  const rows = (await run(
    `SELECT l.id, l.entry_kind, l.organization_id, organization.name AS organization_name,
            l.requester_id, coalesce(operator.email, member.email) AS requester_email,
            l.ticket_reference, l.reason, l.report_id,
            NULL::text AS report_entity_name, NULL::int AS report_fiscal_year, l.occurred_at
       FROM audit.support_access_log l
       LEFT JOIN core.organization organization ON organization.id = l.organization_id
       LEFT JOIN identity.admin_account operator ON l.entry_kind = 'request' AND operator.id = l.requester_id
       LEFT JOIN identity.account member ON l.entry_kind = 'report_grant' AND member.id = l.requester_id
      WHERE ${query.where}`,
    [...query.parameters],
  )) as (RequestRow & { organization_name: string | null })[];
  return rows.map((row) => ({ ...toRequestRecord(row), organizationName: row.organization_name }));
};

/** The rows answering those requests, and every read made under them. */
const withRows = async (
  run: Run,
  requests: readonly SupportAccessLogRequestRecord[],
): Promise<Omit<SupportAccessLogRows, 'total'>> => {
  const ids = requests.map((request) => request.id);
  return { requests, decisions: await decisionsFor(run, ids), accesses: await accessesFor(run, ids) };
};
