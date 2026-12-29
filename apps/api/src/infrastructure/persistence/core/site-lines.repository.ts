import { Injectable } from '@nestjs/common';
import type { SiteLines } from '@api/contracts/site-lines.port';
import { TenantRepository } from '../tenant-repository';

/**
 * `SITE_LINES` over `core.calc_source` (task 313), beside the calculator's own adapters rather than among them: it
 * answers `core/disclosure`, which may not import the calculator. Runs on the request's bound transaction, so it reads
 * the lines that request sees.
 */
@Injectable()
export class SiteLinesRepository extends TenantRepository<never> implements SiteLines {
  protected readonly entity = 'core.calc_source' as never;

  async sitesWithLines(query: { readonly reportId: string }): Promise<readonly number[]> {
    const rows = await this.manager.query<{ site_ordinal: number }[]>(
      'SELECT DISTINCT site_ordinal FROM core.calc_source WHERE report_id = $1 ORDER BY site_ordinal',
      [query.reportId],
    );
    return rows.map((row) => row.site_ordinal);
  }
}
