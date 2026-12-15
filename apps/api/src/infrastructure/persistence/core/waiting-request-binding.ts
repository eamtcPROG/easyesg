import type { QueryRunner } from 'typeorm';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { writeOutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import { changeOfRelationship } from '@api/modules/core/monitor/domain/request-change';
import { monitoringChangedEvent } from './monitoring-changed-event';

/**
 * The statement that binds a monitor's waiting requests to the organization bound to the transaction (task 245.1;
 * FR-215 behaviour 3; `architecture.md` §12.5.6's task-245 row (2), (10)). Read by the two writes that can make an
 * organization what a request waits for — its founding and a rename of it — so the two cannot disagree on the rule.
 *
 * `$1` is the organization's name folded (`organizationNameKey`). Which requests are this organization's is the policy's
 * half — `org_relationship_waiting_select` admits only a waiting row addressed to one of its active Organization
 * Administrators — and this statement adds the name, and one request per monitor: where a monitor has two waiting
 * requests that would both bind (two administrators' addresses), the first binds and the other keeps waiting, since one
 * monitor holds one open relationship per client (`org_relationship_open_key`). A monitor already holding an open
 * relationship with the organization binds nothing, and its request keeps waiting (row (2)). Each request bound is
 * announced by `announceBoundRequests`, on the same transaction.
 */
export const BIND_WAITING_REQUESTS = `
  WITH bound AS (SELECT NULLIF(current_setting('app.current_org', true), '')::uuid AS id),
  candidate AS (
    SELECT DISTINCT ON (r.organization_id) r.id
      FROM core.org_relationship r, bound
     WHERE r.related_organization_id IS NULL
       AND r.state = 'pending'
       AND r.kind = 'peer'
       AND r.organization_type = 'monitor'
       AND r.invited_name_key = $1
       AND NOT EXISTS (
             SELECT 1 FROM core.org_relationship o
              WHERE o.organization_id = r.organization_id
                AND o.related_organization_id = bound.id
                AND o.kind = r.kind
                AND o.state IN ('pending', 'active'))
     ORDER BY r.organization_id, r.created_at, r.id
  )
  UPDATE core.org_relationship r
     SET related_organization_id = bound.id,
         client_name = (SELECT name FROM core.organization WHERE id = bound.id),
         updated_at = now()
    FROM candidate, bound
   WHERE r.id = candidate.id
  RETURNING r.id, r.organization_id AS monitor_organization_id, r.related_organization_id AS client_organization_id`;

/** A request the statement bound: the relationship, the monitor that asked and the organization it now names. */
export interface BoundWaitingRequest {
  readonly id: string;
  readonly monitor_organization_id: string;
  readonly client_organization_id: string;
}

/**
 * Tells each bound request's company, as an access request is told when it names a company at once (task 251.1; FR-215
 * AC-3; FR-228 behaviour 2): `monitor.monitoring_changed` on the binding's own transaction, so the company's
 * Organization Administrators learn a monitor is waiting for their answer the moment the request reaches them.
 */
export async function announceBoundRequests(runner: QueryRunner, bound: readonly BoundWaitingRequest[]): Promise<void> {
  for (const request of bound) {
    await writeOutboxEvent(
      runner,
      monitoringChangedEvent(
        changeOfRelationship({
          notice: MONITORING_NOTICE.ACCESS_REQUESTED,
          relationshipId: request.id,
          monitorOrganizationId: request.monitor_organization_id,
          clientOrganizationId: request.client_organization_id,
        }),
      ),
    );
  }
}
