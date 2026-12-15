import { API_OUTCOME, administersOrganization, type MembershipRole } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { MAIN_CONTENT_ID } from '@easyesg/ui';
import type { ReactNode } from 'react';
import { helpOriginOf, helpOriginQuery, originStepOf } from '@/lib/help-origin';
import {
  readChosenSearches,
  readHelpArticles,
  readHelpDownloads,
  readHelpTopics,
  readMostReadArticles,
} from '@/server/data/help-content';
import { readReaderReports, readSavedArticles } from '@/server/data/help-work';
import { readPlatformStatus } from '@/server/data/platform-status';
import { readSupportChannel } from '@/server/data/support-channel';
import { HelpAccountCard } from '../../../shared/help-account-card';
import { addressValue, type HelpSearchParams } from '../../../shared/help-address';
import { openDraftOf } from '../../../shared/open-draft';
import { helpLanguageOf, helpLanguageQuery } from '../../../shared/help-language';
import pageStyles from '../../../shared/help-page.module.css';
import {
  askedBeforeSigningUpOf,
  fallbackCountOf,
  libraryOf,
  topicCardsOf,
  topicOf,
} from '../../tools/help-library';
import { moduleArticlesOf } from '../../tools/module-articles';
import { savedArticlesOf } from '../../tools/saved-articles';
import { AskedBeforeSigningUp } from '../asked/asked-before-signing-up';
import { AskedMost } from '../asked/asked-most';
import { TopicCards } from '../library/topic-cards';
import { LibraryResults } from '../library/library-results';
import { SearchRecording } from '../library/search-recording';
import { MemberOpening } from '../opening/member-opening';
import { VisitorOpening } from '../opening/visitor-opening';
import { AskAPerson } from '../rail/ask-a-person';
import { AskDirectly } from '../rail/ask-directly';
import { LetSupportSee } from '../rail/let-support-see';
import { Downloads } from '../rail/downloads';
import { NothingAnswered } from '../rail/nothing-answered';
import { PlatformStatus } from '../rail/platform-status';
import { CARDS_FOR } from '../shared/cards-for';
import { CentreUnavailable } from '../states/centre-unavailable';
import { LibraryEmpty } from '../states/library-empty';
import { LibraryNoMatch } from '../states/library-no-match';
import { DraftOpen } from '../work/draft-open';
import { SavedArticles } from '../work/saved-articles';

/**
 * S-32 — UC-180 (tasks 77, 227; FR-61; `design_spec.md` S-32, as `EasyESG Help Centre.dc.html`'s artboards 01 and 02
 * draw it — `architecture.md` §12.5.6's task-227 row (1)). **The section reads; the parts render**: the topics and the
 * library in the help's language (row (2)), and the support channel — its mailbox a visitor is shown (row (4)), its
 * promise both readers are (task 228; row (5)) — and for a member the articles asked most this month (task 230), the
 * searches an operator chose (task 232) and the platform's status an operator published (task 233), and for both readers the files it offers to save (task 234), and since task 235 a member's draft and saved articles; then it narrows by what the address holds (UX-4) and picks the arm —
 * the topic cards, what a topic or a search kept, the first-use state, *nothing matches*, or the read failed.
 *
 * **Two artboards, one screen** (S-32's one screen with a session-dependent shell): a signed-in reader, named by the
 * route, is greeted on a white band and offered *Ask a person*; a visitor meets the band's pine opening, *Asked before
 * signing up* (row (3)) and the account card. **It reads no session**: the route hands it who is signed in, or `null`.
 *
 * **Every read here starts together** (task 275.1): a member's blocks are asked for because somebody is signed in, which
 * the route says with no request, and who they are — the name the opening greets, the role that offers support access —
 * is awaited beside them.
 */
export async function HelpCentre({
  page,
  searchParams,
  reader: signedIn,
}: {
  /** The page's language — the interface's. */
  readonly page: Locale;
  /**
   * The address: the help's language it names (`content`), the topic it narrows to (`topic`), what the reader searched
   * for (`q`) and where the help was opened from (`from`, task 235 — read, never followed).
   */
  readonly searchParams: HelpSearchParams;
  /**
   * A signed-in reader's name and role in the active organization, on its way, or `null` for a visitor — the role since
   * task 238, which decides whether *Let support see your screen* is offered.
   */
  readonly reader: Promise<{ readonly name: string; readonly role: MembershipRole | null }> | null;
}) {
  const address = await searchParams;
  const topic = addressValue(address.topic);
  const query = addressValue(address.q) ?? '';
  const origin = helpOriginOf(address.from);
  const content = helpLanguageOf({ requested: addressValue(address.content), page });
  const [reader, topics, articles, channel, downloads, mostRead, chosenSearches, platformStatus, reports, savedRead] =
    await Promise.all([
    signedIn,
    readHelpTopics(content),
    readHelpArticles(content),
    readSupportChannel(),
    // Task 234: both readers' right-hand column offers them, in the help's language.
    readHelpDownloads(content),
    // Tasks 230, 232 and 233: drawn for a member alone (artboard 01), so a visitor's page asks nothing of them.
    signedIn === null ? null : readMostReadArticles(content),
    signedIn === null ? null : readChosenSearches(content),
    // The status is the right-hand column's, so in the interface's language, as the column's other words are.
    signedIn === null ? null : readPlatformStatus(page),
    // Task 235: the reader's work — the report the help names and what they saved — a member's alone, so a visitor's
    // page asks neither (`architecture.md` §12.5.6's task-235 rows (2), (6)).
    signedIn === null ? null : readReaderReports(),
    signedIn === null ? null : readSavedArticles(),
  ]);
  // A read that failed leaves the block out, as one that answered nothing does: each suggests, neither informs.
  const asked = mostRead?.status === API_OUTCOME.Ok ? mostRead.value.items : [];
  const chosen = chosenSearches?.status === API_OUTCOME.Ok ? chosenSearches.value.items.map((search) => search.label) : [];
  const published = channel.status === API_OUTCOME.Ok ? channel.value : null;
  const status = platformStatus?.status === API_OUTCOME.Ok ? platformStatus.value : null;
  const files = downloads.status === API_OUTCOME.Ok ? downloads.value.items : [];
  const drawnFor = reader === null ? CARDS_FOR.VISITOR : CARDS_FOR.MEMBER;
  // Task 234: left out where the read failed or holds none, as the status is.
  const takeAway = files.length === 0 ? null : <Downloads downloads={files} page={page} drawnFor={drawnFor} />;
  const words = query.trim();
  const linkQuery = { ...helpLanguageQuery({ content, page }), ...helpOriginQuery(origin) };
  // A read that failed names no draft and lists nothing saved, as a reader with neither sees (rows (2), (6)).
  const draft =
    reports?.status === API_OUTCOME.Ok ? openDraftOf({ reports: reports.value.items, origin: originStepOf(origin) }) : null;
  const saved = savedRead?.status === API_OUTCOME.Ok ? savedRead.value.items : [];
  const library =
    topics.status === API_OUTCOME.Ok && articles.status === API_OUTCOME.Ok
      ? { topics: topics.value.items, articles: articles.value.items }
      : null;
  const whole =
    library === null ? null : libraryOf({ ...library, topic: null, query: '', locale: content });
  const total = whole?.total ?? 0;

  const opening =
    reader === null ? (
      <VisitorOpening query={words} total={total} content={content} page={page} origin={origin} />
    ) : (
      <MemberOpening
        name={reader.name}
        query={words}
        total={total}
        content={content}
        page={page}
        fallbackCount={library === null ? 0 : fallbackCountOf({ articles: library.articles, content })}
        chosen={chosen}
        origin={origin}
      />
    );

  const rail =
    reader === null ? (
      <>
        <HelpAccountCard />
        <AskDirectly channel={published} />
        {takeAway}
        <NothingAnswered content={content} words={words} />
      </>
    ) : (
      <>
        <AskAPerson channel={published} origin={origin} />
        {/* Task 238: an Organization Administrator's alone, since only they may give support access. */}
        {administersOrganization(reader.role) ? <LetSupportSee origin={origin} /> : null}
        {/* Task 233: left out where it cannot be read — a status is not guessed. */}
        {status === null ? null : <PlatformStatus status={status} page={page} />}
        {takeAway}
        <NothingAnswered content={content} words={words} />
      </>
    );

  // The arm the main column draws: the read failed, nothing published yet, a narrowing and what it kept, or the whole
  // library — the visitor's questions over the topic cards.
  let arm: ReactNode;
  const chosenTopic = library === null ? null : topicOf({ requested: topic, topics: library.topics });
  if (library === null || whole === null) {
    arm = <CentreUnavailable origin={origin} />;
  } else if (whole.total === 0) {
    arm = <LibraryEmpty origin={origin} />;
  } else if (chosenTopic !== null || words !== '') {
    const kept = libraryOf({ ...library, topic: chosenTopic?.key ?? null, query: words, locale: content });
    arm = (
      <>
        {/* Task 232: words are a search, recorded with what the page kept once it has loaded; a topic alone is not. */}
        {words === '' ? null : <SearchRecording words={words} locale={content} matched={kept.matched} />}
        {kept.matched === 0 ? (
          <LibraryNoMatch query={linkQuery} />
        ) : (
          <LibraryResults
            articles={kept.groups.flatMap((group) => group.articles)}
            topic={chosenTopic}
            words={words}
            page={page}
            query={linkQuery}
          />
        )}
      </>
    );
  } else {
    const questions = reader === null ? askedBeforeSigningUpOf(library) : [];
    const kept = savedArticlesOf({ saved, library: library.articles });
    arm = (
      <>
        {draft === null ? null : (
          <DraftOpen
            draft={draft}
            articles={moduleArticlesOf({ groups: whole.groups, module: draft.module })}
            page={page}
            query={linkQuery}
          />
        )}
        {kept.length === 0 ? null : <SavedArticles articles={kept} page={page} query={linkQuery} />}
        {questions.length === 0 ? null : <AskedBeforeSigningUp articles={questions} page={page} query={linkQuery} />}
        <TopicCards
          cards={topicCardsOf(whole)}
          total={whole.total}
          page={page}
          query={linkQuery}
          drawnFor={drawnFor}
        />
        {asked.length === 0 ? null : <AskedMost articles={asked} page={page} query={linkQuery} />}
      </>
    );
  }

  return (
    <main id={MAIN_CONTENT_ID} tabIndex={-1} className={pageStyles.page}>
      {opening}
      <div className={`${pageStyles.columns} ${pageStyles.inner}`}>
        <div className={pageStyles.mainColumn}>{arm}</div>
        <div className={pageStyles.rail}>{rail}</div>
      </div>
    </main>
  );
}
