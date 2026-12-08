import type { Clock } from '@api/contracts/clock.port';
import { progressBoard, progressOf } from '../domain/progress-board';
import type { PortfolioReads } from '../interfaces/portfolio-reads.interface';
import type { ProgressBoard } from '../models/portfolio.model';
import type { ListReportRequests } from './list-report-requests.use-case';
import type { MonitorActor } from './officer-reach';

/**
 * S-47's board (task 250.1; FR-223; UC-228; `architecture.md` §12.5.6's task-250 row (2)): **each request S-46 lists** —
 * open, cut to an officer's clients by the same read (FR-214; AC-3) — with its place read from the progress row the
 * copy holds for it, soonest due first, and the counts of the rows read. Reads of the monitor's own tenant alone (AC-4) —
 * since task 251.2 its reminders too, so each row says when the client was last reminded and whether it may be again.
 */
export class ReadProgressBoard {
  constructor(
    private readonly requests: ListReportRequests,
    private readonly reads: PortfolioReads,
    private readonly now: Clock,
  ) {}

  async execute(command: MonitorActor): Promise<ProgressBoard> {
    // One after the other: both run on the request's one transaction.
    const requests = await this.requests.execute(command);
    const progress = await this.reads.progress();
    const reminders = await this.reads.reminders();
    const now = this.now();
    return progressBoard(
      requests.map((request) =>
        progressOf({ request, shared: progress.get(request.id) ?? null, now, remindedAt: reminders.get(request.id) ?? null }),
      ),
    );
  }
}
