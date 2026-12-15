import type { HelpArticle } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ARTICLE_ID, SHORT_ANSWER_ID, sectionId } from '../shared/article-anchors';
import { HELP_READING_MESSAGES } from '../../../shared/help-reading-messages';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';
import { ArticleSection } from './article-section';
import styles from './body.module.css';

/**
 * S-33's article as artboard 03 draws it (tasks 77, 227, 229) — a card at reading measure: the module it belongs to, its
 * title, a line with its reading time and the day its revision was published, then **the summary as the short answer,
 * above the explanation** (`architecture.md` §12.5.6's task-227 row (6)), then its sections. **An article served in
 * Romanian on another language's page is marked as Romanian, and nothing else** (UX-97; WCAG 2.2 3.1.2): each of its own
 * parts carries the language, and the page's words — *the short answer*, *Show*, the meta line — keep the page's.
 *
 * **The day is Chișinău's** (§12.5.6's task-229 row (2)): the request's formatter carries the platform's zone, so the
 * day a revision was published does not move with the reader's.
 *
 * **Its foot is the caller's** — since task 231, *Did this answer your question?*, which the section reads the counts
 * for — drawn after the sections, inside the card, where artboard 03 draws it.
 */
export async function ArticleCard({
  article,
  lang,
  foot,
}: {
  readonly article: HelpArticle;
  readonly lang: string | undefined;
  readonly foot: ReactNode;
}) {
  const [t, reading, format] = await Promise.all([
    getTranslations(HELP_ARTICLE_MESSAGES),
    getTranslations(HELP_READING_MESSAGES),
    getFormatter(),
  ]);

  return (
    <article id={ARTICLE_ID} aria-labelledby="article-title" className={styles.card}>
      <header className={styles.head}>
        <p className={styles.eyebrow} lang={lang}>
          {article.module}
        </p>
        <h1 id="article-title" className={`t-heading-1 ${styles.title}`} lang={lang}>
          {article.title}
        </h1>
        <ul className={styles.meta}>
          <li>{reading('read', { minutes: article.readingMinutes })}</li>
          {article.publishedAt === null ? null : (
            <li>{reading('updated', { day: format.dateTime(new Date(article.publishedAt), 'long') })}</li>
          )}
        </ul>
      </header>
      {/* A heading, not a landmark: a region named *the short answer* would share its name with any section an editor
          heads the same way — the starter library's *In short* is *Коротко*, which this word once was in Russian. */}
      <div id={SHORT_ANSWER_ID} className={styles.shortAnswer}>
        <h2 className={styles.shortAnswerLabel}>{t('shortAnswer')}</h2>
        <p className={styles.shortAnswerText} lang={lang}>
          {article.summary}
        </p>
      </div>
      {article.sections.map((section, index) => (
        <ArticleSection
          key={sectionId(index)}
          id={sectionId(index)}
          section={section}
          lang={lang}
          show={t('show')}
          warning={t('warning')}
        />
      ))}
      {foot}
    </article>
  );
}
