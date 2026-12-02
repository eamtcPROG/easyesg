import { Inject, Injectable } from '@nestjs/common';
import { SOURCE_LOCALE, type Locale } from '@easyesg/i18n';
import { CONTENT_FALLBACK_REPORTER, type ContentFallbackReporter } from '@api/contracts/content-fallback.port';
import { DISCLOSURE_LABELS, type DisclosureLabelResolver } from '@api/contracts/disclosure-label.port';
import { CONTENT_KIND, type ContentKind, contentKey } from '../constants/content.constants';
import { MOST_READ_DAYS, MOST_READ_LIMIT } from '../constants/help-reading.constants';
import type { HelpVoteAnswer } from '../constants/help-vote.constants';
import type { HelpArticle, HelpArticleText } from '../domain/help-article';
import type { ShownVotes } from '../domain/help-vote';
import type { HelpTopic, HelpTopicText } from '../domain/help-topic';
import { mostRead, mostReadFrom } from '../domain/most-read';
import type { PlanCopy, PlanCopyText } from '../domain/plan-copy';
import { type ContentItem, type ServedItem, itemsNamed } from '../domain/served-items';
import { HelpArticleNotFoundError } from '../errors/content.errors';
import { HelpReadings } from './help-readings.service';
import { HelpVotes } from './help-votes.service';
import { PublishedContentReader } from './published-content-reader.service';

/** A field an article is about, named in the language the article is served in (task 229). */
export interface ServedArticleField {
  readonly key: string;
  readonly label: string;
}

/** An article as S-33 shows it, the fields it names with their labels, and the articles to read next in force. */
export interface ServedHelpArticle {
  readonly article: ServedItem<HelpArticle, HelpArticleText>;
  readonly fields: readonly ServedArticleField[];
  readonly related: readonly ServedItem<HelpArticle, HelpArticleText>[];
}

/**
 * An article as the library lists it (task 236): served in the language asked for, with its votes this month as a reader
 * may see them — both `null` below the month's twenty (§12.5.6's task-231 row (3)).
 */
export interface ListedHelpArticle {
  readonly article: ServedItem<HelpArticle, HelpArticleText>;
  readonly votes: ShownVotes;
}

/**
 * UC-180's and UC-181's reads, and the home's plan copy (task 76; FR-61, FR-64, FR-204; `architecture.md` §12.5.6's
 * task-76 row (1), (4)) — what a reader with no session is shown in the language they asked for.
 *
 * **It reports what a reader is shown and nothing else**: every item of a list, and of an article the article and the
 * ones it names. A locale an item has no text in is served in Romanian with no marker (UX-97) and reported under the
 * item's content key and the locale asked for, so the gap reaches FR-64's queue (UC-14). Reporting is `void` — the
 * queue gathers and writes on its own time — so a read writes nothing in its request.
 */
@Injectable()
export class ContentService {
  constructor(
    private readonly published: PublishedContentReader,
    @Inject(CONTENT_FALLBACK_REPORTER) private readonly fallbacks: ContentFallbackReporter,
    @Inject(DISCLOSURE_LABELS) private readonly labels: Pick<DisclosureLabelResolver, 'label'>,
    private readonly readings: HelpReadings,
    private readonly votes: HelpVotes,
  ) {}

  helpTopics(input: { readonly locale: Locale }): readonly ServedItem<HelpTopic, HelpTopicText>[] {
    const { items } = this.published.helpTopics(input);
    this.report({ kind: CONTENT_KIND.HELP_TOPIC, shown: items, locale: input.locale });
    return items;
  }

  helpArticles(input: { readonly locale: Locale }): Promise<readonly ListedHelpArticle[]> {
    const { items } = this.published.helpArticles(input);
    this.report({ kind: CONTENT_KIND.HELP_ARTICLE, shown: items, locale: input.locale });
    return this.listed(items);
  }

  helpArticle(input: { readonly key: string; readonly locale: Locale }): ServedHelpArticle {
    const { items } = this.published.helpArticles({ locale: input.locale });
    const article = items.find((item) => item.key === input.key);
    if (article === undefined) throw new HelpArticleNotFoundError();
    const related = itemsNamed({ keys: article.item.related, items });
    this.report({ kind: CONTENT_KIND.HELP_ARTICLE, shown: [article, ...related], locale: input.locale });
    return { article, fields: this.fieldsOf(article), related };
  }

  /**
   * S-33's reading, counted (task 230; §12.5.6's task-230 row (2)) — **only for an article in force**, so a caller with no
   * session cannot add a row for a key nobody publishes.
   */
  countReading(input: { readonly key: string }): void {
    this.requireInForce(input);
    this.readings.count(input);
  }

  /**
   * S-33's vote, counted in its own request (task 231; §12.5.6's task-231 row (2)) — **only for an article in force**, the
   * reading's rule — and answered with the month's counts after it, as a reader may see them (row (3)).
   */
  vote(input: { readonly key: string; readonly answer: HelpVoteAnswer }): Promise<ShownVotes> {
    this.requireInForce(input);
    return this.votes.record(input);
  }

  /** The article's votes this month, as a reader may see them — an article not in force has none to show. */
  articleVotes(input: { readonly key: string }): Promise<ShownVotes> {
    this.requireInForce(input);
    return this.votes.shown(input);
  }

  /**
   * Refuses a key no article in force carries, so a caller with no session can add a row only for an item in force. Any
   * language's library holds every article in force, so the source locale's is asked; nothing is shown, so nothing is
   * reported to the translation queue.
   */
  private requireInForce(input: { readonly key: string }): void {
    const { items } = this.published.helpArticles({ locale: SOURCE_LOCALE });
    if (!items.some((item) => item.key === input.key)) throw new HelpArticleNotFoundError();
  }

  /**
   * S-32's *Asked most this month* (task 230; row (3)): the articles in force read most over the last thirty days in
   * Chișinău, most first, at most five, each as the library serves it in the language asked for — and reported like any
   * library item shown, since it is one.
   */
  async mostRead(input: { readonly locale: Locale }): Promise<readonly ListedHelpArticle[]> {
    const counted = await this.readings.countedSince({
      from: mostReadFrom({ today: this.readings.today(), days: MOST_READ_DAYS }),
    });
    const { items } = this.published.helpArticles(input);
    const shown = mostRead({ counted, library: items, limit: MOST_READ_LIMIT });
    this.report({ kind: CONTENT_KIND.HELP_ARTICLE, shown, locale: input.locale });
    return this.listed(shown);
  }

  /** Each article beside its votes this month, read for the whole list at once (task 236). */
  private async listed(items: readonly ServedItem<HelpArticle, HelpArticleText>[]): Promise<readonly ListedHelpArticle[]> {
    const votes = await this.votes.shownFor({ keys: items.map((item) => item.key) });
    return items.map((article) => ({ article, votes: votes.get(article.key) ?? { yes: null, votes: null } }));
  }

  /**
   * The fields an article names, labelled from the catalogue of the version it was written for, in the language its text
   * is served in, so *Applies to* reads in one language (task 229; §12.5.6's task-229 row (2)). The store refused a field
   * the catalogue does not name, and a catalogue only grows, so a miss is the resolver's logged `null`, left out.
   */
  private fieldsOf(article: ServedItem<HelpArticle, HelpArticleText>): ServedArticleField[] {
    const version = article.item.taxonomyVersion;
    if (version === null) return [];
    return article.item.fields.flatMap((key) => {
      const label = this.labels.label({ version, locale: article.served.locale, key });
      return label === null ? [] : [{ key, label: label.text }];
    });
  }

  planCopy(input: { readonly locale: Locale }): readonly ServedItem<PlanCopy, PlanCopyText>[] {
    const { items } = this.published.planCopy(input);
    this.report({ kind: CONTENT_KIND.PLAN_COPY, shown: items, locale: input.locale });
    return items;
  }

  private report<Item extends ContentItem<Text>, Text>(input: {
    readonly kind: ContentKind;
    readonly shown: readonly ServedItem<Item, Text>[];
    readonly locale: Locale;
  }): void {
    for (const item of input.shown) {
      if (item.served.fellBack) {
        this.fallbacks.report({ key: contentKey({ kind: input.kind, key: item.key }), locale: input.locale });
      }
    }
  }
}
