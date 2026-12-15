import { Body, Controller, Get, Header, HttpCode, Param, ParseEnumPipe, Post, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { LOCALE_ENUM } from '@api/app/constants/locale.constants';
import { ApiListResponse, ApiObjectResponse } from '@api/app/decorators/api-envelope.decorator';
import { Public } from '@api/app/decorators/public.decorator';
import {
  HELP_DOWNLOAD_CACHE_CONTROL,
  HELP_DOWNLOAD_MEDIA_TYPE,
} from '../constants/help-download.constants';
import { HelpArticleSummaryResponseDto } from '../dto/help-article-summary.response.dto';
import { HelpDownloadResponseDto } from '../dto/help-download.response.dto';
import { ChosenHelpSearchResponseDto, RecordHelpSearchDto, ReportUnansweredSearchDto } from '../dto/help-search.dto';
import { HelpArticleVotesResponseDto, VoteHelpArticleDto } from '../dto/help-article-votes.dto';
import { HelpArticleResponseDto } from '../dto/help-article.response.dto';
import { HelpTopicResponseDto } from '../dto/help-topic.response.dto';
import { PlanCopyResponseDto } from '../dto/plan-copy.response.dto';
import { ContentService } from '../services/content.service';
import { HelpDownloads } from '../services/help-downloads.service';
import { HelpSearches } from '../services/help-searches.service';

const LOCALE_QUERY = {
  name: 'locale',
  enum: LOCALES,
  required: true,
  description:
    'The language to read in. Content is authored in Romanian first; an item with no text in the language asked for ' +
    'is served in Romanian, and says so in its own `locale`.',
} as const;

/** An article's address: the four routes under one article name it alike. */
const ARTICLE_KEY_PARAM = { name: 'key', description: 'The article’s key, as the library lists it.' } as const;

const NO_LOCALE = { status: 400, description: 'No language, or one the platform does not publish in, was asked for.' };

/**
 * `/api/v1/content` — FR-61's published content, read with no session (task 76; UC-180, UC-181; FR-204;
 * `architecture.md` §12.5.6's task-76 row (1)).
 *
 * **`@Public()`, the decorator's fourth kind**: the help centre is open to everyone — nothing is put behind the account
 * (S-32) — and the home's pricing section reads a plan's copy before anyone has one. Each route serves only what the
 * store holds in force, so a draft has no address.
 *
 * **Limited as generic unauthenticated traffic** at the edge (182/45; §12.5.6's limits table), which task 71.1
 * enforces; nothing here keys a window by address, since until task 71 the address is the proxy's.
 *
 * **Four writes**: S-33's reading (task 230) and its vote (task 231), and S-32's search and *Nothing here answered it?*
 * (task 232), each naming no reader and so reading no session either — `@Public()` is the right marker for them, not `@AdmitsVisitor` (§12.5.6's task-230 row (2), task-231 row (2)).
 * **Since task 234, the downloads and their files** — the one route here answering bytes rather than the envelope, read
 * back from object storage and checked against the digest the artefact names (§12.5.6's task-234 row (3)).
 * Not throttled here, for the cookie choice's reason: the web posts from its own server, so every reader arrives from
 * one address.
 *
 * **No entitlement key**: an entitlement is an organization's (AD-5), and a reader of published content may have none —
 * the help centre is the same for a visitor and for a member on any plan (S-32).
 */
@ApiTags('content')
@Controller('content')
@Public()
export class ContentController {
  constructor(
    private readonly content: ContentService,
    private readonly searches: HelpSearches,
    private readonly downloads: HelpDownloads,
  ) {}

  @Get('help/topics')
  @ApiOperation({
    summary: 'The help centre’s topics',
    description: 'UC-180. What a reader may be doing, each a group of articles, in order.',
  })
  @ApiQuery(LOCALE_QUERY)
  @ApiListResponse(HelpTopicResponseDto, { status: 200, description: 'Every topic in force, in order.' })
  @ApiResponse(NO_LOCALE)
  helpTopics(@Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale): HelpTopicResponseDto[] {
    return this.content.helpTopics({ locale }).map((topic) => new HelpTopicResponseDto(topic));
  }

  @Get('help/articles')
  @ApiOperation({
    summary: 'The help centre’s library',
    description:
      'UC-180. Every article in force, without its sections, each naming its topic and the module it belongs to, in ' +
      'order. Nothing is gated: a reader with no account reads the whole library.',
  })
  @ApiQuery(LOCALE_QUERY)
  @ApiListResponse(HelpArticleSummaryResponseDto, { status: 200, description: 'Every article in force, in order.' })
  @ApiResponse(NO_LOCALE)
  async helpArticles(
    @Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale,
  ): Promise<HelpArticleSummaryResponseDto[]> {
    return (await this.content.helpArticles({ locale })).map((listed) => new HelpArticleSummaryResponseDto(listed));
  }

  @Get('help/articles/:key')
  @ApiOperation({
    summary: 'One help article',
    description: 'UC-181. The article whole — its sections in order, and the articles it names to read next.',
  })
  @ApiParam(ARTICLE_KEY_PARAM)
  @ApiQuery(LOCALE_QUERY)
  @ApiObjectResponse(HelpArticleResponseDto, { status: 200, description: 'The article.' })
  @ApiResponse(NO_LOCALE)
  @ApiResponse({
    status: 404,
    description: 'No article is in force under that key — never published, or not published yet (problem type not-found).',
    content: { 'application/problem+json': {} },
  })
  helpArticle(
    @Param('key') key: string,
    @Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale,
  ): HelpArticleResponseDto {
    return new HelpArticleResponseDto(this.content.helpArticle({ key, locale }));
  }

  @Post('help/articles/:key/readings')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Count a reading of a help article',
    description:
      'UC-181. The article was opened in a browser — posted once the page has loaded, so a prefetch or a crawler counts ' +
      'nothing. The reading names no reader: it adds one to the article’s count for the day, which ranks the articles ' +
      'asked most. Counted within seconds rather than in the request.',
  })
  @ApiParam(ARTICLE_KEY_PARAM)
  @ApiResponse({ status: 204, description: 'The reading will be counted.' })
  @ApiResponse({
    status: 404,
    description: 'No article is in force under that key; nothing is counted (problem type not-found).',
    content: { 'application/problem+json': {} },
  })
  countReading(@Param('key') key: string): void {
    this.content.countReading({ key });
  }

  @Post('help/articles/:key/votes')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Answer whether a help article answered the question',
    description:
      'UC-181. One vote, *yes* or *no*, added to the article’s count for this calendar month in Chișinău, naming no ' +
      'reader. Answered with the month’s counts after it — both `null` until the month has 20 votes.',
  })
  @ApiParam(ARTICLE_KEY_PARAM)
  @ApiObjectResponse(HelpArticleVotesResponseDto, { status: 200, description: 'The vote is counted; the month’s counts.' })
  @ApiResponse({ status: 400, description: 'The answer is neither yes nor no (problem type validation-failed).' })
  @ApiResponse({
    status: 404,
    description: 'No article is in force under that key; nothing is counted (problem type not-found).',
    content: { 'application/problem+json': {} },
  })
  async vote(@Param('key') key: string, @Body() body: VoteHelpArticleDto): Promise<HelpArticleVotesResponseDto> {
    return new HelpArticleVotesResponseDto(await this.content.vote({ key, answer: body.answer }));
  }

  @Get('help/articles/:key/votes')
  @ApiOperation({
    summary: 'A help article’s votes this month',
    description:
      'UC-181. How many said the article answered their question this calendar month in Chișinău, of how many voted — ' +
      'both `null` until the month has 20 votes.',
  })
  @ApiParam(ARTICLE_KEY_PARAM)
  @ApiObjectResponse(HelpArticleVotesResponseDto, { status: 200, description: 'The month’s counts.' })
  @ApiResponse({
    status: 404,
    description: 'No article is in force under that key (problem type not-found).',
    content: { 'application/problem+json': {} },
  })
  async articleVotes(@Param('key') key: string): Promise<HelpArticleVotesResponseDto> {
    return new HelpArticleVotesResponseDto(await this.content.articleVotes({ key }));
  }

  @Get('help/most-read')
  @ApiOperation({
    summary: 'The help articles read most this month',
    description:
      'UC-180. Up to five articles in force, read most over the last 30 days in Chișinău, most first — ties in the ' +
      'library’s order — each as the library lists it. An article nobody read in that time is not listed, so the list ' +
      'may be shorter, or empty.',
  })
  @ApiQuery(LOCALE_QUERY)
  @ApiListResponse(HelpArticleSummaryResponseDto, { status: 200, description: 'The articles, most read first.' })
  @ApiResponse(NO_LOCALE)
  async mostRead(
    @Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale,
  ): Promise<HelpArticleSummaryResponseDto[]> {
    return (await this.content.mostRead({ locale })).map((listed) => new HelpArticleSummaryResponseDto(listed));
  }

  @Post('help/searches')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Record a search of the help centre',
    description:
      'UC-180. The reader’s words, the language the help was read in and how many articles the search kept — posted ' +
      'once the results have loaded in a browser, so a prefetch or a crawler records nothing. Naming no reader; the ' +
      'words are kept folded for twelve months, for operators to see what readers look for.',
  })
  @ApiResponse({ status: 204, description: 'The search is recorded.' })
  @ApiResponse({
    status: 400,
    description: 'The words are blank or longer than 200 characters, the language is not one published in, or the count is not a whole number (problem type validation-failed).',
    content: { 'application/problem+json': {} },
  })
  async recordSearch(@Body() body: RecordHelpSearchDto): Promise<void> {
    await this.searches.record(body);
  }

  @Post('help/unanswered')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Say what the help centre did not answer',
    description:
      'UC-180. What a reader was looking for and did not find, sent from *Nothing here answered it?*. Naming no reader; ' +
      'kept, folded, with the searches that kept nothing, for twelve months.',
  })
  @ApiResponse({ status: 204, description: 'It is recorded.' })
  @ApiResponse({
    status: 400,
    description: 'The words are blank or longer than 200 characters, or the language is not one published in (problem type validation-failed).',
    content: { 'application/problem+json': {} },
  })
  async reportUnanswered(@Body() body: ReportUnansweredSearchDto): Promise<void> {
    await this.searches.report(body);
  }

  @Get('help/searches/chosen')
  @ApiOperation({
    summary: 'The searches shown as *Others searched for*',
    description:
      'UC-180. Up to five searches an operator chose for this language, as they wrote them, in the order chosen — each ' +
      'what its chip reads and searches for. None chosen answers an empty list.',
  })
  @ApiQuery(LOCALE_QUERY)
  @ApiListResponse(ChosenHelpSearchResponseDto, { status: 200, description: 'The chosen searches, in order.' })
  @ApiResponse(NO_LOCALE)
  async chosenSearches(
    @Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale,
  ): Promise<ChosenHelpSearchResponseDto[]> {
    return (await this.searches.chosen({ locale })).map((label) => new ChosenHelpSearchResponseDto(label));
  }

  @Get('plans')
  @ApiOperation({
    summary: 'Each plan’s presentation copy',
    description:
      'FR-204. What the home’s pricing section says of each plan, in order. No price: read prices from the billing ' +
      'catalogue, which versions them.',
  })
  @ApiQuery(LOCALE_QUERY)
  @ApiListResponse(PlanCopyResponseDto, { status: 200, description: 'Every plan’s copy in force, in order.' })
  @ApiResponse(NO_LOCALE)
  planCopy(@Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale): PlanCopyResponseDto[] {
    return this.content.planCopy({ locale }).map((copy) => new PlanCopyResponseDto(copy));
  }

  @Get('help/downloads')
  @ApiOperation({
    summary: 'The help centre’s downloads',
    description:
      'Task 234. What S-32 offers to take away — each download in force, in order, with its title, format and pages ' +
      'in the language asked. Every download has a file in every language.',
  })
  @ApiQuery(LOCALE_QUERY)
  @ApiListResponse(HelpDownloadResponseDto, { status: 200, description: 'Every download in force, in order.' })
  @ApiResponse(NO_LOCALE)
  helpDownloads(@Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale): HelpDownloadResponseDto[] {
    return this.downloads.list({ locale }).map((download) => new HelpDownloadResponseDto(download));
  }

  @Get('help/downloads/:key/file')
  @ApiOperation({
    summary: 'One download’s file',
    description:
      'Task 234. The file in the language asked, exactly as it was published, saved under its title — answered as ' +
      'itself, not inside the response envelope. The same bytes for every reader, so a cache may keep them a while.',
  })
  @ApiParam({ name: 'key', description: 'The download’s key, as the list names it.' })
  @ApiQuery(LOCALE_QUERY)
  @ApiProduces(...Object.values(HELP_DOWNLOAD_MEDIA_TYPE))
  @ApiResponse({ status: 200, description: 'The file.' })
  @ApiResponse(NO_LOCALE)
  @ApiResponse({
    status: 404,
    description: 'No download is published under that key (problem type not-found).',
  })
  @Header('Cache-Control', HELP_DOWNLOAD_CACHE_CONTROL)
  @Header('X-Content-Type-Options', 'nosniff')
  async downloadFile(
    @Param('key') key: string,
    @Query('locale', new ParseEnumPipe(LOCALE_ENUM)) locale: Locale,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.downloads.file({ key, locale });
    // The digest names the bytes exactly, so it is the strongest validator a cache could be given.
    response.setHeader('ETag', `"${file.sha256}"`);
    return new StreamableFile(file.body, { type: file.mediaType, disposition: file.disposition, length: file.body.length });
  }
}
