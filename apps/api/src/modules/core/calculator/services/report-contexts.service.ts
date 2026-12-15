import { Injectable } from '@nestjs/common';
import type { ReportContext, ReportContexts } from '@api/contracts/report-context.port';
import { ReadReportFactorSet } from '../use-cases/read-report-factor-set.use-case';

/**
 * `REPORT_CONTEXTS` (task 236; `architecture.md` §12.5.6's task-236 row (3)) — a report as a support request names it,
 * read through the same use case `GET /reports/{id}/factor-set` answers from, so what S-34 shows before sending and what
 * the request records are one reading. On the request's tenant transaction: `null` for a report not the bound
 * organization's.
 */
@Injectable()
export class ReportContextsService implements ReportContexts {
  constructor(private readonly readFactorSet: ReadReportFactorSet) {}

  async find(query: { readonly reportId: string }): Promise<ReportContext | null> {
    const read = await this.readFactorSet.execute(query);
    if (read === null) return null;
    return {
      reportId: read.report.reportId,
      entityName: read.report.entityName,
      fiscalYear: read.report.fiscalYear,
      taxonomyVersion: read.report.taxonomyVersion,
      factorSet: read.factorSet?.label ?? null,
    };
  }
}
