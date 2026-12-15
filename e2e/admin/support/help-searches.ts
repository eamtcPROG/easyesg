import { Client } from 'pg';

/**
 * A-23's journey reads searches no reader made (task 232): rows written as the owner under the run's mark, and the
 * language's chips taken aside before it and put back after, so another run's choice survives this one.
 */
async function asMigrator<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    database: process.env.DB_NAME ?? 'esg',
    user: process.env.DB_MIGRATOR_USER ?? 'esg_migrator',
    password: process.env.DB_MIGRATOR_PASSWORD ?? 'devonly-migrator',
  });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Records searches as S-32 would, already folded — one row per search, `matched` what each kept. */
export async function seedHelpSearches(
  rows: readonly { readonly words: string; readonly locale: string; readonly matched: number }[],
): Promise<void> {
  await asMigrator(async (client) => {
    for (const row of rows) {
      await client.query(`INSERT INTO config.help_search (kind, words, locale, matched) VALUES ('search', $1, $2, $3)`, [
        row.words,
        row.locale,
        row.matched,
      ]);
    }
  });
}

export interface KeptChip {
  readonly id: string;
  readonly locale: string;
  readonly words: string;
  readonly label: string;
  readonly chosen_at: Date;
}

/** Removes a language's chips and answers them, to be put back by `restoreHelpSearchChips`. */
export const takeHelpSearchChips = (locale: string): Promise<KeptChip[]> =>
  asMigrator(async (client) => {
    const { rows } = await client.query<KeptChip>(
      `DELETE FROM config.help_search_chip WHERE locale = $1 RETURNING id, locale, words, label, chosen_at`,
      [locale],
    );
    return rows;
  });

/** Puts a language's chips back as they were, after deleting what the journey chose, and its searches. */
export async function restoreHelpSearchChips(input: {
  readonly locale: string;
  readonly kept: readonly KeptChip[];
  readonly mark: string;
}): Promise<void> {
  await asMigrator(async (client) => {
    await client.query(`DELETE FROM config.help_search WHERE words LIKE '%' || $1`, [input.mark]);
    await client.query(`DELETE FROM config.help_search_chip WHERE locale = $1`, [input.locale]);
    for (const chip of input.kept) {
      await client.query(
        `INSERT INTO config.help_search_chip (id, locale, words, label, chosen_at) VALUES ($1, $2, $3, $4, $5)`,
        [chip.id, chip.locale, chip.words, chip.label, chip.chosen_at],
      );
    }
  });
}
