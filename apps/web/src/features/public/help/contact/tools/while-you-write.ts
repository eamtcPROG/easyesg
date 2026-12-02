import type { HelpArticleSummary } from '@easyesg/contracts';
import { searchFolded, type Locale } from '@easyesg/i18n';

/**
 * S-34's *While you write* (task 236; `architecture.md` §12.5.6's task-236 row (5)) — the articles whose title and
 * summary share the most distinct words with the question, **computed in the browser from the library the page read
 * once**, so nothing the reader types is sent anywhere before they send it. Words are folded as S-32's search folds them
 * (`searchFolded`), so a question typed without its diacritics still meets the article written with them.
 */
export const WHILE_YOU_WRITE = {
  /** Offered once the question holds this many words — enough to say what it is about. */
  QUESTION_WORDS: 10,
  /** A word shared counts from this length: shorter ones are the language's joints, shared by every text. */
  WORD_LENGTH: 4,
  /** As drawn: two answers at most. */
  LIMIT: 2,
} as const;

const WORD_BREAK = /[^\p{L}\p{N}]+/u;

const wordsOf = (input: { readonly text: string; readonly locale: Locale }): string[] =>
  searchFolded(input).split(WORD_BREAK).filter((word) => word !== '');

const significant = (words: readonly string[]): ReadonlySet<string> =>
  new Set(words.filter((word) => [...word].length >= WHILE_YOU_WRITE.WORD_LENGTH));

/**
 * At most two articles, most words shared first and the library's order between equals; none before the question holds
 * ten words, and none sharing no word. **Narrowed to the section's module where any article names it** — otherwise the
 * whole library is read, since a module nobody wrote about is no reason to offer nothing.
 */
export const whileYouWriteOf = (input: {
  readonly question: string;
  readonly articles: readonly HelpArticleSummary[];
  /** The section the reader chose, or `null`. */
  readonly module: string | null;
  readonly locale: Locale;
}): HelpArticleSummary[] => {
  const asked = wordsOf({ text: input.question, locale: input.locale });
  if (asked.length < WHILE_YOU_WRITE.QUESTION_WORDS) return [];
  const words = significant(asked);
  const { module } = input;
  const ofModule = module === null ? [] : input.articles.filter((article) => article.modules.includes(module));
  const candidates = ofModule.length === 0 ? input.articles : ofModule;
  return candidates
    .map((article, order) => {
      const own = significant(wordsOf({ text: `${article.title} ${article.summary}`, locale: input.locale }));
      return { article, order, shared: [...own].filter((word) => words.has(word)).length };
    })
    .filter((scored) => scored.shared > 0)
    .sort((a, b) => b.shared - a.shared || a.order - b.order)
    .slice(0, WHILE_YOU_WRITE.LIMIT)
    .map((scored) => scored.article);
};

/** The share of *yes*, as a whole percent — `null` until the month holds the votes S-33 shows (task 231). */
export const yesShareOf = (votes: HelpArticleSummary['votes']): number | null =>
  votes.yes === null || votes.votes === null || votes.votes === 0 ? null : Math.round((votes.yes / votes.votes) * 100);
