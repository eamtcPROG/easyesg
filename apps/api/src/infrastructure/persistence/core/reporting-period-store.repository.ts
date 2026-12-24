import { Injectable } from '@nestjs/common';
import type { LegalDate } from '@api/contracts/types/time';
import {
  REPORT_STATUS,
  type ReportScope,
  type ReportStatus,
} from '@api/modules/core/disclosure/models/report.model';
import { RECORD_ANSWERED_ELEMENTS } from '@api/modules/core/disclosure/models/b1-element.model';
import type { EntityStatus } from '@api/modules/core/entity/models/reporting-entity.model';
import type { EntitySnapshotRefresh } from '@api/modules/core/period/interfaces/entity-snapshot-refresh.interface';
import type { ReportingPeriodStore } from '@api/modules/core/period/interfaces/reporting-period-store.interface';
import {
  PeriodFiscalYearTakenError,
  PeriodLockedError,
  PeriodOverlapsError,
} from '@api/modules/core/period/errors/period.errors';
import type {
  NewReportingPeriod,
  PeriodReopening,
  ReportingPeriod,
  ReportingPeriodPatch,
} from '@api/modules/core/period/models/reporting-period.model';
import { returnedRows } from '../returned-rows';
import { SQL_STATE, hasSqlState, violatesUniqueIndex } from '../sql-state';
import { TenantRepository } from '../tenant-repository';
import { lastActivityOf } from './report-last-activity';
import { readyToFileOf } from './report-readiness';
import { validationSummaryOf, type ValidationSummaryColumn } from './report-validation-summary';

interface PeriodRow {
  id: string;
  reporting_entity_id: string;
  fiscal_year: number;
  period_start: string;
  period_start_tz: string;
  period_end: string;
  period_end_tz: string;
  due_date: string | null;
  due_date_tz: string | null;
  template_version: string;
  taxonomy_version: string;
  prior_period_id: string | null;
  entity_snapshot_id: string | null;
  locked_at: Date | null;
  locked_by: string | null;
  locked_rule_set_revision: number | null;
  created_at: Date;
  updated_at: Date;
  // The joins (task 32.4). The entity's name completes a reference the row already carries; the
  // report is a LEFT JOIN because a period may legitimately have none — since task 31.3 a report is
  // an explicit creation, and *not started* is FR-23's most important answer rather than an absence.
  entity_name: string;
  entity_status: EntityStatus;
  report_id: string | null;
  report_status: ReportStatus | null;
  report_scope: ReportScope | null;
  report_taxonomy_version: string | null;
  report_last_activity_at: Date | null;
  report_ready_to_file: boolean;
  report_filed: boolean;
  report_validation_summary: ValidationSummaryColumn | null;
}

/**
 * What a relink needs, and **named for that rather than being a second copy of the projection**.
 *
 * `PERIOD_COLUMNS` spans three tables since task 32.4, and a `RETURNING` clause can only name the
 * row being written — so the two writes that relink afterwards return this instead. It is not the
 * pair `report-store.repository.ts` warns about: that hazard is two lists trying to be the same
 * projection, and this one is trying to be the four facts `relinkOwn` and `relinkSuccessor` read.
 * Adding a column to the projection has no reason to touch it.
 */
interface RelinkRow {
  id: string;
  reporting_entity_id: string;
  period_start: string;
  period_end: string;
}

interface ReopeningRow {
  id: string;
  locked_at: Date;
  reopened_at: Date;
  reopened_by: string | null;
  reason: string;
}

/**
 * **`::text` on every date column, deliberately.** The driver maps `date` to a JavaScript `Date`,
 * which is an instant — so `2026-12-31` in a zone behind UTC comes back as the 30th, which is the
 * precise failure NFR-34 exists to prevent, reintroduced at the boundary that was supposed to
 * uphold it. Selecting the text keeps the calendar day a calendar day the whole way out.
 */
const PERIOD_COLUMNS = `p.id, p.reporting_entity_id, p.fiscal_year,
        p.period_start::text  AS period_start, p.period_start_tz,
        p.period_end::text    AS period_end,   p.period_end_tz,
        p.due_date::text      AS due_date,     p.due_date_tz,
        p.template_version, p.taxonomy_version, p.prior_period_id, p.entity_snapshot_id,
        p.locked_at, p.locked_by, p.locked_rule_set_revision, p.created_at, p.updated_at,
        e.name AS entity_name, e.status AS entity_status, r.id AS report_id, r.status AS report_status,
        r.scope AS report_scope, r.taxonomy_version AS report_taxonomy_version,
        (r.id IS NOT NULL AND ${readyToFileOf('r')}) AS report_ready_to_file,
        (r.filed_on IS NOT NULL) AS report_filed,
        ${validationSummaryOf('r')} AS report_validation_summary,
        ${lastActivityOf('r')} AS report_last_activity_at`;

/**
 * **Every read joins the same two tables, so there is one shape** — `report-store.repository.ts`'s
 * rule, and the reason is the same one level down: a list that named the entity and a record that
 * did not would let S-14 and FR-23's overview read one period differently.
 *
 * The report join is `LEFT`, and it multiplies nothing: `report_period_unique` admits at most one
 * report per period, which is the constraint that lets `report` be an object rather than a list.
 * Both tables are RLS-scoped, so the join raises no tenancy question.
 */
const PERIOD_FROM = `FROM core.reporting_period p
         JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
    LEFT JOIN core.report r ON r.reporting_period_id = p.id`;

/** What the two relinking writes return. See `RelinkRow`. */
const RELINK_COLUMNS = `id, reporting_entity_id,
        period_start::text AS period_start, period_end::text AS period_end`;

const toPeriod = (row: PeriodRow): ReportingPeriod => ({
  id: row.id,
  reportingEntityId: row.reporting_entity_id,
  fiscalYear: row.fiscal_year,
  periodStart: { date: row.period_start, timezone: row.period_start_tz },
  periodEnd: { date: row.period_end, timezone: row.period_end_tz },
  dueDate:
    row.due_date !== null && row.due_date_tz !== null
      ? { date: row.due_date, timezone: row.due_date_tz }
      : null,
  templateVersion: row.template_version,
  taxonomyVersion: row.taxonomy_version,
  priorPeriodId: row.prior_period_id,
  entitySnapshotId: row.entity_snapshot_id,
  lockedAt: row.locked_at,
  lockedBy: row.locked_by,
  lockedRuleSetRevision: row.locked_rule_set_revision,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  entityName: row.entity_name,
  entityStatus: row.entity_status,
  // Every column or none — the LEFT JOIN answers its nulls together, and reading `id` alone would
  // make a half-joined report representable in the one place the model says it is not.
  report:
    row.report_id !== null &&
    row.report_status !== null &&
    row.report_scope !== null &&
    row.report_taxonomy_version !== null &&
    row.report_last_activity_at !== null
      ? {
          id: row.report_id,
          status: row.report_status,
          scope: row.report_scope,
          taxonomyVersion: row.report_taxonomy_version,
          readyToFile: row.report_ready_to_file,
          filed: row.report_filed,
          validation: row.report_validation_summary,
          lastActivityAt: row.report_last_activity_at,
        }
      : null,
});

/** The columns a patch may name. The two version pins are absent by construction — see the model. */
const PATCHABLE = {
  fiscalYear: 'fiscal_year',
  periodStart: 'period_start',
  periodEnd: 'period_end',
  dueDate: 'due_date',
} as const satisfies Record<keyof ReportingPeriodPatch, string>;

/**
 * The snapshot's document, as one SQL expression over `core.reporting_entity e`: the row, its sites and its consolidation
 * members, each collection ordered by name so the sites' positions — B1's ordinals — are stable (§12.5.6's task-91.2
 * row). **One copy for the two writers**, period open and the entity's save (task 180.2), so the two cannot take
 * different pictures of the same entity.
 */
const SNAPSHOT_PAYLOAD = `to_jsonb(e) || jsonb_build_object(
    'sites', COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.name, s.id)
                         FROM core.site s
                        WHERE s.reporting_entity_id = e.id), '[]'::jsonb),
    'consolidation_members',
      COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.name, m.id)
                  FROM core.consolidation_member m
                 WHERE m.reporting_entity_id = e.id), '[]'::jsonb))`;

/**
 * Mirrors the constraint task 186's migration adds, which stays literal there because a migration is frozen history —
 * two copies changed together by hand, `ACCOUNT_EMAIL_UNIQUE_INDEX`'s arrangement.
 */
const FISCAL_YEAR_UNIQUE = 'reporting_period_fiscal_year_unique';

/**
 * The three SQLSTATEs this table answers with a domain error, translated the same way for every write.
 *
 * `23P01` is PostgreSQL's own `exclusion_violation`, raised by the no-overlap constraint, and `23505` its
 * `unique_violation`, raised by the one-period-per-year key — read by the constraint's name, since the SQLSTATE alone
 * would also cover the composite foreign-key target. `45001` is ours: class 45 is left to applications by the
 * standard, and the lock trigger raises it so this refusal is distinguishable from every other plpgsql error in the
 * schema — `raise_exception` (P0001) would have made them all look alike.
 *
 * **The lock and the year are re-raised from the database even though the use case checks both first**, and that is
 * not redundancy: the application check produces the message and its order, and this is what a caller meets when the
 * period was locked, or the year taken, between the read and the write.
 */
const translate = (error: unknown): never => {
  if (hasSqlState(error, SQL_STATE.EXCLUSION_VIOLATION)) throw new PeriodOverlapsError();
  if (violatesUniqueIndex({ error, index: FISCAL_YEAR_UNIQUE })) throw new PeriodFiscalYearTakenError();
  if (hasSqlState(error, SQL_STATE.LOCKED)) throw new PeriodLockedError();
  throw error;
};

@Injectable()
export class ReportingPeriodStoreRepository
  extends TenantRepository<never>
  implements ReportingPeriodStore, EntitySnapshotRefresh
{
  protected readonly entity = 'core.reporting_period' as never;

  /** §7.6's expression, so the inserts supply exactly what the policies check. */
  private readonly boundOrganization = `NULLIF(current_setting('app.current_org', true), '')::uuid`;

  /**
   * S-14's list, and FR-23's (task 32.4).
   *
   * **Omitting the entity narrows to nothing and that is the whole widening**: RLS already scopes
   * the statement to `app.current_org`, so *every period this caller may see* is exactly the bound
   * organization's — the filter is a screen's question, never the tenancy.
   *
   * The order is unchanged and stays the store's: newest first. FR-23's overview wants soonest
   * deadline first, which is a rule over the data rather than a property of it, so it is applied
   * where the other presentation rules are.
   */
  async listPeriods(input: { reportingEntityId?: string }): Promise<ReportingPeriod[]> {
    const scoped = input.reportingEntityId !== undefined;
    const rows = await this.manager.query<PeriodRow[]>(
      `SELECT ${PERIOD_COLUMNS}
         ${PERIOD_FROM}
        ${scoped ? 'WHERE p.reporting_entity_id = $1' : ''}
        ORDER BY p.period_start DESC, p.id DESC`,
      scoped ? [input.reportingEntityId] : [],
    );
    return rows.map(toPeriod);
  }

  async findPeriod(input: { periodId: string }): Promise<ReportingPeriod | null> {
    const rows = await this.manager.query<PeriodRow[]>(
      `SELECT ${PERIOD_COLUMNS} ${PERIOD_FROM} WHERE p.id = $1`,
      [input.periodId],
    );
    return rows.length === 0 ? null : toPeriod(rows[0]);
  }

  async holdPeriod(input: { periodId: string }): Promise<ReportingPeriod | null> {
    // The period as a save holds its report, against the lock's `UPDATE`; its entity as `holdEntity` does. A statement
    // of its own, before the read, for `holdReport`'s reason.
    await this.manager.query(
      `SELECT 1 FROM core.reporting_period p JOIN core.reporting_entity e ON e.id = p.reporting_entity_id
        WHERE p.id = $1 FOR SHARE OF p FOR KEY SHARE OF e`,
      [input.periodId],
    );
    return this.findPeriod(input);
  }

  /**
   * An index probe over the entity's few periods — through the no-overlap GiST index today, measured, and
   * `reporting_period_fiscal_year_unique`'s own where that one is absent. `IS DISTINCT FROM` so an absent exception
   * compares as no exception at all: `id <> NULL` would match nothing and answer *not held* for every year.
   */
  async holdsFiscalYear(input: {
    reportingEntityId: string;
    fiscalYear: number;
    exceptPeriodId?: string;
  }): Promise<boolean> {
    const rows = await this.manager.query<{ held: boolean }[]>(
      `SELECT EXISTS (
         SELECT 1 FROM core.reporting_period
          WHERE reporting_entity_id = $1 AND fiscal_year = $2 AND id IS DISTINCT FROM $3::uuid
       ) AS held`,
      [input.reportingEntityId, input.fiscalYear, input.exceptPeriodId ?? null],
    );
    return rows[0]?.held === true;
  }

  /**
   * UC-56 steps 2, 3 and 4 as one statement sequence on the request transaction.
   *
   * Order matters: the snapshot is taken **before** the period is inserted, because the period
   * references it. Everything commits together or not at all (P-8), so a period can never exist
   * without the master data its report will be read against.
   */
  async open(input: {
    period: NewReportingPeriod;
    templateVersion: string;
    taxonomyVersion: string;
    at: Date;
  }): Promise<ReportingPeriod> {
    const snapshotId = await this.takeEntitySnapshot(input.period.reportingEntityId, input.at);

    // **`RETURNING` names only the row being written**, and `PERIOD_COLUMNS` now spans three
    // tables (task 32.4). So every write below returns what the relink needs and re-reads through
    // `findPeriod`, which is `report-store.repository.ts`'s move and is what keeps one shape.
    let created: RelinkRow;
    try {
      const rows = await this.manager.query<RelinkRow[]>(
        `INSERT INTO core.reporting_period (
             organization_id, reporting_entity_id, fiscal_year,
             period_start, period_start_tz, period_end, period_end_tz,
             due_date, due_date_tz, template_version, taxonomy_version,
             prior_period_id, entity_snapshot_id, created_at, updated_at)
           VALUES (${this.boundOrganization}, $1, $2, $3::date, $4, $5::date, $6, $7::date, $8, $9, $10,
                   ${this.priorPeriodExpression('$1', '$3::date')}, $11, $12, $12)
        RETURNING ${RELINK_COLUMNS}`,
        [
          input.period.reportingEntityId,
          input.period.fiscalYear,
          input.period.periodStart.date,
          input.period.periodStart.timezone,
          input.period.periodEnd.date,
          input.period.periodEnd.timezone,
          input.period.dueDate?.date ?? null,
          input.period.dueDate?.timezone ?? null,
          input.templateVersion,
          input.taxonomyVersion,
          snapshotId,
          input.at,
        ],
      );
      created = rows[0];
    } catch (error) {
      return translate(error);
    }

    await this.relinkSuccessor(created, input.at);
    // Re-read: `relinkSuccessor` may have moved this row's own successor, and the RETURNING above
    // predates that — and since task 32.4 it is also the only place the entity's name and the
    // period's report are resolved. **No fallback**: a period that was just inserted on this
    // transaction and cannot be read back is a broken invariant, not a degraded answer, and the
    // former `?? toPeriod(created)` would now be an un-joined row wearing the joined type.
    const period = await this.findPeriod({ periodId: created.id });
    if (period === null) throw new Error(`Period ${created.id} was inserted and could not be read.`);
    return period;
  }

  async update(input: {
    periodId: string;
    patch: ReportingPeriodPatch;
    at: Date;
  }): Promise<ReportingPeriod | null> {
    const assignments: string[] = [];
    const values: unknown[] = [];
    for (const [field, column] of Object.entries(PATCHABLE)) {
      const value = input.patch[field as keyof ReportingPeriodPatch];
      if (value === undefined) continue;
      if (column === PATCHABLE.fiscalYear) {
        values.push(value);
        assignments.push(`${column} = $${values.length}`);
        continue;
      }
      // A legal date is two columns and they move together — the paired-null CHECK is what makes a
      // half-applied patch unrepresentable rather than merely unlikely.
      const legal = value as LegalDate | null;
      values.push(legal?.date ?? null);
      assignments.push(`${column} = $${values.length}::date`);
      values.push(legal?.timezone ?? null);
      assignments.push(`${column}_tz = $${values.length}`);
    }
    if (assignments.length === 0) return this.findPeriod({ periodId: input.periodId });

    values.push(input.at);
    assignments.push(`updated_at = $${values.length}`);
    values.push(input.periodId);

    let updated: RelinkRow | undefined;
    try {
      // `UPDATE ... RETURNING` answers `[rows, count]` where `INSERT` answers rows — normalised by
      // `returnedRows`, whose header explains why that is not remembered per call site.
      updated = returnedRows<RelinkRow>(
        await this.manager.query(
          `UPDATE core.reporting_period SET ${assignments.join(', ')}
            WHERE id = $${values.length}
        RETURNING ${RELINK_COLUMNS}`,
          values,
        ),
      )[0];
    } catch (error) {
      return translate(error);
    }
    if (!updated) return null;

    // Dates may have moved, so this period's own prior link and its successor's are both stale.
    if (input.patch.periodStart !== undefined || input.patch.periodEnd !== undefined) {
      await this.relinkOwn(updated, input.at);
      await this.relinkSuccessor(updated, input.at);
    }
    return this.findPeriod({ periodId: updated.id });
  }

  async lock(input: {
    periodId: string;
    actorId: string | null;
    at: Date;
    ruleSetRevision: number;
  }): Promise<ReportingPeriod | null> {
    try {
      const rows = returnedRows<{ id: string }>(
        await this.manager.query(
          `UPDATE core.reporting_period
              SET locked_at = $2, locked_by = $3, locked_rule_set_revision = $4, updated_at = $2
            WHERE id = $1
        RETURNING id`,
          [input.periodId, input.at, input.actorId, input.ruleSetRevision],
        ),
      );
      if (!rows[0]) return null;
      await this.moveReportStatus(input.periodId, REPORT_STATUS.LOCKED, input.at);
      // Re-read **after** the status move, not before: the report the period now carries is
      // `locked`, and answering the image from before it would report a locked period holding an
      // open report — the exact disagreement `moveReportStatus` exists to prevent.
      return this.findPeriod({ periodId: input.periodId });
    } catch (error) {
      return translate(error);
    }
  }

  /**
   * UC-58 as one statement sequence on the request transaction: record the amendment, then clear
   * the lock.
   *
   * **The record is written first, and the order is the guarantee.** Both commit together or
   * neither does (P-8), but writing the record first means the only way to reach the unlock is
   * through a row that already states who reopened and why — there is no ordering in which the lock
   * is gone and the reason was never captured.
   *
   * `locked_at` is copied from the period rather than passed in, so the record states the lock it
   * actually ended rather than one the caller believed was in force.
   */
  async reopen(input: {
    periodId: string;
    reason: string;
    actorId: string | null;
    at: Date;
  }): Promise<ReportingPeriod | null> {
    const recorded = returnedRows<{ id: string }>(
      await this.manager.query(
        `INSERT INTO core.period_reopening
             (organization_id, reporting_period_id, locked_at, reopened_at, reopened_by, reason)
         SELECT p.organization_id, p.id, p.locked_at, $2, $3, $4
           FROM core.reporting_period p
          WHERE p.id = $1 AND p.locked_at IS NOT NULL
      RETURNING id`,
        [input.periodId, input.at, input.actorId, input.reason],
      ),
    );
    // No row selected means the period is gone or is not locked. Answering null rather than
    // clearing a lock that was not there keeps the record and the state in step.
    if (recorded.length === 0) return null;

    try {
      const rows = returnedRows<{ id: string }>(
        await this.manager.query(
          `UPDATE core.reporting_period
              SET locked_at = NULL, locked_by = NULL, locked_rule_set_revision = NULL, updated_at = $2
            WHERE id = $1
        RETURNING id`,
          [input.periodId, input.at],
        ),
      );
      if (!rows[0]) return null;
      await this.moveReportStatus(input.periodId, REPORT_STATUS.OPEN, input.at);
      // After the status move, for `lock`'s reason in the other direction.
      return this.findPeriod({ periodId: input.periodId });
    } catch (error) {
      return translate(error);
    }
  }

  /**
   * **The period lock is the only writer of a report's `open` and `locked`** (§12.5.6's task-31.3
   * row), and this is that writer.
   *
   * Task 31.3 stores the lifecycle on `core.report` because the four states the product needs
   * include two — ready to file, and filed — that no lock can express. The accepted cost is that
   * `open` and `locked` are then true in two places, and the way that cost is paid is here: every
   * report inside the period moves in the **same transaction** as the lock, so the two cannot
   * disagree. Nothing else in the codebase may write those two values.
   *
   * It lives in this repository rather than in the report's, and rather than in the lock use case
   * calling both, for `open`'s reason: a period whose reports did not move is a period whose lock
   * is a lie, and the port makes the pair one operation so a caller cannot accidentally do half.
   *
   * The report's own `refuse_locked_write` trigger admits this write, and only this write, while a
   * report is locked — the row comparison it makes ignores `status` and `updated_at` alone.
   *
   * **It moves every report in the period unconditionally**, and may: `open` and `locked` are the only states this
   * column holds. Task 41.3's `ready_to_file` is read from the last run and task 47.5's `filed` from a mark of its own
   * (§12.5.6's task-47 row (1)), so a lock or a reopening leaves both as they were.
   */
  private async moveReportStatus(
    periodId: string,
    status: ReportStatus,
    at: Date,
  ): Promise<void> {
    await this.manager.query(
      `UPDATE core.report SET status = $2, updated_at = $3
        WHERE reporting_period_id = $1 AND status IS DISTINCT FROM $2`,
      [periodId, status, at],
    );
  }

  async listReopenings(input: { periodId: string }): Promise<PeriodReopening[]> {
    const rows = await this.manager.query<ReopeningRow[]>(
      `SELECT id, locked_at, reopened_at, reopened_by, reason
         FROM core.period_reopening
        WHERE reporting_period_id = $1
        ORDER BY reopened_at DESC, id DESC`,
      [input.periodId],
    );
    return rows.map((row) => ({
      id: row.id,
      lockedAt: row.locked_at,
      reopenedAt: row.reopened_at,
      reopenedBy: row.reopened_by,
      reason: row.reason,
    }));
  }

  /**
   * FR-18's point-in-time master data, taken at period open (§7.2).
   *
   * **The payload is assembled in SQL rather than read into the application and written back**, so
   * the snapshot is a consistent read of the same transaction — and so nothing between here and the
   * store can reshape it. `to_jsonb` over the row plus its two collections is the whole document.
   */
  private async takeEntitySnapshot(reportingEntityId: string, at: Date): Promise<string | null> {
    const rows = await this.manager.query<{ id: string }[]>(
      `INSERT INTO core.entity_snapshot (organization_id, reporting_entity_id, taken_at, payload)
       SELECT e.organization_id, e.id, $2, ${SNAPSHOT_PAYLOAD}
         FROM core.reporting_entity e
        WHERE e.id = $1
      RETURNING id`,
      [reportingEntityId, at],
    );
    return rows[0]?.id ?? null;
  }

  /**
   * FR-27 as amended 30 Sep 2026 (task 180.2): the entity's periods that are not locked, and whose report stores none of
   * the answers the record gives, take a fresh copy — **one statement**, so which periods are due, the copy and the
   * repointing are one consistent read of the transaction the entity's save is in.
   *
   * **One snapshot for all of them**, inserted only when some period is due: the entity is one thing at one moment. The
   * copy each period held before stays where it is, immutable by grant, and simply stops being pointed at. A locked
   * period is left alone twice over — `locked_at` excludes it here, and `refuse_locked_write` would refuse the update.
   */
  async followRecord(input: { reportingEntityId: string; at: Date }): Promise<number> {
    const rows = await this.manager.query<{ id: string }[]>(
      `WITH due AS (
         SELECT p.id
           FROM core.reporting_period p
          WHERE p.reporting_entity_id = $1
            AND p.locked_at IS NULL
            AND NOT EXISTS (
                  SELECT 1
                    FROM core.report r
                    JOIN core.report_disclosure_value v ON v.report_id = r.id
                   WHERE r.reporting_period_id = p.id
                     AND v.element_key = ANY($3::text[]))
       ), taken AS (
         INSERT INTO core.entity_snapshot (organization_id, reporting_entity_id, taken_at, payload)
         SELECT e.organization_id, e.id, $2, ${SNAPSHOT_PAYLOAD}
           FROM core.reporting_entity e
          WHERE e.id = $1
            AND EXISTS (SELECT 1 FROM due)
         RETURNING id
       )
       UPDATE core.reporting_period p
          SET entity_snapshot_id = taken.id
         FROM due, taken
        WHERE p.id = due.id
      RETURNING p.id`,
      [input.reportingEntityId, input.at, RECORD_ANSWERED_ELEMENTS],
    );
    return rows.length;
  }

  /**
   * The period immediately preceding `entity`'s period starting on `start`, as a scalar subquery.
   *
   * Written as SQL rather than resolved in the application because it has to be evaluated *inside*
   * the inserting statement: a separate `SELECT` then `INSERT` is a race two administrators opening
   * adjacent years can lose, and the answer would be stale by the time it was written.
   */
  private priorPeriodExpression(entity: string, start: string): string {
    return `(SELECT p.id FROM core.reporting_period p
              WHERE p.reporting_entity_id = ${entity} AND p.period_end < ${start}
              ORDER BY p.period_end DESC LIMIT 1)`;
  }

  /**
   * Repoint whichever period should now follow `period` — the maintenance half of §12.5.6's
   * task-31.1 linkage row.
   *
   * Without it, opening FY2026 before backfilling FY2025 leaves FY2026's prior null **forever**, so
   * D-3's comparatives are silently absent in the second reporting year with nothing failing.
   */
  private async relinkSuccessor(period: RelinkRow, at: Date): Promise<void> {
    await this.manager.query(
      `UPDATE core.reporting_period AS successor
          SET prior_period_id = $1, updated_at = $3
        WHERE successor.reporting_entity_id = $2
          AND successor.period_start > $4::date
          AND successor.id <> $1
          AND successor.id = (SELECT p.id FROM core.reporting_period p
                               WHERE p.reporting_entity_id = $2 AND p.period_start > $4::date
                               ORDER BY p.period_start ASC LIMIT 1)
          AND successor.prior_period_id IS DISTINCT FROM $1`,
      [period.id, period.reporting_entity_id, at, period.period_end],
    );
  }

  /** The same maintenance for the moved period's own link, after an edit shifted its dates. */
  private async relinkOwn(period: RelinkRow, at: Date): Promise<void> {
    await this.manager.query(
      `UPDATE core.reporting_period AS moved
          SET prior_period_id = ${this.priorPeriodExpression('$2', '$3::date')}, updated_at = $4
        WHERE moved.id = $1`,
      [period.id, period.reporting_entity_id, period.period_start, at],
    );
  }
}
