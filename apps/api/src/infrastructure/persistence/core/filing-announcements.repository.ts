import { Injectable } from '@nestjs/common';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { writeOutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import type { FilingAnnouncements } from '@api/modules/core/disclosure/interfaces/filing-announcements.interface';
import { stateAsRead } from '@api/modules/core/advisor/domain/state-as-read';
import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { changeOfRequest } from '@api/modules/core/monitor/domain/request-change';
import { TenantRepository } from '../tenant-repository';
import { monitoringChangedEvent } from './monitoring-changed-event';
import { BOUND, REPORT_REQUEST_COLUMNS, REPORT_REQUEST_FROM, toReportRequest, type ReportRequestRow } from './report-request-row';

/**
 * `FILING_ANNOUNCEMENTS` on the filing's transaction, bound to the client (task 251.1): the client reads the open
 * requests it is asked that name the report — the select policy admits its own side — and writes FR-228's event for
 * each, so every monitor following the report is told once per request — **a monitor whose access has ended is not**,
 * the relationship read as it stands today (`stateAsRead`), since what a filing tells is the client's to share only
 * while access lasts.
 */
@Injectable()
export class FilingAnnouncementsRepository extends TenantRepository<never> implements FilingAnnouncements {
  protected readonly entity = 'core.monitor_report_request' as never;

  async filed(input: { readonly reportId: string }): Promise<void> {
    const rows = await this.manager.query<ReportRequestRow[]>(
      `SELECT ${REPORT_REQUEST_COLUMNS} FROM ${REPORT_REQUEST_FROM}
        WHERE q.client_organization_id = ${BOUND} AND q.named_report_id = $1 AND q.withdrawn_at IS NULL
        ORDER BY q.id`,
      [input.reportId],
    );
    const now = new Date();
    const following = rows
      .map(toReportRequest)
      .filter((request) => stateAsRead({ relationship: request.relationship, now }) === RELATIONSHIP_STATE.ACTIVE);
    for (const request of following) {
      await writeOutboxEvent(this.runner, monitoringChangedEvent(changeOfRequest({ notice: MONITORING_NOTICE.REPORT_FILED, request })));
    }
  }
}
