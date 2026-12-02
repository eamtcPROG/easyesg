import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type {
  SavedHelpArticle,
  SavedHelpArticleStore,
} from '@api/modules/platform/content/interfaces/saved-help-article-store.interface';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `SAVED_HELP_ARTICLE_STORE` over `identity.saved_help_article` (task 235; `1794960000000-saved-help-article.ts`). **On
 * the `DataSource`**, binding no tenant — `NotificationPreferenceStoreRepository`'s case: the row is the person's, and
 * the account id every statement names is what confines it. Each operation is one statement, so two saves at once of
 * one article leave one row, saved when the first landed.
 */
@Injectable()
export class SavedHelpArticleStoreRepository implements SavedHelpArticleStore {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async saved(query: { readonly accountId: string }): Promise<readonly SavedHelpArticle[]> {
    const rows = await this.dataSource.query<{ article_key: string; saved_at: Date }[]>(
      // The key breaks a tie, so two saves in one instant keep one order between reads.
      `SELECT article_key, saved_at FROM identity.saved_help_article
        WHERE account_id = $1
        ORDER BY saved_at DESC, article_key`,
      [query.accountId],
    );
    return rows.map((row) => ({ key: row.article_key, savedAt: row.saved_at }));
  }

  async save(command: { readonly accountId: string; readonly key: string }): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO identity.saved_help_article (account_id, article_key) VALUES ($1, $2)
       ON CONFLICT (account_id, article_key) DO NOTHING`,
      [command.accountId, command.key],
    );
  }

  async unsave(command: { readonly accountId: string; readonly key: string }): Promise<void> {
    await this.dataSource.query(
      `DELETE FROM identity.saved_help_article WHERE account_id = $1 AND article_key = $2`,
      [command.accountId, command.key],
    );
  }
}
