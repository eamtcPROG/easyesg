import { Injectable } from '@nestjs/common';
import {
  meteringEventKey,
  type MeteredOrganizationAction,
  type MeteredReportAction,
  type MeteringStream,
} from '@api/contracts/metering.port';
import { TenantRepository } from '../tenant-repository';

/** The advisory lock's namespace, so a metering key never shares a lock with another kind's. */
export const METERING_LOCK_NAMESPACE = 'metering-event';

/**
 * `METERING_STREAM` — one statement on the caller's own transaction (tasks 62.1, 62.4; §12.5.6's task-62 row (4)).
 *
 * A `TenantRepository` for its runner: the event commits with the action or not at all, on the request's transaction
 * or inside the worker's `TENANT_WORK`, and with neither it throws rather than write on a second one.
 *
 * **De-duplicated under a lock on the key.** The lock is transaction-scoped (`holdSeatLock`'s reason: PgBouncer's
 * transaction pooling) and taken before the check, so of two transactions recording one key the second waits, then
 * sees the first's row and appends nothing. A hashed key's collision only makes two keys wait on each other for one
 * transaction. Without the lock, both would read no event under read committed, and both would append.
 *
 * **The segment is read in the same statement** (row (2)): the organization and scope from the report, the legal form
 * from its period's entity, the interface locale from the actor's account. The report is read under row security, so a
 * report the transaction cannot see — another organization's, or one deleted — appends nothing. No `RETURNING`: the
 * caller has nothing to do with the id.
 */
@Injectable()
export class MeteringStreamRepository extends TenantRepository<never> implements MeteringStream {
  protected readonly entity = 'audit.metering_event' as never;

  async record(event: MeteredReportAction): Promise<void> {
    const eventKey = await this.lockKeyOf(event);
    await this.runner.query(
      `INSERT INTO audit.metering_event
         (organization_id, action, quantity, event_key, report_id, interface_locale, legal_form, report_scope,
          export_format, module_key, rule_key)
       SELECT report.organization_id, $2, $6, $1, report.id,
              (SELECT account.locale FROM identity.account account WHERE account.id = $4::uuid),
              entity.legal_form, report.scope, $5::text, $7::text, $8::text
         FROM core.report report
         JOIN core.reporting_period period ON period.id = report.reporting_period_id
         JOIN core.reporting_entity entity ON entity.id = period.reporting_entity_id
        WHERE report.id = $3
          AND NOT EXISTS (SELECT 1 FROM audit.metering_event metered WHERE metered.event_key = $1)`,
      [
        eventKey,
        event.action,
        event.reportId,
        event.actorId,
        event.exportFormat ?? null,
        event.quantity ?? 1,
        event.moduleKey ?? null,
        event.ruleKey ?? null,
      ],
    );
  }

  /**
   * The bound organization's own row, read under its policy, so an unbound transaction appends nothing; the legal form
   * is its first entity's, by creation, the one the register lists.
   */
  async recordForOrganization(event: MeteredOrganizationAction): Promise<void> {
    const eventKey = await this.lockKeyOf(event);
    await this.runner.query(
      `INSERT INTO audit.metering_event
         (organization_id, action, quantity, event_key, interface_locale, legal_form, module_key, rule_key)
       SELECT organization.id, $2, $4, $1,
              (SELECT account.locale FROM identity.account account WHERE account.id = $3::uuid),
              (SELECT entity.legal_form FROM core.reporting_entity entity
                WHERE entity.organization_id = organization.id ORDER BY entity.created_at, entity.id LIMIT 1),
              $5::text, $6::text
         FROM core.organization organization
        WHERE organization.id = NULLIF(current_setting('app.current_org', true), '')::uuid
          AND NOT EXISTS (SELECT 1 FROM audit.metering_event metered WHERE metered.event_key = $1)`,
      [eventKey, event.action, event.actorId, event.quantity ?? 1, event.moduleKey ?? null, event.ruleKey ?? null],
    );
  }

  /** Takes the key's lock, held to commit, and answers the key. */
  private async lockKeyOf(event: MeteredOrganizationAction): Promise<string> {
    const eventKey = meteringEventKey(event);
    await this.runner.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
      `${METERING_LOCK_NAMESPACE}:${eventKey}`,
    ]);
    return eventKey;
  }
}
