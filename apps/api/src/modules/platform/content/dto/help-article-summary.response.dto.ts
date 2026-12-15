import { ApiProperty } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import { readingMinutes } from '../domain/reading-minutes';
import type { ListedHelpArticle } from '../services/content.service';
import { HelpArticleVotesResponseDto } from './help-article-votes.dto';

/** `GET /api/v1/content/help/articles` (task 76; UC-180): one article of S-32's library, without its sections. */
export class HelpArticleSummaryResponseDto {
  @ApiProperty({ example: 'what-vsme-asks', description: 'The article’s key — its address under `/content/help/articles`.' })
  readonly key: string;

  @ApiProperty({
    example: 'first-report',
    description: 'The key of the topic it is grouped under, which may name no topic in force.',
  })
  readonly topic: string;

  @ApiProperty({
    enum: LOCALES,
    description:
      'The language this article’s text is in: the one asked for, or Romanian where the article has no text in it.',
  })
  readonly locale: Locale;

  @ApiProperty()
  readonly title: string;

  @ApiProperty()
  readonly summary: string;

  @ApiProperty({ description: 'The module the article belongs to, as the reader is told it.' })
  readonly module: string;

  @ApiProperty({
    type: [String],
    example: ['B3'],
    description: 'The standard’s modules it is about, as their codes — B1 … B11, C1 … C9; none for a general article.',
  })
  readonly modules: string[];

  @ApiProperty({ description: 'Its reading time in whole minutes: its words at 200 a minute, rounded up, at least one.' })
  readonly readingMinutes: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'When the revision served was published, in epoch milliseconds; `null` where the store kept no time.',
  })
  readonly publishedAt: number | null;

  @ApiProperty({
    type: HelpArticleVotesResponseDto,
    description:
      'Its votes this calendar month in Chișinău, as S-33 shows them — both counts `null` until the month has 20 (task 236).',
  })
  readonly votes: HelpArticleVotesResponseDto;

  constructor({ article, votes }: ListedHelpArticle) {
    this.key = article.key;
    this.topic = article.item.topic;
    this.locale = article.served.locale;
    this.title = article.served.text.title;
    this.summary = article.served.text.summary;
    this.module = article.served.text.module;
    this.modules = [...article.item.modules];
    this.readingMinutes = readingMinutes(article.served.text);
    this.publishedAt = article.publishedAt?.getTime() ?? null;
    this.votes = new HelpArticleVotesResponseDto(votes);
  }
}
