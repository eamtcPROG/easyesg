import type { Clock } from '@api/contracts/clock.port';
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
 * policy holds the same match below this. Sharing its figures is task 249's and opening it task 248's; nobody is told
 * until task 251.1.
 */
export class NameReport {
  constructor(
    private readonly store: ClientReportRequestStore,
    private readonly now: Clock,
  ) {}

  async execute(command: NameReportCommand): Promise<ReportRequest> {
    const request = openRequestOrRefuse({ request: await this.store.lockClients({ id: command.requestId }), now: this.now() });
    const report = (await this.store.reports()).find((candidate) => candidate.reportId === command.reportId);
    if (report === undefined) throw new NamedReportNotFoundError();
    if (!answersRequest({ request, report })) throw new NamedReportNotAnsweringError();
    return this.store.name({ id: request.id, report });
  }
}
