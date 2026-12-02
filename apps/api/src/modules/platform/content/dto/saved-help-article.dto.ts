import { ApiProperty } from '@nestjs/swagger';
import type { EpochMillis } from '@api/contracts/types/time';
import type { SavedHelpArticle } from '../interfaces/saved-help-article-store.interface';

/** An article the signed-in person saved, and when (task 235). */
export class SavedHelpArticleDto {
  @ApiProperty({ example: 'electricity-and-fuel', description: 'The article’s key, as the library lists it.' })
  readonly key: string;

  @ApiProperty({ type: Number, description: 'Unix epoch milliseconds, UTC — when it was saved.' })
  readonly savedAt: EpochMillis;

  constructor(saved: SavedHelpArticle) {
    this.key = saved.key;
    this.savedAt = saved.savedAt.getTime();
  }
}
