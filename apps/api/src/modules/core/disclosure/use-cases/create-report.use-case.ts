import type { Clock } from '@api/contracts/clock.port';
import { EntityArchivedError } from '@api/modules/core/entity/errors/entity.errors';
import { ENTITY_STATUS } from '@api/modules/core/entity/models/reporting-entity.model';
import { PeriodNotFoundError } from '@api/modules/core/period/errors/period.errors';
import type { ReportingPeriodStore } from '@api/modules/core/period/interfaces/reporting-period-store.interface';
import type { Report, ReportScope } from '../models/report.model';
import { DEFAULT_REPORT_SCOPE } from '../models/report.model';
import type { ReportStore } from '../interfaces/report-store.interface';
import { ReportNotEditableError } from '../errors/report.errors';

export interface CreateReportCommand {
  readonly reportingPeriodId: string;
  /** Absent where the caller named none — `DEFAULT_REPORT_SCOPE` is applied here, not at the edge. */
  readonly scope?: ReportScope;
}

/**
 * UC-18 — create the report for a reporting period, with its scope (FR-24 … FR-32, FR-66, FR-177). Changing the scope
 * afterwards is UC-192's, `ChangeReportScope` (task 78.3).
 *
 * **The pin is not this use case's to resolve, and that is the whole of DR-4 in one sentence.**
 * `TAXONOMY_REGISTRY.pinFor()` is asked once, at period open, for the period's own start date
 * (task 31.1). This flow copies what the period already carries — in the inserting statement, so
 * the two strings never pass through the application at all. Asking the registry a second time
 * would answer differently if an adoption were registered in between, and one filing would carry
 * two disagreeing pins with nothing failing (§12.5.6's task-31.3 row).
 *
 * **It also cannot move a pin afterwards, whatever it believes.** `esg_app` holds no `UPDATE`
 * privilege on either version column, so the guarantee survives a future edit to this file.
 *
 * **The period lock is checked here and enforced below.** FR-26 grants an editable session only
 * where the period is open, and FR-22's lock refuses every write including the administrator's — so
 * this refuses with a message naming the way out. The period is held from this read until the report is
 * stored, and its entity with it (task 304), so a lock or an archive comes wholly before or after: no trigger refuses a
 * new report, and one left open inside a locked period would take answers.
 *
 * **An archived entity's period takes no new report** (FR-20; §12.5.6's task-187 row), refused with the
 * `entity-archived` a new period on it meets, from the entity status the period's read already joins. S-39 stops
 * offering the entity; this is what a race, a stale address or another client meets. A report already opened is
 * untouched by this rule; changing its scope meets the archive's own trigger (task 214).
 */
export class CreateReport {
  constructor(
    private readonly reports: Pick<ReportStore, 'create'>,
    private readonly periods: ReportingPeriodStore,
    private readonly now: Clock,
  ) {}

  async create(command: CreateReportCommand): Promise<Report> {
    // Reading the period proves three things at once, and RLS makes the first free: that it belongs
    // to the bound tenant, that it exists, and that it is not locked. A locked period is FR-26's
    // refusal rather than FR-22's — the caller is asking for an editable session, not editing the
    // shell — so it answers the report's own error, which names reopening.
    const period = await this.periods.holdPeriod({ periodId: command.reportingPeriodId });
    if (!period) throw new PeriodNotFoundError();
    // The entity before the lock: the entity's state is the outer fact, and reopening the period would not answer it.
    if (period.entityStatus === ENTITY_STATUS.ARCHIVED) throw new EntityArchivedError();
    if (period.lockedAt !== null) throw new ReportNotEditableError();

    const created = await this.reports.create({
      report: { reportingPeriodId: period.id, scope: command.scope ?? DEFAULT_REPORT_SCOPE },
      at: this.now(),
    });
    // Null here means the period vanished between the read and the insert — a cascade from an entity
    // or an organization removed in parallel. The period's own answer is the honest one.
    if (!created) throw new PeriodNotFoundError();
    return created;
  }
}
