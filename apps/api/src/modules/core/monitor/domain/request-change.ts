import type { MonitoringNotice } from '@api/contracts/monitoring-notice';
import type { MonitoringChange } from '../interfaces/monitoring-announcements.interface';
import type { ReportRequest } from '../models/report-request.model';

/**
 * The change a report request's act announces (task 251.1; FR-228 behaviour 1, 2): the request as the act left it — its
 * terms after a change, its naming after a naming, and none after a withdrawal — so the notice states what now stands.
 * The parties are the request's own; the acting person is named only where their own side is told, which no request's
 * act is but the reminder, whose note it carries.
 */
export const changeOfRequest = (input: {
  readonly notice: MonitoringNotice;
  readonly request: ReportRequest;
  readonly note?: string | null;
}): MonitoringChange => ({
  notice: input.notice,
  relationshipId: input.request.relationshipId,
  monitorOrganizationId: input.request.monitorOrganizationId,
  clientOrganizationId: input.request.clientOrganizationId,
  request: {
    requestId: input.request.id,
    fiscalYear: input.request.fiscalYear,
    scope: input.request.scope,
    dueDate: input.request.dueDate,
    namedReportId: input.request.named?.reportId ?? null,
  },
  actorAccountId: null,
  note: input.note ?? null,
  daysRemaining: null,
});

/**
 * The change an act on the relationship itself announces — a request for access, a grant, a decline, a revocation, an
 * ending, an expiry and the lead times before it (task 251.1): no request, no note; the acting person where their own
 * side is told of it, so they are not told of their own act; the days left where the notice counts them down.
 */
export const changeOfRelationship = (input: {
  readonly notice: MonitoringNotice;
  readonly relationshipId: string;
  readonly monitorOrganizationId: string;
  readonly clientOrganizationId: string;
  readonly actorAccountId?: string | null;
  readonly daysRemaining?: number | null;
}): MonitoringChange => ({
  notice: input.notice,
  relationshipId: input.relationshipId,
  monitorOrganizationId: input.monitorOrganizationId,
  clientOrganizationId: input.clientOrganizationId,
  request: null,
  actorAccountId: input.actorAccountId ?? null,
  note: null,
  daysRemaining: input.daysRemaining ?? null,
});
