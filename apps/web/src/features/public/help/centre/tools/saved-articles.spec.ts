import type { HelpArticleSummary } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { savedArticlesOf } from './saved-articles';

const article = (key: string, topicKey: string, modules: string[]): HelpArticleSummary => ({
    key,
    topic: topicKey,
    locale: 'ro',
    title: key,
    summary: key,
    module: modules.join(', '),
    modules,
    readingMinutes: 2,
    publishedAt: 1_000,
    votes: { yes: null, votes: null },
});

const articles = [
  article('headcount', 'people', ['B8']),
  article('contracts', 'people', ['B8']),
  article('electricity', 'energy', ['B3']),
  article('unavailable', 'energy', ['B3', 'B8']),
  article('turnover', 'people', ['B8', 'C5']),
  article('general', 'people', []),
];

describe('savedArticlesOf', () => {
  it('is the saved articles in the api’s order, as the library serves them, leaving out one it does not hold', () => {
    const saved = [
      { key: 'turnover', savedAt: 3_000 },
      { key: 'withdrawn', savedAt: 2_000 },
      { key: 'electricity', savedAt: 1_000 },
    ];
    expect(savedArticlesOf({ saved, library: articles }).map((a) => a.key)).toEqual(['turnover', 'electricity']);
    expect(savedArticlesOf({ saved: [], library: articles })).toEqual([]);
  });
});
