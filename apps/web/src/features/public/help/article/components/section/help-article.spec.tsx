import { API_OUTCOME } from '@easyesg/contracts';
import { act, render, screen } from '@testing-library/react';
import { use } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readHelpArticle, readHelpArticleVotes, readHelpTopics } from '@/server/data/help-content';
import { readReaderReports, readSavedArticles } from '@/server/data/help-work';
import { HelpArticle } from './help-article';

/**
 * S-33's arms (tasks 77, 227): an article the library does not hold answers the not-found surface, any other failed
 * read the unavailable state, and a read article is read in the help's language the address chose (`architecture.md`
 * §12.5.6's task-227 row (2)) — with the account card for a visitor alone. The parts each read their own words, which
 * an async component cannot do under a client render, so each is drawn by a stand-in here and specified on its own.
 */
vi.mock('@/server/data/help-content', () => ({
  readHelpArticle: vi.fn(),
  readHelpTopics: vi.fn(),
  readHelpArticleVotes: vi.fn(),
}));
vi.mock('@/server/data/help-work', () => ({
  readReaderReports: vi.fn(),
  readSavedArticles: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));
vi.mock('../bar/article-bar', () => ({ ArticleBar: () => <nav>bar</nav> }));
vi.mock('../body/article-card', () => ({
  ArticleCard: ({ lang, foot }: { lang: string | undefined; foot: React.ReactNode }) => (
    <article>
      card {lang ?? 'page'}
      {foot}
    </article>
  ),
}));
vi.mock('../vote/article-vote', () => ({
  ArticleVote: ({ articleKey, votes }: { articleKey: string; votes: { votes: number | null } | null }) => (
    <p>
      vote {articleKey} {votes === null ? 'unread' : String(votes.votes)}
    </p>
  ),
}));
vi.mock('../side/article-contents', () => ({ ArticleContents: () => null }));
vi.mock('../side/article-applies-to', () => ({ ArticleAppliesTo: () => null }));
vi.mock('../rail/article-read-next', () => ({ ArticleReadNext: () => null }));
vi.mock('../rail/still-not-sure', () => ({ StillNotSure: () => null }));
vi.mock('../rail/save-toggle', () => ({
  SaveToggle: ({ saved }: { saved: boolean }) => <p>{saved ? 'toggle saved' : 'toggle unsaved'}</p>,
}));
vi.mock('../rail/save-for-later', () => ({
  SaveForLater: ({ save }: { save: React.ReactNode }) => <section>save card {save}</section>,
}));
// The card that asks where the fields stand suspends until `standing` answers, as the real one does until the api does.
const asking = vi.hoisted(() => ({ standing: Promise.resolve() }));
vi.mock('../rail/reader-work', () => ({
  ReaderWork: ({
    draft,
    fields,
    save,
  }: {
    draft: { report: { id: string } };
    fields: { label: string }[];
    save: React.ReactNode;
  }) => {
    use(asking.standing);
    return (
      <section>
        work {draft.report.id} {fields.map((field) => field.label).join(', ')} {save}
      </section>
    );
  },
}));
vi.mock('../rail/reader-work-loading', () => ({ ReaderWorkLoading: () => <p>work loading</p> }));
vi.mock('../../../shared/help-account-card', () => ({ HelpAccountCard: () => <p>account card</p> }));
vi.mock('../states/article-unavailable', () => ({ ArticleUnavailable: () => <p>unavailable</p> }));
vi.mock('../reading/article-reading', () => ({
  ArticleReading: ({ articleKey }: { articleKey: string }) => <p>reading {articleKey}</p>,
}));

const readArticle = vi.mocked(readHelpArticle);
const readTopics = vi.mocked(readHelpTopics);
const readVotes = vi.mocked(readHelpArticleVotes);
const readReports = vi.mocked(readReaderReports);
const readSaved = vi.mocked(readSavedArticles);

const REPORT = '0b6c5f0e-8a3e-4f43-9a51-2a1d7c3e9f10';
const aReport = (id: string, lastActivityAt: number) =>
  ({
    id,
    status: 'open',
    locked: false,
    lastActivityAt,
    subject: { entityName: 'Brutăria Lina', entityStatus: 'active', fiscalYear: 2026 },
  }) as never;
const list = <T,>(items: T[]) => ({ status: API_OUTCOME.Ok, value: { items, total: items.length }, messages: [] }) as never;

const ARTICLE = {
  key: 'energy',
  topic: 'figures',
  locale: 'ro' as const,
  module: 'B3',
  modules: ['B3'],
  taxonomyVersion: null,
  fields: [],
  readingMinutes: 1,
  publishedAt: null,
  title: 'Facturile de energie',
  summary: 'Pe scurt.',
  sections: [],
  related: [],
};

const draw = async (input: { requestedContent?: string; signedIn?: boolean; origin?: string }) =>
  render(
    await HelpArticle({
      articleKey: 'energy',
      page: 'en',
      // The address as the route hands it on, unawaited: `content` and `from` (Stage 4's close review).
      searchParams: Promise.resolve({ content: input.requestedContent, from: input.origin }),
      signedIn: input.signedIn ?? false,
    }),
  );

beforeEach(() => readVotes.mockResolvedValue({ status: API_OUTCOME.Ok, value: { yes: 20, votes: 21 }, messages: [] }));
afterEach(() => vi.clearAllMocks());

describe('HelpArticle (S-33; tasks 77, 227, 230, 231)', () => {
  it('reads the article in the help’s language the address chose, and marks it where it is not the page’s', async () => {
    readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: ARTICLE, messages: [] });
    readTopics.mockResolvedValue({ status: API_OUTCOME.Problem, problem: { type: 'about:blank', status: 500 } });
    await draw({ requestedContent: 'ro' });

    expect(readArticle).toHaveBeenCalledWith('energy', 'ro');
    expect(screen.getByRole('article')).toHaveTextContent('card ro');
    // Task 230: a read article mounts its reading, under its own key.
    expect(screen.getByText('reading energy')).toBeInTheDocument();
    // Task 231: the card's foot asks, with the month's counts read beside the article.
    expect(readVotes).toHaveBeenCalledWith('energy');
    expect(screen.getByRole('article')).toHaveTextContent('vote energy 21');
  });

  it('still asks where the month’s counts could not be read (task 231)', async () => {
    readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: ARTICLE, messages: [] });
    readTopics.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    readVotes.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    await draw({});
    expect(screen.getByText('vote energy unread')).toBeInTheDocument();
  });

  it('reads it in the page’s language where the address names none, or one not published', async () => {
    readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: { ...ARTICLE, locale: 'en' }, messages: [] });
    readTopics.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    await draw({ requestedContent: 'de' });

    expect(readArticle).toHaveBeenCalledWith('energy', 'en');
    expect(screen.getByRole('article')).toHaveTextContent('card page');
  });

  it('offers a visitor the account card, and a signed-in reader none', async () => {
    readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: ARTICLE, messages: [] });
    readTopics.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    const visitor = await draw({});
    expect(screen.getByText('account card')).toBeInTheDocument();
    visitor.unmount();

    await draw({ signedIn: true });
    expect(screen.queryByText('account card')).toBeNull();
  });

  it('answers the not-found surface for an article the library does not hold', async () => {
    readArticle.mockResolvedValue({ status: API_OUTCOME.Problem, problem: { type: 'about:blank', status: 404 } });
    readTopics.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    await expect(draw({})).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('draws its unavailable state for any other failed read', async () => {
    readArticle.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    readTopics.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    await draw({});
    expect(screen.getByText('unavailable')).toBeInTheDocument();
    // An article nobody could read is not counted as read (task 230).
    expect(screen.queryByText(/^reading /)).toBeNull();
  });

  describe('the reader’s work (task 235)', () => {
    const WITH_FIELDS = {
      ...ARTICLE,
      fields: [
        { key: 'GrossScope1GreenhouseGasEmissions', label: 'Scope 1' },
        { key: 'GrossLocationBasedScope2GreenhouseGasEmissions', label: 'Scope 2' },
      ],
    };

    beforeEach(() => {
      readTopics.mockResolvedValue({ status: API_OUTCOME.Unreachable });
      readReports.mockResolvedValue(list([aReport('other', 9_000), aReport(REPORT, 1_000)]));
      readSaved.mockResolvedValue(list([{ key: 'energy', savedAt: 1 }]));
    });

    it('hands the draft the origin names and the article’s fields to the card, with the toggle saved', async () => {
      asking.standing = Promise.resolve();
      readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: WITH_FIELDS, messages: [] });
      await act(async () => {
        await draw({ signedIn: true, origin: `/reports/${REPORT}/B3` });
      });

      expect(screen.getByText(`work ${REPORT} Scope 1, Scope 2`)).toBeInTheDocument();
      expect(screen.getByText('toggle saved')).toBeInTheDocument();
      expect(screen.queryByText(/save card/)).toBeNull();
    });

    it('draws the article while the card is still asking where the fields stand (task 275.3)', async () => {
      asking.standing = new Promise(() => undefined);
      readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: WITH_FIELDS, messages: [] });
      await draw({ signedIn: true });

      expect(screen.getByRole('article')).toHaveTextContent('card');
      expect(screen.getByText('work loading')).toBeInTheDocument();
    });

    it('draws the toggle on its own card, with nothing to wait for, where the article names no field', async () => {
      readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: ARTICLE, messages: [] });
      readSaved.mockResolvedValue({ status: API_OUTCOME.Unreachable });
      await draw({ signedIn: true });

      expect(screen.queryByText(/^work /)).toBeNull();
      expect(screen.getByText('save card')).toHaveTextContent('toggle unsaved');
    });

    it('draws it so too where the reader has no draft, or their reports cannot be read', async () => {
      readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: WITH_FIELDS, messages: [] });
      readReports.mockResolvedValue(list([]));
      const none = await draw({ signedIn: true });
      expect(screen.queryByText(/^work /)).toBeNull();
      expect(screen.getByText('save card')).toBeInTheDocument();
      none.unmount();

      readReports.mockResolvedValue({ status: API_OUTCOME.Unreachable });
      await draw({ signedIn: true });
      expect(screen.queryByText(/^work /)).toBeNull();
      expect(screen.getByText('save card')).toBeInTheDocument();
    });

    it('asks a visitor’s page for none of the work', async () => {
      readArticle.mockResolvedValue({ status: API_OUTCOME.Ok, value: WITH_FIELDS, messages: [] });
      await draw({ origin: `/reports/${REPORT}/B3` });
      expect(readReports).not.toHaveBeenCalled();
      expect(readSaved).not.toHaveBeenCalled();
      expect(screen.queryByText(/save card|^work /)).toBeNull();
    });
  });
});
