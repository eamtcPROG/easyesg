import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { RELATIONSHIP_NOTICE } from '@api/contracts/advisor-relationship-notice';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { writeOutboxEventOnce } from '@api/infrastructure/outbox/outbox-writer';
import { RELATIONSHIP_CHANGED } from '@api/modules/core/advisor/constants/advisor.constants';
import { isToldOfExpiry } from '@api/modules/core/advisor/domain/relationship-notice';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { MONITORING_CHANGED } from '@api/modules/core/monitor/constants/monitor.constants';
import { changeOfRelationship } from '@api/modules/core/monitor/domain/request-change';
import { ORGANIZATION_TYPE, ORG_RELATIONSHIP_KIND } from '@api/modules/core/organization/models/organization.model';
import type {
  DueExpiringNotice,
  ExpiringRelationship,
  RelationshipExpiryDirectory,
} from '@api/modules/core/advisor/interfaces/relationship-expiry-directory.interface';
import { CORE_DATA_SOURCE } from '../data-source';
import { returnedRows } from '../returned-rows';
import { monitoringChangedEvent } from './monitoring-changed-event';
import { relationshipChangedEvent } from './relationship-changed-event';

/**
 * `RELATIONSHIP_EXPIRY_DIRECTORY` on the worker, as `esg_worker`, with **no organization bound** (task 116.3).
 *
 * **Not a `TenantRepository`, and on purpose** — one of the tenancy exceptions `apps/api/CLAUDE.md` lists, in
 * `FactorSetUsersRepository`'s shape: `org_relationship_worker_directory_select` and `org_relationship_worker_expire`
 * hold only while nothing is bound, so inside a `TENANT_WORK` unit this would see one organization's rows and expire
 * the rest never. The update policy admits an `active` row with an expiry, moved to `expired`, and nothing else — so
 * nothing written here can end a relationship any other way.
 *
 * **Its announcements are keyed, `writeOutboxEventOnce`** (task 121.1): an expiry by its relationship, which expires
 * once, and an expiring notice by its relationship, last day and lead time — so the night's job, retried or run by a
 * second replica, writes each once. **A monitor's expiry is announced too, in its own event** (task 251.1; FR-228
 * behaviour 2): FR-228's notice to both sides, keyed by its relationship as the advisor's is, and each lead time before
 * it keyed as the advisor's expiring notice is (FR-219 behaviour 6; §12.5.6's task-251 row (2)).
 */
@Injectable()
export class RelationshipExpiryDirectoryRepository implements RelationshipExpiryDirectory {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async activeWithExpiry(): Promise<readonly ExpiringRelationship[]> {
    const rows = await this.dataSource.query<
      {
        id: string;
        organization_type: string;
        organization_id: string;
        related_organization_id: string;
        expires_on: string;
        expires_on_tz: string;
      }[]
    >(
      // An advisor's and a monitor's (task 246.1); an active row always names its client, a waiting one being pending.
      `SELECT r.id, r.organization_type, r.organization_id, r.related_organization_id,
              r.expires_on::text AS expires_on, r.expires_on_tz
         FROM core.org_relationship r
        WHERE r.state = '${RELATIONSHIP_STATE.ACTIVE}' AND r.expires_on IS NOT NULL
          AND r.kind = '${ORG_RELATIONSHIP_KIND.PEER}'
          AND r.organization_type IN ('${ORGANIZATION_TYPE.ADVISOR}', '${ORGANIZATION_TYPE.MONITOR}')
          AND r.related_organization_id IS NOT NULL
        ORDER BY r.id`,
    );
    return rows.map((row) => ({
      id: row.id,
      organizationType: row.organization_type,
      firmOrganizationId: row.organization_id,
      clientOrganizationId: row.related_organization_id,
      expiresOn: { date: row.expires_on, timezone: row.expires_on_tz },
    }));
  }

  expire(due: readonly ExpiringRelationship[]): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const runner = manager.queryRunner;
      if (runner === undefined) throw new Error('A transaction ran with no query runner');
      const moved = new Set(
        returnedRows<{ id: string }>(
          await runner.query(
            `UPDATE core.org_relationship r SET state = '${RELATIONSHIP_STATE.EXPIRED}', state_changed_at = now(), updated_at = now()
              WHERE r.id = ANY($1::uuid[]) AND r.state = '${RELATIONSHIP_STATE.ACTIVE}'
              RETURNING r.id`,
            [due.map((relationship) => relationship.id)],
          ),
        ).map((row) => row.id),
      );
      for (const relationship of due.filter((row) => moved.has(row.id) && isToldOfExpiry(row))) {
        await writeOutboxEventOnce(runner, {
          ...relationshipChangedEvent({
            relationshipId: relationship.id,
            firmOrganizationId: relationship.firmOrganizationId,
            clientOrganizationId: relationship.clientOrganizationId,
            notice: RELATIONSHIP_NOTICE.EXPIRED,
            expiresOn: relationship.expiresOn,
            daysRemaining: 0,
          }),
          idempotencyKey: `${RELATIONSHIP_CHANGED}/${relationship.id}/${RELATIONSHIP_NOTICE.EXPIRED}`,
        });
      }
      for (const relationship of due.filter(
        (row) => moved.has(row.id) && row.organizationType === ORGANIZATION_TYPE.MONITOR,
      )) {
        await writeOutboxEventOnce(runner, {
          ...monitoringChangedEvent(
            changeOfRelationship({
              notice: MONITORING_NOTICE.EXPIRED,
              relationshipId: relationship.id,
              monitorOrganizationId: relationship.firmOrganizationId,
              clientOrganizationId: relationship.clientOrganizationId,
            }),
          ),
          idempotencyKey: `${MONITORING_CHANGED}/${relationship.id}/${MONITORING_NOTICE.EXPIRED}`,
        });
      }
      return moved.size;
    });
  }

  announceExpiring(due: readonly DueExpiringNotice[]): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const runner = manager.queryRunner;
      if (runner === undefined) throw new Error('A transaction ran with no query runner');
      let written = 0;
      for (const { relationship, daysRemaining } of due) {
        const wrote = await writeOutboxEventOnce(runner, isToldOfExpiry(relationship) ? {
          ...relationshipChangedEvent({
            relationshipId: relationship.id,
            firmOrganizationId: relationship.firmOrganizationId,
            clientOrganizationId: relationship.clientOrganizationId,
            notice: RELATIONSHIP_NOTICE.EXPIRING,
            expiresOn: relationship.expiresOn,
            daysRemaining,
          }),
          idempotencyKey: `${RELATIONSHIP_CHANGED}/${relationship.id}/${RELATIONSHIP_NOTICE.EXPIRING}/${relationship.expiresOn.date}/${daysRemaining}`,
        } : {
          ...monitoringChangedEvent(
            changeOfRelationship({
              notice: MONITORING_NOTICE.EXPIRING,
              relationshipId: relationship.id,
              monitorOrganizationId: relationship.firmOrganizationId,
              clientOrganizationId: relationship.clientOrganizationId,
              daysRemaining,
            }),
          ),
          idempotencyKey: `${MONITORING_CHANGED}/${relationship.id}/${MONITORING_NOTICE.EXPIRING}/${relationship.expiresOn.date}/${daysRemaining}`,
        });
        if (wrote) written += 1;
      }
      return written;
    });
  }
}
