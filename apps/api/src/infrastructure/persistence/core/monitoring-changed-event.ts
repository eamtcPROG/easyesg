import type { OutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import { MONITORING_CHANGED } from '@api/modules/core/monitor/constants/monitor.constants';
import type { MonitoringChange } from '@api/modules/core/monitor/interfaces/monitoring-announcements.interface';

/**
 * A change FR-228 tells as its outbox row (task 251.1) — **one spelling for every writer**: the request tier's acts, the
 * night's expiry and a filing, so `MonitoringChangedHandler` reads one shape. Filed under the client, the side every
 * relationship is about, as the advisor's is; the handler binds each side itself.
 */
export const monitoringChangedEvent = (change: MonitoringChange): OutboxEvent => ({
  eventType: MONITORING_CHANGED,
  organizationId: change.clientOrganizationId,
  payload: {
    notice: change.notice,
    relationshipId: change.relationshipId,
    monitorOrganizationId: change.monitorOrganizationId,
    clientOrganizationId: change.clientOrganizationId,
    request:
      change.request === null
        ? null
        : {
            requestId: change.request.requestId,
            fiscalYear: change.request.fiscalYear,
            scope: change.request.scope,
            dueDate: change.request.dueDate,
            namedReportId: change.request.namedReportId,
          },
    actorAccountId: change.actorAccountId,
    note: change.note,
    daysRemaining: change.daysRemaining,
  },
});
