import type { HelpArticleSummary, HelpTopic } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { libraryOf } from './help-library';
import { moduleArticlesOf } from './module-articles';

const topic = (key: string): HelpTopic => ({ key, locale: 'ro', title: key, summary: key });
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

// The library orders topics as the read lists them.
const topics = [topic('energy'), topic('people')];
const articles = [
  article('headcount', 'people', ['B8']),
  article('contracts', 'people', ['B8']),
  article('electricity', 'energy', ['B3']),
  article('unavailable', 'energy', ['B3', 'B8']),
  article('turnover', 'people', ['B8', 'C5']),
  article('general', 'people', []),
];
const { groups } = libraryOf({ topics, articles, topic: null, query: '', locale: 'ro' });

describe('moduleArticlesOf', () => {
  it('names at most three of the module’s articles, topic by topic in the library’s order', () => {
    expect(moduleArticlesOf({ groups, module: 'B8' }).map((a) => a.key)).toEqual(['unavailable', 'headcount', 'contracts']);
    expect(moduleArticlesOf({ groups, module: 'C5' }).map((a) => a.key)).toEqual(['turnover']);
  });

  it('names none for no module, or one no article names', () => {
    expect(moduleArticlesOf({ groups, module: null })).toEqual([]);
    expect(moduleArticlesOf({ groups, module: 'B11' })).toEqual([]);
  });
});
