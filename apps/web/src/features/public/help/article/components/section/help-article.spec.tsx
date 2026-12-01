import { API_OUTCOME } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readHelpArticle, readHelpArticleVotes, readHelpTopics } from '@/server/data/help-content';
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
vi.mock('../../../shared/help-account-card', () => ({ HelpAccountCard: () => <p>account card</p> }));
vi.mock('../states/article-unavailable', () => ({ ArticleUnavailable: () => <p>unavailable</p> }));
vi.mock('../reading/article-reading', () => ({
  ArticleReading: ({ articleKey }: { articleKey: string }) => <p>reading {articleKey}</p>,
}));

const readArticle = vi.mocked(readHelpArticle);
const readTopics = vi.mocked(readHelpTopics);
const readVotes = vi.mocked(readHelpArticleVotes);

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

const draw = async (input: { requestedContent?: string; signedIn?: boolean }) =>
  render(
    await HelpArticle({
      articleKey: 'energy',
      page: 'en',
      requestedContent: input.requestedContent,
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
});
