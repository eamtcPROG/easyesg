import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { CountedReading } from '@api/modules/platform/content/domain/most-read';
import type { GatheredReading } from '@api/modules/platform/content/domain/reading-gathering';
import type { HelpReadingStore } from '@api/modules/platform/content/interfaces/help-reading-store.interface';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `HELP_READING_STORE` (task 230; `1794700800000-help-reading.ts`). **On the `DataSource`**, not a request's runner: the
 * readings are written from their own timer, outside any request, and the table names no organization and has no row
 * security. A write is one statement — the gathered rows as parallel arrays through `unnest` — so it is atomic.
 */
@Injectable()
export class HelpReadingStoreRepository implements HelpReadingStore {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async record(input: { readonly gathered: readonly GatheredReading[] }): Promise<void> {
    if (input.gathered.length === 0) return;
    await this.dataSource.query(
      `INSERT INTO config.help_reading AS r (article_key, day, readings)
       SELECT * FROM unnest($1::text[], $2::date[], $3::bigint[])
       ON CONFLICT (article_key, day) DO UPDATE SET readings = r.readings + excluded.readings`,
      [
        input.gathered.map((row) => row.key),
        input.gathered.map((row) => row.day),
        input.gathered.map((row) => row.readings),
      ],
    );
  }

  async countedSince(input: { readonly from: string }): Promise<CountedReading[]> {
    const rows = await this.dataSource.query<{ article_key: string; readings: string }[]>(
      `SELECT article_key, sum(readings)::text AS readings
         FROM config.help_reading
        WHERE day >= $1::date
        GROUP BY article_key`,
      [input.from],
    );
    return rows.map((row) => ({ key: row.article_key, readings: Number(row.readings) }));
  }
}
