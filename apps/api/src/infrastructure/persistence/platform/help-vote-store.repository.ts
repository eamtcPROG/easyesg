import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { HELP_VOTE_ANSWER, type HelpVoteAnswer } from '@api/modules/platform/content/constants/help-vote.constants';
import type { VoteCount } from '@api/modules/platform/content/domain/help-vote';
import type { HelpVoteStore } from '@api/modules/platform/content/interfaces/help-vote-store.interface';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `HELP_VOTE_STORE` (task 231; `1794787200000-help-vote.ts`). **On the `DataSource`**, not a request's runner: the table
 * names no organization and has no row security. A vote is one statement — the upsert answering the row after it — so
 * two votes at once each move the count and each answer a count that holds its own.
 */
@Injectable()
export class HelpVoteStoreRepository implements HelpVoteStore {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async record(input: { readonly key: string; readonly month: string; readonly answer: HelpVoteAnswer }): Promise<VoteCount> {
    const yes = input.answer === HELP_VOTE_ANSWER.YES ? 1 : 0;
    const rows = await this.dataSource.query<{ yes: string; no: string }[]>(
      `INSERT INTO config.help_vote AS v (article_key, month, yes, no)
       VALUES ($1, $2::date, $3, $4)
       ON CONFLICT (article_key, month) DO UPDATE SET yes = v.yes + excluded.yes, no = v.no + excluded.no
       RETURNING yes::text, no::text`,
      [input.key, input.month, yes, 1 - yes],
    );
    return { yes: Number(rows[0].yes), no: Number(rows[0].no) };
  }

  async countFor(input: { readonly key: string; readonly month: string }): Promise<VoteCount> {
    const rows = await this.dataSource.query<{ yes: string; no: string }[]>(
      `SELECT yes::text, no::text FROM config.help_vote WHERE article_key = $1 AND month = $2::date`,
      [input.key, input.month],
    );
    return rows.length === 0 ? { yes: 0, no: 0 } : { yes: Number(rows[0].yes), no: Number(rows[0].no) };
  }

  async countsFor(input: {
    readonly keys: readonly string[];
    readonly month: string;
  }): Promise<ReadonlyMap<string, VoteCount>> {
    if (input.keys.length === 0) return new Map();
    const rows = await this.dataSource.query<{ article_key: string; yes: string; no: string }[]>(
      `SELECT article_key, yes::text, no::text FROM config.help_vote WHERE article_key = ANY($1::text[]) AND month = $2::date`,
      [input.keys, input.month],
    );
    return new Map(rows.map((row) => [row.article_key, { yes: Number(row.yes), no: Number(row.no) }]));
  }
}
