import { cache } from 'react';
import type {
  ChosenHelpSearch,
  HelpArticle,
  HelpArticleSummary,
  HelpArticleVotes,
  HelpDownload,
  HelpTopic,
} from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { api } from '@/server/api/api-client';

/**
 * FR-61's published help content, read with no session (task 76's routes; task 77, UC-180, UC-181) — what S-32 and
 * S-33 render. **The language is in the address**, never negotiated: the help centre reads in the page's locale, and an
 * item with no text in it comes back in Romanian, saying so in its own `locale`.
 *
 * `cache()`d per request, so a page and its metadata read one library.
 */
export const readHelpTopics = cache((locale: Locale) =>
  api.getList<HelpTopic>(`/content/help/topics?locale=${locale}`),
);

export const readHelpArticles = cache((locale: Locale) =>
  api.getList<HelpArticleSummary>(`/content/help/articles?locale=${locale}`),
);

export const readHelpArticle = cache((key: string, locale: Locale) =>
  api.get<HelpArticle>(`/content/help/articles/${encodeURIComponent(key)}?locale=${locale}`),
);

/** S-32's *Asked most this month* (task 230): up to five articles, most read over the last thirty days first. */
export const readMostReadArticles = cache((locale: Locale) =>
  api.getList<HelpArticleSummary>(`/content/help/most-read?locale=${locale}`),
);

/** S-33's *Did this answer your question?* (task 231): the article's counts this month, both `null` until 20 votes. */
export const readHelpArticleVotes = cache((key: string) =>
  api.get<HelpArticleVotes>(`/content/help/articles/${encodeURIComponent(key)}/votes`),
);

/** S-32's *Others searched for* (task 232): up to five searches an operator chose for this language, in the order chosen. */
export const readChosenSearches = cache((locale: Locale) =>
  api.getList<ChosenHelpSearch>(`/content/help/searches/chosen?locale=${locale}`),
);

/**
 * S-32's *Take away with you* and *Free to download* (task 234): each download in force, in order, its title and its
 * file in the help's language — every download has each, so none falls back.
 */
export const readHelpDownloads = cache((locale: Locale) =>
  api.getList<HelpDownload>(`/content/help/downloads?locale=${locale}`),
);
