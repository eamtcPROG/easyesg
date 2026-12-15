import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import { API_OUTCOME } from '@/lib/api-outcome';
import { voteAction } from '../../actions/actions';
import { ArticleVote } from './article-vote';

/**
 * S-33's *Did this answer your question?* (task 231; `architecture.md` §12.5.6's task-231 row (4)): a press locks both
 * buttons before the api answers and a counted vote keeps them locked, so a second press sends nothing; the month's line
 * only where the api serves counts, the vote's own answer replacing the page's; a *no* offers *Write to support*; a
 * failed vote gives the buttons back.
 */
vi.mock('../../actions/actions', () => ({ voteAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  // An address as next-intl writes one: the path, then the query where there is one (task 236 gave the link a query).
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string | { pathname: string; query: Record<string, string> };
    children: React.ReactNode;
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}${Object.keys(href.query).length === 0 ? '' : `?${new URLSearchParams(href.query).toString()}`}`
      }
      {...rest}
    >
      {children}
    </a>
  ),
}));

const vote = vi.mocked(voteAction);
const copy = en.help.article.vote;
const HIDDEN = { yes: null, votes: null };

const draw = (votes: { yes: number | null; votes: number | null } | null, origin: string | null = null) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ArticleVote articleKey="energy" votes={votes} origin={origin} />
    </NextIntlClientProvider>,
  );

beforeEach(() => vi.clearAllMocks());

describe('ArticleVote (S-33; task 231)', () => {
  it('asks with no line until the month has its counts, and draws the line once it has', () => {
    const hidden = draw(HIDDEN);
    expect(screen.getByRole('heading', { name: copy.question })).toBeInTheDocument();
    expect(screen.queryByText(/answers this month were yes/)).toBeNull();
    hidden.unmount();

    const unread = draw(null);
    expect(screen.queryByText(/answers this month were yes/)).toBeNull();
    expect(screen.getByRole('button', { name: copy.yes })).toBeEnabled();
    unread.unmount();

    draw({ yes: 312, votes: 341 });
    expect(screen.getByText('312 of 341 answers this month were yes')).toBeInTheDocument();
  });

  it('counts one press, locks both buttons, and shows the counts the vote answered', async () => {
    vote.mockResolvedValue({ status: API_OUTCOME.Ok, value: { yes: 13, votes: 20 }, messages: [] });
    draw(HIDDEN);
    await userEvent.click(screen.getByRole('button', { name: copy.yes }));

    expect(vote.mock.calls).toEqual([[{ articleKey: 'energy', answer: 'yes' }]]);
    expect(screen.getByRole('button', { name: copy.yes })).toBeDisabled();
    expect(screen.getByRole('button', { name: copy.yes })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: copy.no })).toBeDisabled();
    expect(screen.getByText('13 of 20 answers this month were yes')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(copy.thanks);
    expect(screen.queryByRole('link', { name: copy.write })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: copy.no }));
    expect(vote).toHaveBeenCalledTimes(1);
  });

  it('locks both buttons while the vote is on its way, so a second press sends nothing', async () => {
    let answer: (value: Awaited<ReturnType<typeof voteAction>>) => void = () => undefined;
    vote.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    draw(HIDDEN);
    await userEvent.click(screen.getByRole('button', { name: copy.no }));
    await userEvent.click(screen.getByRole('button', { name: copy.yes }));
    expect(vote).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: copy.yes })).toBeDisabled();
    answer({ status: API_OUTCOME.Ok, value: HIDDEN, messages: [] });
    expect(await screen.findByRole('link', { name: copy.write })).toHaveAttribute('href', '/help/contact');
  });

  it('offers Write to support after a no', async () => {
    vote.mockResolvedValue({ status: API_OUTCOME.Ok, value: HIDDEN, messages: [] });
    draw(HIDDEN);
    await userEvent.click(screen.getByRole('button', { name: copy.no }));
    expect(screen.getByRole('status')).toHaveTextContent(copy.sorry);
    expect(screen.getByRole('link', { name: copy.write })).toHaveAttribute('href', '/help/contact');
  });

  it('carries where the help was opened from to Write to support (task 236)', async () => {
    vote.mockResolvedValue({ status: API_OUTCOME.Ok, value: HIDDEN, messages: [] });
    draw(HIDDEN, '/reports/0b5c1f2e-1111-4a5b-9c0d-1234567890ab/B3');
    await userEvent.click(screen.getByRole('button', { name: copy.no }));
    expect(screen.getByRole('link', { name: copy.write })).toHaveAttribute(
      'href',
      '/help/contact?from=%2Freports%2F0b5c1f2e-1111-4a5b-9c0d-1234567890ab%2FB3',
    );
  });

  it('says a failed vote counted nothing and gives the buttons back', async () => {
    vote.mockResolvedValueOnce({ status: API_OUTCOME.Unreachable });
    draw(HIDDEN);
    await userEvent.click(screen.getByRole('button', { name: copy.yes }));
    expect(screen.getByRole('status')).toHaveTextContent(copy.failed);
    expect(screen.getByRole('button', { name: copy.yes })).toBeEnabled();
    expect(screen.getByRole('button', { name: copy.no })).toBeEnabled();

    vote.mockResolvedValueOnce({ status: API_OUTCOME.Ok, value: HIDDEN, messages: [] });
    await userEvent.click(screen.getByRole('button', { name: copy.yes }));
    expect(vote).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent(copy.thanks);
  });
});
