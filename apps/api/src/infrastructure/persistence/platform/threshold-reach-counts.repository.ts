import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { inTransaction } from '@api/infrastructure/configuration/configuration-transaction';
import { writeOutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import { APPLICABILITY_REACH_REQUESTED } from '@api/modules/core/disclosure/constants/disclosure.constants';
import type { ThresholdReachCounts } from '@api/modules/platform/configuration/interfaces/rules-reach.interface';
import type { RuleReachAnswer } from '@api/modules/platform/configuration/models/rules-reach.model';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `THRESHOLD_REACH_COUNTS` (task 296; `architecture.md` §12.5.6's task-296 row (1), (9)) — the question a preview
 * leaves the worker and the answer it reads back, both as `esg_app` over a table that names no organization. **The
 * question and its job share a transaction** (P-8), so there is no count nobody will make; and each question asked
 * removes those a day old, which is the whole of the table's retention.
 */
@Injectable()
export class ThresholdReachCountsRepository implements ThresholdReachCounts {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  ask(input: {
    readonly standard: string;
    readonly leavingRevision: number;
    readonly proposed: Record<string, unknown>;
  }): Promise<string> {
    return inTransaction(this.dataSource, async (runner) => {
      await runner.query(`DELETE FROM config.applicability_reach_count WHERE requested_at < now() - interval '1 day'`);
      const [count] = (await runner.query(
        `INSERT INTO config.applicability_reach_count (standard, leaving_revision, proposed)
         VALUES ($1, $2, $3::jsonb) RETURNING id`,
        [input.standard, input.leavingRevision, JSON.stringify(input.proposed)],
      )) as { id: string }[];
      await writeOutboxEvent(runner, {
        eventType: APPLICABILITY_REACH_REQUESTED,
        payload: { countId: count.id },
        organizationId: null,
        idempotencyKey: `applicability-reach/${count.id}`,
      });
      return count.id;
    });
  }

  async read(query: { readonly id: string }): Promise<RuleReachAnswer | null> {
    const rows = await this.dataSource.query<{ organizations: number | null; reports: number | null }[]>(
      `SELECT organizations, reports FROM config.applicability_reach_count WHERE id = $1`,
      [query.id],
    );
    if (rows.length === 0) return null;
    const [{ organizations, reports }] = rows;
    return { id: query.id, reach: organizations === null || reports === null ? null : { organizations, reports } };
  }
}
