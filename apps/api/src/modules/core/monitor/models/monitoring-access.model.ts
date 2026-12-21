import type { LegalDate } from '@api/contracts/types/time';
import type { RelationshipState } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { ClientReportRequest } from './report-request.model';

/**
 * The client's half of a monitoring relationship (task 246.1; FR-218 … FR-220; UC-221 … UC-224; `architecture.md`
 * §12.5.6's task-246 row) — the monitor's row (`core.org_relationship`, `organization_type` `monitor`) seen from the
 * company it follows. Not a TypeORM entity (AD-14 constraint 1).
 *
 * **It carries no entity scope** (UC-221's rule; D-17): the bound is the one report the client names (FR-222, task 247),
 * and not a set of entities.
 */
export interface MonitoringAccess {
  readonly id: string;
  readonly monitorOrganizationId: string;
  /** The client — always named on a row the client reads, a waiting request being nobody's yet. */
  readonly clientOrganizationId: string;
  readonly state: RelationshipState;
  /** The grant's last day, included; null for none. */
  readonly expiresOn: LegalDate | null;
  /** Who at the monitor asked — null where that account no longer exists. */
  readonly requestedBy: string | null;
  readonly declineReason: string | null;
  readonly requestedAt: Date;
  readonly stateChangedAt: Date;
}

/** A person of the monitor, as the client is shown them: UX-137's name and the address it falls back to. */
export interface MonitorPerson {
  readonly displayName: string;
  readonly email: string;
}

/** What the client reads of the monitor, inside the monitor's own scoped query (task-119 row (1), mirrored). */
export interface MonitorSide {
  readonly monitorName: string;
  readonly requester: MonitorPerson | null;
  /**
   * The officers able to open the client's report today (FR-220 behaviour 2): the monitor's active Organization
   * Administrators, and each active member whose limit names the client or who has none (task-245 row (8)).
   */
  readonly openers: readonly MonitorPerson[];
}

/** One entry of S-16's *Monitoring* view (FR-220). */
export interface MonitoringAccessEntry {
  readonly access: MonitoringAccess;
  readonly monitor: MonitorSide;
  /** Its open report requests, each with the reports that answer it (task 247.2) — empty unless access is granted. */
  readonly requests: readonly ClientReportRequest[];
}

/**
 * One opening of the client's report by an officer (FR-220 behaviour 3; task-246 row (2)), as the client reads it:
 * which officer of which monitor opened which report, and when.
 */
export interface ReportOpening {
  readonly id: string;
  readonly openedAt: Date;
  readonly monitorOrganizationId: string;
  readonly monitorName: string;
  /** The officer by UX-137's name — null where the account no longer exists. */
  readonly officer: MonitorPerson | null;
  readonly reportId: string;
  /** The report by its entity and year — null where the report has since been deleted. */
  readonly report: { readonly entityName: string; readonly fiscalYear: number } | null;
}

/** Which openings are asked for: a page of the whole record, or of one monitoring organization's part of it (task 289). */
export interface ReportOpeningQuery {
  readonly skip: number;
  readonly take: number;
  /** Null for every monitoring organization's. */
  readonly monitorOrganizationId: string | null;
}

/** A page of openings, newest first, and how many there are in all. */
export interface ReportOpeningPage {
  readonly openings: readonly ReportOpening[];
  readonly total: number;
}
