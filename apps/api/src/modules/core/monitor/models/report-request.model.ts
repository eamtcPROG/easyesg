import type { LegalDate } from '@api/contracts/types/time';
import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { ReportScope } from '@api/modules/core/disclosure/models/report.model';

/**
 * A monitoring organization's report request (task 247.1; FR-221, FR-222; `architecture.md` §12.5.6's task-247 row) —
 * `core.monitor_report_request`, one row per client asked. Not a TypeORM entity (AD-14 constraint 1).
 *
 * **The due date is a date in Chișinău** (OQ-12, row (3)), carried with its zone as every legal date is (NFR-34).
 */
export interface ReportRequest {
  readonly id: string;
  readonly monitorOrganizationId: string;
  readonly relationshipId: string;
  readonly clientOrganizationId: string;
  /** The client's name as the relationship copies it. */
  readonly clientName: string;
  readonly fiscalYear: number;
  readonly scope: ReportScope;
  readonly dueDate: LegalDate;
  /** Who at the monitor asked — null where that account no longer exists. */
  readonly requestedBy: string | null;
  readonly requestedAt: Date;
  /** The report the client named in answer, with its scope as it stands; null while the request awaits an answer. */
  readonly named: NamedReport | null;
  readonly withdrawnAt: Date | null;
  /** The relationship it was asked under, as it stands — a request is listed while that is active (row (c)). */
  readonly relationship: { readonly state: RelationshipState; readonly expiresOn: LegalDate | null };
}

/** The naming (FR-222): which report, at which scope, since when. The monitor is told the moment alone (row (e)). */
export interface NamedReport {
  readonly reportId: string;
  readonly scope: ReportScope;
  readonly namedAt: Date;
}

/** One of the client's reports, as the naming dialogue lists it: its entity, year and scope. */
export interface ClientReport {
  readonly reportId: string;
  readonly entityName: string;
  readonly fiscalYear: number;
  readonly scope: ReportScope;
}

/** A request as its client reads it on S-16: the reports that answer it, and the one named, if any (row (4)). */
export interface ClientReportRequest {
  readonly request: ReportRequest;
  readonly answering: readonly ClientReport[];
  readonly namedReport: ClientReport | null;
}
