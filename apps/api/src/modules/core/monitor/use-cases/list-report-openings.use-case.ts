import type { ReportOpeningStore } from '../interfaces/report-opening-store.interface';
import type { ReportOpeningPage, ReportOpeningQuery } from '../models/monitoring-access.model';

/**
 * UC-224 step 3 — the client's Organization Administrator reads who has looked: each opening of its report by an
 * officer of a monitoring organization, newest first (FR-220 behaviour 3, AC-2; task 246.1; §12.5.6's task-246 row
 * (2)). Task 248's entry writes the record; an opening by a monitor since revoked stays in it (AC-3). Since task 289 one
 * monitor's openings alone, for that monitor's own page.
 */
export class ListReportOpenings {
  constructor(private readonly store: ReportOpeningStore) {}

  execute(input: ReportOpeningQuery): Promise<ReportOpeningPage> {
    return this.store.page(input);
  }
}
