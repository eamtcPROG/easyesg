import { Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiListResponse } from '@api/app/decorators/api-envelope.decorator';
import { RequiresAccount } from '@api/modules/identity/membership/decorators/requires-account.decorator';
import { SavedHelpArticleDto } from '../dto/saved-help-article.dto';
import { SavedHelpArticles } from '../services/saved-help-articles.service';

const ARTICLE_KEY_PARAM = { name: 'key', description: 'The article’s key, as the library lists it.' } as const;

/**
 * `/api/v1/account/saved-articles` — the help articles the signed-in person saved (task 235; UC-180, UC-181;
 * `architecture.md` §12.5.6's task-235 rows (5), (6)), behind S-33's *Save this article for later* and S-32's *Saved*.
 *
 * **On the account's prefix, and the content module's**: a saved article follows the person into every organization and
 * needs none, as their notification preferences do, while what may be saved is the library's to say. No account in the
 * path — the account is the session's, as for every `/account/*` route.
 *
 * **No audit action and no field-change trail**: a saved article is the person's own bookmark. **No entitlement key**:
 * the help centre is the same on every plan (S-32).
 */
@ApiTags('content')
@Controller('account/saved-articles')
@RequiresAccount()
export class SavedHelpArticlesController {
  constructor(private readonly saved: SavedHelpArticles) {}

  @Get()
  @ApiOperation({
    summary: 'The help articles the signed-in person saved',
    description: 'Newest saved first, and only the articles in force — one withdrawn is kept, and listed again if republished.',
  })
  @ApiListResponse(SavedHelpArticleDto, { status: 200, description: 'The saved articles.' })
  async list(): Promise<SavedHelpArticleDto[]> {
    return (await this.saved.list()).map((article) => new SavedHelpArticleDto(article));
  }

  @Put(':key')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Save a help article for the signed-in person',
    description: 'Idempotent: an article already saved keeps the time it was first saved.',
  })
  @ApiParam(ARTICLE_KEY_PARAM)
  @ApiResponse({ status: 204, description: 'The article is saved.' })
  @ApiResponse({
    status: 404,
    description: 'No article is in force under that key; nothing is saved (problem type not-found).',
    content: { 'application/problem+json': {} },
  })
  async save(@Param('key') key: string): Promise<void> {
    await this.saved.save({ key });
  }

  @Delete(':key')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Unsave a help article for the signed-in person',
    description: 'Idempotent: an article not saved is left as it is.',
  })
  @ApiParam(ARTICLE_KEY_PARAM)
  @ApiResponse({ status: 204, description: 'The article is not saved.' })
  async unsave(@Param('key') key: string): Promise<void> {
    await this.saved.unsave({ key });
  }
}
