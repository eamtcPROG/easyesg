import { ApiProperty } from '@nestjs/swagger';
import { LOCALES, type Locale } from '@easyesg/i18n';
import type { HelpArticle, HelpArticleSection, HelpArticleText } from '../domain/help-article';
import { readingMinutes } from '../domain/reading-minutes';
import type { ServedItem } from '../domain/served-items';
import type { ServedArticleField, ServedHelpArticle } from '../services/content.service';

/** One section of an article: S-33's *On this page* lists the headings. */
export class HelpArticleSectionDto {
  @ApiProperty()
  readonly heading: string;

  @ApiProperty({
    description:
      'A small Markdown subset — paragraphs, lists, emphasis, links, a table in pipe form, a quotation (`> `) and a ' +
      'warning (a quotation whose first line is `[!WARNING]`). Never HTML: render it with raw HTML off.',
  })
  readonly body: string;

  @ApiProperty({ description: 'Whether the section is disclosed for the reader to open rather than shown (UX-17).' })
  readonly disclosed: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'A disclosed section’s one line, drawn on its row beneath the heading; `null` for a section shown.',
  })
  readonly summary: string | null;

  constructor(section: HelpArticleSection) {
    this.heading = section.heading;
    this.body = section.body;
    this.disclosed = section.disclosed;
    this.summary = section.summary;
  }
}

/** A field of the taxonomy an article is about — S-33's *Applies to*. */
export class HelpArticleFieldDto {
  @ApiProperty({ description: 'The element’s key in the article’s taxonomy version — an address, never shown.' })
  readonly key: string;

  @ApiProperty({ description: 'The field’s label, in the language the article’s text is in.' })
  readonly label: string;

  constructor(field: ServedArticleField) {
    this.key = field.key;
    this.label = field.label;
  }
}

/** An article the reader is pointed to next — S-33's *Read next*. */
export class HelpArticleLinkDto {
  @ApiProperty()
  readonly key: string;

  @ApiProperty({ enum: LOCALES, description: 'The language its title and module are in.' })
  readonly locale: Locale;

  @ApiProperty()
  readonly title: string;

  @ApiProperty({ description: 'The module it belongs to, as the reader is told it.' })
  readonly module: string;

  @ApiProperty({ description: 'Its reading time in whole minutes: its words at 200 a minute, rounded up, at least one.' })
  readonly readingMinutes: number;

  constructor(link: ServedItem<HelpArticle, HelpArticleText>) {
    this.key = link.key;
    this.locale = link.served.locale;
    this.title = link.served.text.title;
    this.module = link.served.text.module;
    this.readingMinutes = readingMinutes(link.served.text);
  }
}

/** `GET /api/v1/content/help/articles/{key}` (task 76; UC-181; S-33): one article, whole. */
export class HelpArticleResponseDto {
  @ApiProperty({ example: 'what-vsme-asks' })
  readonly key: string;

  @ApiProperty({ description: 'The key of the topic it is grouped under, which may name no topic in force.' })
  readonly topic: string;

  @ApiProperty({
    enum: LOCALES,
    description:
      'The language this article’s text is in: the one asked for, or Romanian where the article has no text in it. A ' +
      'page marks the language of the part it shows, and shows no other sign of the fallback.',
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
    description: 'The standard’s modules it is about, as their codes — B1 … B11, C1 … C9 — in its order; none for a general article.',
  })
  readonly modules: string[];

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-05-01',
    description: 'The taxonomy version it was written for, or `null`.',
  })
  readonly taxonomyVersion: string | null;

  @ApiProperty({ type: [HelpArticleFieldDto], description: 'That version’s fields it is about, in its order.' })
  readonly fields: HelpArticleFieldDto[];

  @ApiProperty({ description: 'Its reading time in whole minutes: its words at 200 a minute, rounded up, at least one.' })
  readonly readingMinutes: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'When the revision served was published, in epoch milliseconds; `null` where the store kept no time.',
  })
  readonly publishedAt: number | null;

  @ApiProperty({ type: [HelpArticleSectionDto], description: 'In order; at least one.' })
  readonly sections: HelpArticleSectionDto[];

  @ApiProperty({
    type: [HelpArticleLinkDto],
    description: 'The articles it names to read next, in order — each in force; one that is not is left out.',
  })
  readonly related: HelpArticleLinkDto[];

  constructor({ article, fields, related }: ServedHelpArticle) {
    this.key = article.key;
    this.topic = article.item.topic;
    this.locale = article.served.locale;
    this.title = article.served.text.title;
    this.summary = article.served.text.summary;
    this.module = article.served.text.module;
    this.modules = [...article.item.modules];
    this.taxonomyVersion = article.item.taxonomyVersion;
    this.fields = fields.map((field) => new HelpArticleFieldDto(field));
    this.readingMinutes = readingMinutes(article.served.text);
    this.publishedAt = article.publishedAt?.getTime() ?? null;
    this.sections = article.served.text.sections.map((section) => new HelpArticleSectionDto(section));
    this.related = related.map((link) => new HelpArticleLinkDto(link));
  }
}
