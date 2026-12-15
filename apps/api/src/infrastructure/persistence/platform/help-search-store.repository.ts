import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Locale } from '@easyesg/i18n';
import type { DataSource } from 'typeorm';
import {
  HELP_SEARCH_KIND,
  HELP_SEARCH_TIMEZONE,
  type HelpSearchKind,
} from '@api/modules/platform/content/constants/help-search.constants';
import {
  CHIPS_FULL,
  type HelpSearchStore,
  WORDS_CHOSEN,
} from '@api/modules/platform/content/interfaces/help-search-store.interface';
import type {
  FrequentSearch,
  HelpSearchChip,
  UnansweredSearch,
} from '@api/modules/platform/content/models/help-search.model';
import { collated } from '../collation';
import { CORE_DATA_SOURCE } from '../data-source';

interface ChipRow {
  id: string;
  locale: Locale;
  words: string;
  label: string;
  chosen_at: Date;
}

const CHIP_COLUMNS = 'id, locale, words, label, chosen_at';

const chipOf = (row: ChipRow): HelpSearchChip => ({
  id: row.id,
  locale: row.locale,
  words: row.words,
  label: row.label,
  chosenAt: row.chosen_at,
});

/**
 * The first instant of a Chișinău calendar day, in SQL — `$n` the day. A window named by days is the zone's, not the
 * database's, so A-23's thirty days are *Asked most this month*'s.
 */
const dayStart = (parameter: string): string => `(${parameter}::date)::timestamp AT TIME ZONE '${HELP_SEARCH_TIMEZONE}'`;

/**
 * `HELP_SEARCH_STORE` (task 232; `1794873600000-help-search.ts`). **On the `DataSource`**, not a request's runner: neither
 * table names an organization or has row security, and a visitor's search has no runner of its own to join. As `esg_app`
 * on the request tier and `esg_worker` on the worker, each holding only its half.
 */
@Injectable()
export class HelpSearchStoreRepository implements HelpSearchStore {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async record(input: {
    readonly kind: HelpSearchKind;
    readonly words: string;
    readonly locale: Locale;
    readonly matched: number | null;
  }): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO config.help_search (kind, words, locale, matched) VALUES ($1, $2, $3, $4)`,
      [input.kind, input.words, input.locale, input.matched],
    );
  }

  async frequentSince(input: { readonly locale: Locale; readonly from: string; readonly limit: number }): Promise<FrequentSearch[]> {
    const rows = await this.dataSource.query<
      { words: string; searches: number; latest_matched: number; last_searched_at: Date }[]
    >(
      `SELECT words,
              count(*)::int AS searches,
              (array_agg(matched ORDER BY searched_at DESC))[1] AS latest_matched,
              max(searched_at) AS last_searched_at
         FROM config.help_search
        WHERE kind = $1 AND locale = $2 AND searched_at >= ${dayStart('$3')}
        GROUP BY words
        ORDER BY searches DESC, last_searched_at DESC, ${collated('words')}
        LIMIT $4`,
      [HELP_SEARCH_KIND.SEARCH, input.locale, input.from, input.limit],
    );
    return rows.map((row) => ({
      words: row.words,
      searches: row.searches,
      latestMatched: row.latest_matched,
      lastSearchedAt: row.last_searched_at,
    }));
  }

  async unansweredSince(input: {
    readonly locale: Locale;
    readonly from: string;
    readonly limit: number;
  }): Promise<UnansweredSearch[]> {
    const rows = await this.dataSource.query<{ words: string; times: number; reports: number; last_searched_at: Date }[]>(
      `SELECT words,
              count(*)::int AS times,
              (count(*) FILTER (WHERE kind = $1))::int AS reports,
              max(searched_at) AS last_searched_at
         FROM config.help_search
        WHERE (kind = $1 OR matched = 0) AND locale = $2 AND searched_at >= ${dayStart('$3')}
        GROUP BY words
        ORDER BY times DESC, last_searched_at DESC, ${collated('words')}
        LIMIT $4`,
      [HELP_SEARCH_KIND.REPORT, input.locale, input.from, input.limit],
    );
    return rows.map((row) => ({
      words: row.words,
      times: row.times,
      reports: row.reports,
      lastSearchedAt: row.last_searched_at,
    }));
  }

  async wasSearched(input: { readonly locale: Locale; readonly words: string; readonly from: string }): Promise<boolean> {
    const [{ searched }] = await this.dataSource.query<{ searched: boolean }[]>(
      `SELECT EXISTS (
         SELECT 1 FROM config.help_search
          WHERE locale = $1 AND words = $2 AND searched_at >= ${dayStart('$3')}
       ) AS searched`,
      [input.locale, input.words, input.from],
    );
    return searched;
  }

  async chips(input: { readonly locale: Locale }): Promise<HelpSearchChip[]> {
    const rows = await this.dataSource.query<ChipRow[]>(
      `SELECT ${CHIP_COLUMNS} FROM config.help_search_chip WHERE locale = $1 ORDER BY chosen_at, id`,
      [input.locale],
    );
    return rows.map(chipOf);
  }

  async choose(input: {
    readonly locale: Locale;
    readonly words: string;
    readonly label: string;
    readonly limit: number;
  }): Promise<HelpSearchChip | typeof CHIPS_FULL | typeof WORDS_CHOSEN> {
    return this.dataSource.transaction(async (manager) => {
      // One language's chips are judged one choice at a time, so two operators at the fifth cannot both add a sixth.
      await manager.query(`SELECT pg_advisory_xact_lock(hashtext('config.help_search_chip/' || $1))`, [input.locale]);
      const [{ chosen, taken }] = await manager.query<{ chosen: number; taken: boolean }[]>(
        `SELECT count(*)::int AS chosen, bool_or(words = $2) AS taken FROM config.help_search_chip WHERE locale = $1`,
        [input.locale, input.words],
      );
      if (taken === true) return WORDS_CHOSEN;
      if (chosen >= input.limit) return CHIPS_FULL;
      const [row] = await manager.query<ChipRow[]>(
        `INSERT INTO config.help_search_chip (locale, words, label) VALUES ($1, $2, $3) RETURNING ${CHIP_COLUMNS}`,
        [input.locale, input.words, input.label],
      );
      return chipOf(row);
    });
  }

  async remove(input: { readonly chipId: string }): Promise<HelpSearchChip | null> {
    // Counted in a CTE so the answer is rows whatever TypeORM makes of a bare `DELETE`'s result (`returned-rows.ts`).
    const rows = await this.dataSource.query<ChipRow[]>(
      `WITH removed AS (DELETE FROM config.help_search_chip WHERE id = $1 RETURNING ${CHIP_COLUMNS})
       SELECT * FROM removed`,
      [input.chipId],
    );
    return rows.length === 0 ? null : chipOf(rows[0]);
  }

  async purgeOlderThan(input: { readonly asOf: Date; readonly months: number }): Promise<number> {
    const [{ deleted }] = await this.dataSource.query<{ deleted: number }[]>(
      `WITH purged AS (
         DELETE FROM config.help_search
          WHERE searched_at < $1::timestamptz - make_interval(months => $2::int)
         RETURNING 1
       )
       SELECT count(*)::int AS deleted FROM purged`,
      [input.asOf, input.months],
    );
    return deleted;
  }
}
