import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { REPORT_STATUS } from '@api/modules/core/disclosure/models/report.model';
import type { RuleReachReads } from '@api/modules/platform/configuration/interfaces/rules-reach.interface';
import type { RuleReach } from '@api/modules/platform/configuration/models/rules-reach.model';
import { ACQUISITION_PURPOSE } from '@api/modules/platform/support-access/models/support-access-log.model';
import { AdminReadOnly } from '../admin-readonly';
import { REPORTS_ON_FACTOR_SET, factorSetParameters } from '../core/reports-on-factor-set';

/** Organizations are counted by their open reports, so one with none is not reached. */
const REACH = `SELECT count(DISTINCT r.organization_id)::int AS organizations, count(*)::int AS reports`;

/**
 * `RULE_REACH_READS` (task 296; `architecture.md` §12.5.6's task-296 row (1), (8)) — the two counts one statement
 * answers, across every organization and so as `esg_admin_ro`, each logged first under `rules_publication`. **It
 * selects two counts and nothing else** (D-5): no organization and no report leaves the database. The role bypasses row
 * security, so a deleted report is left out by name, task 192's note.
 */
@Injectable()
export class RuleReachReadsRepository implements RuleReachReads {
  constructor(private readonly adminReadOnly: AdminReadOnly) {}

  onFactorSet(query: {
    readonly country: string;
    readonly revision: number;
    readonly periodsFrom: string | null;
    readonly requesterId: string;
  }): Promise<RuleReach> {
    return this.count({
      requesterId: query.requesterId,
      statement: `${REACH} ${REPORTS_ON_FACTOR_SET}`,
      parameters: factorSetParameters(query),
    });
  }

  openReports(query: { readonly requesterId: string }): Promise<RuleReach> {
    return this.count({
      requesterId: query.requesterId,
      statement: `${REACH} FROM core.report r WHERE r.status = $1 AND r.deleted_at IS NULL`,
      parameters: [REPORT_STATUS.OPEN],
    });
  }

  private count(input: {
    readonly requesterId: string;
    readonly statement: string;
    readonly parameters: readonly unknown[];
  }): Promise<RuleReach> {
    return this.adminReadOnly.acquire(
      { requesterId: input.requesterId, purpose: ACQUISITION_PURPOSE.RULES_PUBLICATION, organizationId: null },
      async (runner: QueryRunner) => {
        const [reach] = (await runner.query(input.statement, [...input.parameters])) as RuleReach[];
        return { organizations: reach.organizations, reports: reach.reports };
      },
    );
  }
}
