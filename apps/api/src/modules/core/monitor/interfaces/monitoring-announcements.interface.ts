import type { MonitoringNotice } from '@api/contracts/monitoring-notice';
import type { LegalDate } from '@api/contracts/types/time';
import type { ReportScope } from '@api/modules/core/disclosure/models/report.model';

/** The request a change is about, as its notice states it: the terms the change left and the report it names. */
export interface MonitoringChangeRequest {
  readonly requestId: string;
  readonly fiscalYear: number;
  readonly scope: ReportScope;
  readonly dueDate: LegalDate;
  readonly namedReportId: string | null;
}

/**
 * One change FR-228 tells (task 251.1): which relationship, its two parties, what happened, the request it is about where
 * it is one, the person who acted where their own side is told — so they are not told of their own act — and a
 * reminder's note, and an expiring notice's days left.
 */
export interface MonitoringChange {
  readonly notice: MonitoringNotice;
  readonly relationshipId: string;
  readonly monitorOrganizationId: string;
  readonly clientOrganizationId: string;
  readonly request: MonitoringChangeRequest | null;
  readonly actorAccountId: string | null;
  readonly note: string | null;
  /** The lead time an expiring notice falls due at, the days left before the grant's last day; null on every other. */
  readonly daysRemaining: number | null;
}

/**
 * FR-228's notices begin here (task 251.1; §12.5.6's task-251 row (2)): an act made on the request tier is announced **on
 * the act's own transaction**, an outbox row that commits with the change or not at all (P-8), and the worker tells each
 * side. **Not `raise()` here**, for the advisor's reason (task-121 row (2)): the act's transaction is bound to one side,
 * under which the other side's people cannot be read.
 */
export interface MonitoringAnnouncements {
  announce(change: MonitoringChange): Promise<void>;
}

export const MONITORING_ANNOUNCEMENTS = Symbol('MONITORING_ANNOUNCEMENTS');
