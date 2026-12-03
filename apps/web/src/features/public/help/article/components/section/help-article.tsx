import { API_OUTCOME } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { MAIN_CONTENT_ID } from '@easyesg/ui';
import { notFound } from 'next/navigation';
import { helpOriginOf, helpOriginQuery, originStepOf } from '@/lib/help-origin';
import { readHelpArticle, readHelpArticleVotes, readHelpTopics } from '@/server/data/help-content';
import { readFieldStandings, readReaderReports, readSavedArticles } from '@/server/data/help-work';
import { addressValue, type HelpSearchParams } from '../../../shared/help-address';
import { HelpAccountCard } from '../../../shared/help-account-card';
import { helpLanguageOf, helpLanguageQuery, languageOf } from '../../../shared/help-language';
import pageStyles from '../../../shared/help-page.module.css';
import { openDraftOf, type OpenDraft } from '../../../shared/open-draft';
import { applyFieldOf } from '../../tools/apply-field';
import { ArticleBar } from '../bar/article-bar';
import { ArticleCard } from '../body/article-card';
import { ApplyToReport } from '../rail/apply-to-report';
import { ArticleReadNext } from '../rail/article-read-next';
import { SaveForLater } from '../rail/save-for-later';
import { SaveToggle } from '../rail/save-toggle';
import { ArticleReading } from '../reading/article-reading';
import { StillNotSure } from '../rail/still-not-sure';
import { sectionId } from '../shared/article-anchors';
import { ArticleAppliesTo } from '../side/article-applies-to';
import { ArticleContents } from '../side/article-contents';
import { ArticleUnavailable } from '../states/article-unavailable';
import { ArticleVote } from '../vote/article-vote';
import styles from './help-article.module.css';

/**
 * S-33 — UC-181 (tasks 77, 227; FR-61, FR-64; `design_spec.md` S-33, as `EasyESG Help Centre.dc.html`'s artboard 03
 * draws it — `architecture.md` §12.5.6's task-227 row (1)). **The section reads; the parts render**: the article in the
 * help's language (row (2)), and the topics, to name its topic in the trail. **An article not in force has no address**
 * (task 76's row (1)): its 404 is `notFound()`, which the locale's not-found boundary draws as §8.1's *not found*; a
 * read that failed is the `error — system` state instead. A failed topics read only leaves the topic out of the trail.
 *
 * Three columns at the widest frame: the contents and *Applies to*, the article, and the right-hand column — the
 * account card for a visitor (artboard 03's note), *Read next*, and the way to a person. **It reads no session**: the
 * route says whether the reader is signed in. And since task 230 the reading, posted from the browser once the page has
 * loaded — an article that answered 404 or failed to read is not counted, since neither arm renders the island. And since
 * task 231 *Did this answer your question?* at the card's foot, with the month's counts read beside the article: a failed
 * read of them leaves the line out and the question standing. Keyed by the article, so *Read next* asks afresh. And since
 * task 235, for a signed-in reader, *Apply this to your report* — the draft the help names and the field of the article
 * it leaves unanswered — and the save toggle, on that card or on its own; a failed read of the reader's work leaves the
 * card out and the toggle unsaved.
 */
export async function HelpArticle({
  articleKey,
  page,
  searchParams,
  signedIn,
}: {
  readonly articleKey: string;
  /** The page's language — the interface's. */
  readonly page: Locale;
  /** The address: the help's language it names (`content`) and where the help was opened from (`from`, task 235). */
  readonly searchParams: HelpSearchParams;
  readonly signedIn: boolean;
}) {
  const address = await searchParams;
  const origin = helpOriginOf(address.from);
  const content = helpLanguageOf({ requested: addressValue(address.content), page });
  const [read, topics, votes, reports, savedRead] = await Promise.all([
    readHelpArticle(articleKey, content),
    readHelpTopics(content),
    readHelpArticleVotes(articleKey),
    // Task 235: the reader's work, a member's alone (`architecture.md` §12.5.6's task-235 rows (2), (5)).
    signedIn ? readReaderReports() : null,
    signedIn ? readSavedArticles() : null,
  ]);
  if (read.status === API_OUTCOME.Problem && read.problem.status === 404) notFound();
  if (read.status !== API_OUTCOME.Ok) return <ArticleUnavailable />;

  const article = read.value;
  const lang = languageOf({ written: article.locale, page });
  const query = { ...helpLanguageQuery({ content, page }), ...helpOriginQuery(origin) };
  const draft =
    reports?.status === API_OUTCOME.Ok ? openDraftOf({ reports: reports.value.items, origin: originStepOf(origin) }) : null;
  const apply = draft === null ? null : await applyFieldIn({ draft, fields: article.fields });
  const saved = savedRead?.status === API_OUTCOME.Ok && savedRead.value.items.some((entry) => entry.key === article.key);
  const save = <SaveToggle articleKey={article.key} saved={saved} />;
  const topic =
    topics.status === API_OUTCOME.Ok ? (topics.value.items.find((entry) => entry.key === article.topic) ?? null) : null;

  return (
    <>
      <ArticleReading articleKey={article.key} />
      <ArticleBar
        articleKey={article.key}
        title={lang === undefined ? article.title : <span lang={lang}>{article.title}</span>}
        topic={topic}
        content={content}
        query={query}
      />
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className={pageStyles.page}>
        <div className={styles.columns}>
          <div className={styles.side}>
            <ArticleContents
              sections={article.sections.map((section, index) => ({ id: sectionId(index), label: section.heading }))}
              lang={lang}
            />
            <ArticleAppliesTo article={article} lang={lang} />
          </div>
          <ArticleCard
            article={article}
            lang={lang}
            foot={
              <ArticleVote
                key={article.key}
                articleKey={article.key}
                votes={votes.status === API_OUTCOME.Ok ? votes.value : null}
                origin={origin}
              />
            }
          />
          <div className={pageStyles.rail}>
            {signedIn ? null : <HelpAccountCard />}
            {signedIn && apply !== null && draft !== null ? (
              <ApplyToReport draft={draft} field={apply} lang={lang} save={save} />
            ) : null}
            {signedIn && apply === null ? <SaveForLater save={save} /> : null}
            <ArticleReadNext related={article.related} page={page} query={query} />
            <StillNotSure origin={origin} />
          </div>
        </div>
      </main>
    </>
  );
}

/**
 * The field *Apply this to your report* opens in the draft (row (4)) — asked only where the article names a field, and
 * none where the read fails, so the card is left out rather than guessed.
 */
async function applyFieldIn(input: {
  readonly draft: OpenDraft;
  readonly fields: Parameters<typeof applyFieldOf>[0]['fields'];
}) {
  if (input.fields.length === 0) return null;
  const standings = await readFieldStandings({
    reportId: input.draft.report.id,
    elements: input.fields.map((field) => field.key),
  });
  return standings.status === API_OUTCOME.Ok ? applyFieldOf({ fields: input.fields, standings: standings.value.items }) : null;
}
