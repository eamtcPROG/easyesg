import { Injectable } from '@nestjs/common';
import { isMonitoringNotice } from '@api/contracts/monitoring-notice';
import { isLegalDateValue } from '@api/contracts/types/time';
import { HandlesJob, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { isReportScope } from '@api/modules/core/disclosure/models/report.model';
import { MONITORING_CHANGED } from '../constants/monitor.constants';
import type { MonitoringChange, MonitoringChangeRequest } from '../interfaces/monitoring-announcements.interface';
import { NotifyMonitoringChange } from '../use-cases/notify-monitoring-change.use-case';

/**
 * One change FR-228 tells, on the worker, from the row its act wrote (task 251.1). The adapter: it validates the payload
 * and hands it to `NotifyMonitoringChange`, **the job's id as the occurrence** — the outbox row's key — as the advisor's
 * `RelationshipChangedHandler` does.
 */
@Injectable()
@HandlesJob(MONITORING_CHANGED)
export class MonitoringChangedHandler implements JobHandler {
  constructor(private readonly notify: NotifyMonitoringChange) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    await this.notify.execute({ change: changeOf(payload), occurrence: context.jobId });
  }
}

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

const changeOf = (payload: Record<string, unknown>): MonitoringChange => {
  const { notice, relationshipId, monitorOrganizationId, clientOrganizationId, request, actorAccountId, note } = payload;
  // A row written before the expiring notice carries no days; it is every other notice's null.
  const daysRemaining = payload.daysRemaining ?? null;
  const read = requestOf(request);
  if (
    !isMonitoringNotice(notice) ||
    !isText(relationshipId) ||
    !isText(monitorOrganizationId) ||
    !isText(clientOrganizationId) ||
    read === undefined ||
    !(actorAccountId === null || isText(actorAccountId)) ||
    !(note === null || typeof note === 'string') ||
    !(daysRemaining === null || (typeof daysRemaining === 'number' && Number.isSafeInteger(daysRemaining)))
  ) {
    throw new Error(`${MONITORING_CHANGED} payload is missing its notice, its relationship, its parties or its request.`);
  }
  return { notice, relationshipId, monitorOrganizationId, clientOrganizationId, request: read, actorAccountId, note, daysRemaining };
};

/** The request the payload names, null where it names none, undefined where what it names is malformed. */
const requestOf = (value: unknown): MonitoringChangeRequest | null | undefined => {
  if (value === null) return null;
  if (typeof value !== 'object' || value === undefined) return undefined;
  const { requestId, fiscalYear, scope, dueDate, namedReportId } = value as Record<string, unknown>;
  if (
    !isText(requestId) ||
    typeof fiscalYear !== 'number' ||
    !Number.isSafeInteger(fiscalYear) ||
    !isReportScope(scope) ||
    !isLegalDateValue(dueDate) ||
    !(namedReportId === null || isText(namedReportId))
  ) {
    return undefined;
  }
  return { requestId, fiscalYear, scope, dueDate, namedReportId };
};

