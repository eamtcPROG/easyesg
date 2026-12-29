import { ENTITY_STATUS } from '@api/modules/core/entity/models/reporting-entity.model';
import type { ReportStore } from '../interfaces/report-store.interface';
import type { EntitySnapshot } from '../models/entity-snapshot.model';
import {
  REPORT_SCOPE,
  REPORT_STATUS,
  type NewReport,
  type Report,
  type ReportPatch,
} from '../models/report.model';

/**
 * In-memory doubles for the use-case spec — no database, no container (the check
 * `apps/api/CLAUDE.md` names for whether a use case is framework-free).
 *
 * **The store fake models one organization, because RLS does**: the real store takes no organization
 * id anywhere. Cross-tenant behaviour is asserted where it is enforced, in the e2e suite.
 */

/** The adoption task 33.1's `reporting-taxonomy.vsme.json` registers. */
const REGISTERED_VERSION = '2026-05-01';
/** EFRAG's template release written against it (task 45.3) — a pin of its own, not the taxonomy's date again. */
const REGISTERED_TEMPLATE = '1.3.0';

/** The joined subject (task 32.2). A fixture, because the fake stands in for a store whose reads
 *  resolve it — a fake answering `undefined` would model a shape the product cannot produce. */
const CHISINAU = 'Europe/Chisinau';

export const aReportSubject = (over: Partial<Report['subject']> = {}): Report['subject'] => ({
  reportingEntityId: '00000000-0000-0000-0000-0000000000b1',
  entityName: 'Brutăria Lina',
  entityStatus: ENTITY_STATUS.ACTIVE,
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timezone: CHISINAU },
  periodEnd: { date: '2026-12-31', timezone: CHISINAU },
  dueDate: null,
  ...over,
});

/** A new report's three instants — created, last changed and last worked on are one moment until something moves. */
const CREATED = new Date('2026-08-01T00:00:00.000Z');

export const aReport = (overrides: Partial<Report> = {}): Report => ({
  id: '00000000-0000-0000-0000-0000000000f1',
  reportingPeriodId: '00000000-0000-0000-0000-0000000000c1',
  scope: REPORT_SCOPE.BASIC,
  // A Basic report, so nothing was ever added to it (task 79.1).
  comprehensiveAddedAt: null,
  status: REPORT_STATUS.OPEN,
  // Never validated, so never ready (task 41.3) and with nothing to summarise (task 42.2) — what a new report reads.
  readyToFile: false,
  validation: null,
  // Never marked filed (task 47.5) — the mark is the reporter's own act.
  filing: null,
  exported: false,
  migrationAwaiting: false,
  // Nothing exported, so no file to count or download (task 216).
  files: { count: 0, latestExportId: null },
  // The column's own DEFAULT, mirrored rather than invented: a fake that disagreed with the schema
  // would make every monetary field's currency a property of the test rather than of the filing.
  reportingCurrency: 'MDL',
  templateVersion: REGISTERED_TEMPLATE,
  taxonomyVersion: REGISTERED_VERSION,
  createdAt: CREATED,
  updatedAt: CREATED,
  // Nothing answered, so its last activity is its own change — `GREATEST`'s floor in the real read (task 256).
  lastActivityAt: CREATED,
  subject: aReportSubject(),
  ...overrides,
});

/** What a report reads of the period it goes against. */
export interface PinnedPeriod {
  readonly id: string;
  readonly templateVersion: string;
  readonly taxonomyVersion: string;
  readonly subject?: Report['subject'];
  /** What the period snapshotted at open; absent models a period that took none (pre-31.1). */
  readonly snapshot?: EntitySnapshot;
}

export class FakeReportStore implements ReportStore {
  /**
   * **The fake is constructed with the periods it may pin from**, because that is what the real
   * store's `INSERT ... SELECT` does — a report cannot exist without a period, and it takes its two
   * version strings from that period's row rather than from anything the caller supplies. A fake
   * that accepted a pin as an argument would model the shape DR-4 forbids and let a spec assert a
   * guarantee the product does not have.
   *
   * A function where the periods change while the use case runs — a year opened with its report (task 312.1) — and is
   * asked at the write, as the statement reads the table then.
   */
  constructor(
    private readonly periods: readonly PinnedPeriod[] | (() => readonly PinnedPeriod[]) = [],
    private rows: Report[] = [],
  ) {}

  private periodOf(periodId: string | undefined): PinnedPeriod | undefined {
    const periods = typeof this.periods === 'function' ? this.periods() : this.periods;
    return periods.find((row) => row.id === periodId);
  }

  get all(): readonly Report[] {
    return this.rows;
  }

  listReports(): Promise<Report[]> {
    return Promise.resolve(this.rows);
  }

  findReport(input: { reportId: string }): Promise<Report | null> {
    return Promise.resolve(this.rows.find((row) => row.id === input.reportId) ?? null);
  }

  /** The read alone: what holding adds is PostgreSQL's, which `test/report-write-order.e2e-spec.ts` asks. */
  holdReport(input: { reportId: string }): Promise<Report | null> {
    return this.findReport(input);
  }

  entitySnapshotOf(input: { reportId: string }): Promise<EntitySnapshot | null> {
    // Through the report's period, as the real store's join does — never a snapshot keyed by report.
    const report = this.rows.find((row) => row.id === input.reportId);
    const period = this.periodOf(report?.reportingPeriodId);
    return Promise.resolve(period?.snapshot ?? null);
  }

  create(input: { report: NewReport; at: Date }): Promise<Report | null> {
    const period = this.periodOf(input.report.reportingPeriodId);
    // Null for an unknown period, matching the real store: its `INSERT ... SELECT` inserts nothing
    // when the period is missing or belongs to another tenant, and RLS makes those one answer.
    if (!period) return Promise.resolve(null);
    const created = aReport({
      id: `00000000-0000-0000-0000-0000000000f${this.rows.length + 1}`,
      reportingPeriodId: period.id,
      subject: period.subject ?? aReportSubject(),
      scope: input.report.scope,
      templateVersion: period.templateVersion,
      taxonomyVersion: period.taxonomyVersion,
      createdAt: input.at,
      updatedAt: input.at,
      lastActivityAt: input.at,
    });
    this.rows = [...this.rows, created];
    return Promise.resolve(created);
  }

  update(input: { reportId: string; patch: ReportPatch; at: Date }): Promise<Report | null> {
    const found = this.rows.find((row) => row.id === input.reportId);
    if (!found) return Promise.resolve(null);
    // The absent field is skipped rather than spread, exactly as the real store's `if (scope ===
    // undefined)` guard does — a plain spread of a DTO instance erases what the patch never named
    // (the defect task 31.1 hit, avoided here rather than rediscovered).
    const scope = input.patch.scope ?? found.scope;
    const updated: Report = {
      ...found,
      scope,
      // What the real store reads off the trail (task 79.1): the moment of the latest raise, while the scope holds it.
      comprehensiveAddedAt:
        scope === REPORT_SCOPE.BASIC
          ? null
          : found.scope === REPORT_SCOPE.BASIC
            ? input.at
            : found.comprehensiveAddedAt,
      updatedAt: input.at,
      // The real read's `GREATEST`: the record's own change is the floor, and this fake stores no answers to exceed it.
      lastActivityAt: input.at > found.lastActivityAt ? input.at : found.lastActivityAt,
    };
    this.rows = this.rows.map((row) => (row.id === found.id ? updated : row));
    return Promise.resolve(updated);
  }
}
