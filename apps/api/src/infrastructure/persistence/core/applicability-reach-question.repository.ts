import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type {
  ApplicabilityReachQuestion,
  ApplicabilityReachQuestions,
} from '@api/modules/core/disclosure/interfaces/applicability-reach.interface';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `APPLICABILITY_REACH_QUESTIONS` (task 296) — the worker's side of `config.applicability_reach_count`: the question
 * read, and its three answer columns written, the only ones `esg_worker` may write. No organization is bound, because
 * the table belongs to none.
 */
@Injectable()
export class ApplicabilityReachQuestionRepository implements ApplicabilityReachQuestions {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async question(query: { readonly id: string }): Promise<ApplicabilityReachQuestion | null> {
    const rows = await this.dataSource.query<{ standard: string; leaving_revision: number; proposed: unknown }[]>(
      `SELECT standard, leaving_revision, proposed FROM config.applicability_reach_count WHERE id = $1`,
      [query.id],
    );
    if (rows.length === 0) return null;
    const [{ standard, leaving_revision: leavingRevision, proposed }] = rows;
    return { standard, leavingRevision, proposed };
  }

  async answer(input: { readonly id: string; readonly organizations: number; readonly reports: number }): Promise<void> {
    await this.dataSource.query(
      `UPDATE config.applicability_reach_count SET organizations = $2, reports = $3, counted_at = now() WHERE id = $1`,
      [input.id, input.organizations, input.reports],
    );
  }
}
