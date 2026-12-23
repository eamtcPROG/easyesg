import type { TenantWork } from '@api/contracts/tenant-work.port';
import type { OpenReportDirectory } from '../interfaces/applicability-notice.interface';
import type { ReportJudgement } from '../interfaces/applicability-reach.interface';
import type { ApplicabilityRule } from '../models/applicability.model';

/** One organization and its open reports the change obliges — never none. */
export interface ObligedReports {
  readonly organizationId: string;
  readonly reportIds: readonly string[];
}

/**
 * **Whom a threshold change reaches** (tasks 67.8, 296; FR-166, UC-81; `architecture.md` §12.5.6's task-296 row (5)):
 * each organization holding an open report the old rules and the new judge differently. The notice tells them and
 * A-05's count counts them, over this one reading, so the number an operator confirms is of those who will be told.
 *
 * **One organization at a time** through `TENANT_WORK`, and `found` runs inside that organization's transaction: the
 * notice raises on it, so an organization's reads and its notice commit together.
 */
export class FindObligedReports {
  constructor(
    private readonly directory: OpenReportDirectory,
    private readonly reports: ReportJudgement,
    private readonly tenantWork: TenantWork,
  ) {}

  async forEach(
    change: { readonly before: readonly ApplicabilityRule[]; readonly after: readonly ApplicabilityRule[] },
    found: (obliged: ObligedReports) => void | Promise<void>,
  ): Promise<void> {
    for (const { organizationId, reportIds } of await this.directory.openReports()) {
      await this.tenantWork.inOrganization({ organizationId }, async () => {
        const obliged = await this.reports.judgedDifferently({ reportIds, ...change });
        if (obliged.length > 0) await found({ organizationId, reportIds: obliged });
      });
    }
  }
}
