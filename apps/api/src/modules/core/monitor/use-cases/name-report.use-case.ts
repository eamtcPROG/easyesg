import type { Clock } from '@api/contracts/clock.port';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import { changeOfRequest } from '../domain/request-change';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import { answersRequest } from '../domain/report-answer';
import { NamedReportNotAnsweringError, NamedReportNotFoundError } from '../errors/monitor.errors';
import type { ClientReportRequestStore } from '../interfaces/client-report-request-store.interface';
import type { ReportRequest } from '../models/report-request.model';
import { openRequestOrRefuse } from './open-request-or-refuse';

export interface NameReportCommand {
  readonly requestId: string;
  readonly reportId: string;
}

/**
 * UC-227 — the client's Organization Administrator answers a request by naming one report (FR-222 behaviour 1 … 3; task
 * 247.1). **The report must answer the request** — its year, and the scope asked or wider (OQ-12; `architecture.md`
 * §12.5.6's task-247 row (2)) — and naming another replaces the first, one named report per request. The client's update
 * policy holds the same match below this. **The report is held from before it is judged until it is named** (task 303),
 * so a change of its modules or its year waits and un-names it, rather than passing between the two. Sharing its
 * figures is task 249's and opening it task 248's. **The monitor is told**, on the same transaction (task 251.1; FR-228
 * behaviour 2).
 */
export class NameReport {
  constructor(
    private readonly store: ClientReportRequestStore,
    private readonly now: Clock,
    private readonly announcements: MonitoringAnnouncements,
  ) {}

  async execute(command: NameReportCommand): Promise<ReportRequest> {
    await this.store.holdReport({ reportId: command.reportId });
    const request = openRequestOrRefuse({ request: await this.store.lockClients({ id: command.requestId }), now: this.now() });
    const report = (await this.store.reports()).find((candidate) => candidate.reportId === command.reportId);
    if (report === undefined) throw new NamedReportNotFoundError();
    if (!answersRequest({ request, report })) throw new NamedReportNotAnsweringError();
    const settled = await this.store.name({ id: request.id, report });
    await this.announcements.announce(changeOfRequest({ notice: MONITORING_NOTICE.REPORT_NAMED, request: settled }));
    return settled;
  }
}
