import { SUPPORT_ACCESS_ENTRY_KIND } from '@api/modules/platform/support-access/models/support-access-log.model';
import type { SupportAccessReadPurpose } from '@api/modules/platform/support-access/models/support-access-log.model';
import type { SupportAccessAccessRecord } from '@api/modules/platform/support-access/models/support-access-request.model';
import {
  SUPPORT_ACCESS_ORIGIN,
  type SupportAccessActorRealm,
  type SupportAccessDecisionKind,
  type SupportAccessDecisionRecord,
  type SupportAccessHistory,
  type SupportAccessRequestRecord,
} from '@api/modules/platform/support-access/models/support-access-request.model';

/**
 * `audit.support_access_log`'s grant half, as SQL (task 67.9) — shared by the three stores that read or write
 * it, each on a connection of its own kind: the tenant request's, a platform connection bound to one
 * organization, and `esg_admin_ro`'s. **The queries are the same whichever connection runs them**, and what
 * differs is what the connection's policies let it see — which is the point of keeping them in one place.
 */

/** Runs one statement on whichever connection the caller holds. */
export type Run = (sql: string, parameters?: unknown[]) => Promise<unknown>;

export interface RequestRow {
  id: string;
  entry_kind: string;
  organization_id: string;
  requester_id: string;
  requester_email: string | null;
  ticket_reference: string;
  reason: string | null;
  report_id: string | null;
  report_entity_name: string | null;
  report_fiscal_year: number | null;
  occurred_at: Date;
}

/**
 * The two kinds of row a request is (task 238): an operator's `request`, and a `report_grant` an Organization
 * Administrator gave with a support request, which is its own request.
 */
export const REQUEST_KINDS = [SUPPORT_ACCESS_ENTRY_KIND.REQUEST, SUPPORT_ACCESS_ENTRY_KIND.REPORT_GRANT];

interface DecisionRow {
  request_id: string;
  entry_kind: SupportAccessDecisionKind;
  actor_id: string;
  actor_realm: SupportAccessActorRealm;
  actor_email: string | null;
  occurred_at: Date;
}

/**
 * A request row with its requester's address. **An operator's requester is an admin account**, so the address comes
 * from `identity.admin_account`, which is what the organization's banner names; **a grant given with a support request
 * names the member who gave it** (task 238), from `identity.account`, and the report as the request recorded it when
 * sent — entity and year — joined by its reference. Run only on `esg_app`'s bound connections, which read both.
 */
export const REQUEST_SELECT = `
  SELECT l.id, l.entry_kind, l.organization_id, l.requester_id,
         coalesce(operator.email, member.email) AS requester_email,
         l.ticket_reference, l.reason, l.report_id,
         sent.report_entity_name, sent.report_fiscal_year, l.occurred_at
    FROM audit.support_access_log l
    LEFT JOIN identity.admin_account operator ON l.entry_kind = 'request' AND operator.id = l.requester_id
    LEFT JOIN identity.account member ON l.entry_kind = 'report_grant' AND member.id = l.requester_id
    LEFT JOIN identity.support_request sent
           ON l.entry_kind = 'report_grant' AND sent.reference = l.ticket_reference`;

export const toRequestRecord = (row: RequestRow): SupportAccessRequestRecord => ({
  id: row.id,
  origin:
    row.entry_kind === SUPPORT_ACCESS_ENTRY_KIND.REPORT_GRANT
      ? SUPPORT_ACCESS_ORIGIN.SUPPORT_REQUEST
      : SUPPORT_ACCESS_ORIGIN.OPERATOR_REQUEST,
  organizationId: row.organization_id,
  requesterId: row.requester_id,
  requesterEmail: row.requester_email,
  ticketReference: row.ticket_reference,
  reason: row.reason,
  report:
    row.report_id === null
      ? null
      : { id: row.report_id, entityName: row.report_entity_name, fiscalYear: row.report_fiscal_year },
  requestedAt: row.occurred_at,
});

const DECISION_KINDS = [
  SUPPORT_ACCESS_ENTRY_KIND.GRANT,
  SUPPORT_ACCESS_ENTRY_KIND.DECLINE,
  SUPPORT_ACCESS_ENTRY_KIND.END,
];

/**
 * The grant, decline and end rows against the given requests, oldest first. **Each actor's address comes
 * from its own realm's table** — a tenant account for the organization's decisions, an admin account for a
 * platform end — and is `null` where the connection's policies do not let it read that table's row.
 */
export const decisionsFor = async (
  run: Run,
  requestIds: readonly string[],
): Promise<SupportAccessDecisionRecord[]> => {
  if (requestIds.length === 0) return [];
  const rows = (await run(
    `SELECT l.request_id, l.entry_kind, l.actor_id, l.actor_realm,
            coalesce(member.email, operator.email) AS actor_email, l.occurred_at
       FROM audit.support_access_log l
       LEFT JOIN identity.account member
              ON l.actor_realm = 'organization' AND member.id = l.actor_id
       LEFT JOIN identity.admin_account operator
              ON l.actor_realm = 'platform' AND operator.id = l.actor_id
      WHERE l.entry_kind = ANY($1::text[]) AND l.request_id = ANY($2::uuid[])
      ORDER BY l.occurred_at, l.id`,
    [DECISION_KINDS, requestIds],
  )) as DecisionRow[];

  return rows.map((row) => ({
    requestId: row.request_id,
    kind: row.entry_kind,
    actorId: row.actor_id,
    actorRealm: row.actor_realm,
    actorEmail: row.actor_email,
    occurredAt: row.occurred_at,
  }));
};

/**
 * Every read made under the given requests, oldest first, each naming the operator who made it — an access row's
 * requester is its reader (task 238: any support operator may read under a grant given with a request). Read by A-07's
 * log on `esg_admin_ro`, and by S-16's list on the organization's own connection, whose policy shows it its accesses.
 */
export const accessesFor = async (run: Run, requestIds: readonly string[]): Promise<SupportAccessAccessRecord[]> => {
  if (requestIds.length === 0) return [];
  const rows = (await run(
    `SELECT l.request_id, operator.email AS operator_email, l.purpose, l.subject, l.occurred_at
       FROM audit.support_access_log l
       LEFT JOIN identity.admin_account operator ON operator.id = l.requester_id
      WHERE l.entry_kind = $1 AND l.request_id = ANY($2::uuid[])
      ORDER BY l.occurred_at, l.id`,
    [SUPPORT_ACCESS_ENTRY_KIND.ACCESS, requestIds],
  )) as {
    request_id: string;
    operator_email: string | null;
    purpose: SupportAccessReadPurpose;
    subject: string | null;
    occurred_at: Date;
  }[];
  return rows.map((row) => ({
    requestId: row.request_id,
    operatorEmail: row.operator_email,
    purpose: row.purpose,
    subject: row.subject,
    occurredAt: row.occurred_at,
  }));
};

/** Requests matching `where` (parameters from `$2`), with the rows answering them. */
export const historyWhere = async (
  run: Run,
  where: string,
  parameters: readonly unknown[],
): Promise<SupportAccessHistory> => {
  const rows = (await run(
    `${REQUEST_SELECT} WHERE l.entry_kind = ANY($1::text[]) AND ${where} ORDER BY l.occurred_at DESC, l.id DESC`,
    [REQUEST_KINDS, ...parameters],
  )) as RequestRow[];
  const requests = rows.map(toRequestRecord);
  return { requests, decisions: await decisionsFor(run, requests.map((request) => request.id)) };
};

/** One request by id, with its rows; `null` where the connection sees no such request. */
export const requestHistory = async (
  run: Run,
  requestId: string,
): Promise<SupportAccessHistory | null> => {
  const history = await historyWhere(run, 'l.id = $2', [requestId]);
  return history.requests.length === 0 ? null : history;
};

/**
 * One row of the log. **Every column the row kinds use, positionally, so the three writers cannot disagree
 * about which is which** — the migration's shape check is the database's copy of which kind carries what.
 */
export interface SupportAccessLogRow {
  readonly id: string;
  readonly at: Date;
  readonly kind: (typeof SUPPORT_ACCESS_ENTRY_KIND)[keyof typeof SUPPORT_ACCESS_ENTRY_KIND];
  readonly requestId: string | null;
  readonly requesterId: string;
  readonly organizationId: string;
  readonly actorId: string | null;
  readonly actorRealm: SupportAccessActorRealm | null;
  readonly ticketReference: string | null;
  readonly reason: string | null;
  readonly purpose: SupportAccessReadPurpose | null;
  readonly subject: string | null;
  /** The report a `report_grant` opens (task 238); `null` on every other kind. */
  readonly reportId?: string | null;
}

export const insertLogRow = async (run: Run, row: SupportAccessLogRow): Promise<void> => {
  await run(
    `INSERT INTO audit.support_access_log
       (id, occurred_at, entry_kind, request_id, requester_id, organization_id,
        actor_id, actor_realm, ticket_reference, reason, purpose, subject, report_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      row.id,
      row.at,
      row.kind,
      row.requestId,
      row.requesterId,
      row.organizationId,
      row.actorId,
      row.actorRealm,
      row.ticketReference,
      row.reason,
      row.purpose,
      row.subject,
      row.reportId ?? null,
    ],
  );
};
