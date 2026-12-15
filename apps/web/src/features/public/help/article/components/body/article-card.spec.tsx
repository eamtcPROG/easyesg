import type { HelpArticle } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ArticleCard } from './article-card';

/**
 * S-33's article in the language it came in (tasks 77, 227; UC-181; WCAG 2.2 3.1.2): an article the store holds only
 * in Romanian is served to an English reader in Romanian, and every part of it — the module, the title, the short
 * answer, each heading and each body — says so in `lang`, while the page's own words around it stay in the page's
 * language. The browser suite cannot reach this arm: every seeded article is written in all three languages.
 */
vi.mock('next-intl/server', () => ({
  getTranslations: () =>
    Promise.resolve((key: string, values?: Record<string, unknown>) =>
      values === undefined ? key : `${key} ${Object.values(values).join(' ')}`,
    ),
  // The request's formatter, whose zone is Chișinău's (`i18n/request.ts`): the card hands it the instant and a format.
  getFormatter: () =>
    Promise.resolve({ dateTime: (date: Date, format: string) => `${format} ${date.toISOString()}` }),
}));

const ARTICLE: HelpArticle = {
  key: 'energy',
  topic: 'figures',
  locale: 'ro',
  module: 'B3',
  modules: ['B3'],
  taxonomyVersion: '2026-05-01',
  fields: [],
  readingMinutes: 3,
  publishedAt: Date.UTC(2026, 7, 3, 22, 30),
  title: 'Facturile de energie',
  summary: 'Pe scurt.',
  sections: [
    { heading: 'Pragurile', body: 'Calculul **începe** din facturi.', disclosed: false, summary: null },
    { heading: 'Detaliul', body: 'Un detaliu.', disclosed: true, summary: 'Rândul de sub titlu' },
    { heading: 'Atenție aici', body: '> [!WARNING]\n> Nu introduceți zero.', disclosed: false, summary: null },
  ],
  related: [],
};

describe('ArticleCard (S-33; tasks 77, 227, 229)', () => {
  it('marks every part of an article that fell back to Romanian, and none of the page’s own words', async () => {
    render(await ArticleCard({ article: ARTICLE, lang: 'ro', foot: null }));

    for (const words of ['B3', 'Facturile de energie', 'Pe scurt.', 'Pragurile', 'Detaliul', 'Rândul de sub titlu', 'Un detaliu.']) {
      expect(screen.getByText(words).closest('[lang]')).toHaveAttribute('lang', 'ro');
    }
    expect(screen.getByText('începe').closest('[lang]')).toHaveAttribute('lang', 'ro');
    // The page's words are not the article's: the short answer's name and the disclosed row's *Show*.
    expect(screen.getByRole('heading', { name: 'shortAnswer' }).closest('[lang]')).toBeNull();
    expect(screen.getByText('show').closest('[lang]')).toBeNull();
    expect(screen.getByText('read 3').closest('[lang]')).toBeNull();
    expect(screen.getByText('warning').closest('[lang]')).toHaveAttribute('lang', 'ro');
  });

  it('says its reading time and the day its revision was published, worded by the request’s formatter (task 229)', async () => {
    render(await ArticleCard({ article: ARTICLE, lang: undefined, foot: null }));
    const meta = screen.getByRole('list');
    expect(meta).toHaveTextContent('read 3');
    // The instant itself, in the named long format — the formatter carries the platform's zone, so the day is Chișinău's.
    expect(meta).toHaveTextContent('updated long 2026-08-03T22:30:00.000Z');
  });

  it('leaves the day out where the store kept no publication time', async () => {
    render(await ArticleCard({ article: { ...ARTICLE, publishedAt: null }, lang: undefined, foot: null }));
    expect(screen.getByRole('list')).not.toHaveTextContent('updated');
  });

  it('draws a disclosed section’s one line on its row, and a warning named by its word (task 229)', async () => {
    render(await ArticleCard({ article: ARTICLE, lang: undefined, foot: null }));
    expect(screen.getByText('Un detaliu.').closest('details')?.querySelector('summary')).toHaveTextContent(
      'DetaliulRândul de sub titlushow',
    );
    expect(screen.getByText('Nu introduceți zero.').parentElement).toHaveTextContent('warningNu introduceți zero.');
  });

  it('marks nothing where the article is in the page’s language', async () => {
    const { container } = render(await ArticleCard({ article: ARTICLE, lang: undefined, foot: null }));
    expect(container.querySelector('[lang]')).toBeNull();
  });

  it('puts the summary above the sections as the short answer, and draws a disclosed section as a row to open', async () => {
    render(await ArticleCard({ article: ARTICLE, lang: undefined, foot: null }));

    const answer = screen.getByRole('heading', { name: 'shortAnswer' }).parentElement;
    expect(answer).toHaveTextContent('Pe scurt.');
    // A heading, never a landmark: a region would share its name with a section an editor heads the same way.
    expect(screen.queryByRole('region', { name: 'shortAnswer' })).toBeNull();
    expect(answer?.compareDocumentPosition(screen.getByRole('heading', { name: 'Pragurile' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const disclosed = screen.getByText('Un detaliu.').closest('details');
    expect(disclosed).not.toBeNull();
    expect(disclosed).not.toHaveAttribute('open');
    expect(disclosed?.querySelector('summary h2')).toHaveTextContent('Detaliul');
  });
});
