import type { HelpArticleSummary, SavedHelpArticle } from '@easyesg/contracts';

/**
 * S-32's *Saved* (task 235; `architecture.md` §12.5.6's task-235 row (6)): every article the account saved, newest saved
 * first as the api lists them, each as the library serves it in the help's language. The api lists only articles in
 * force; one the library read does not hold is left out rather than drawn with no title.
 */
export const savedArticlesOf = (input: {
  readonly saved: readonly SavedHelpArticle[];
  readonly library: readonly HelpArticleSummary[];
}): readonly HelpArticleSummary[] => {
  const byKey = new Map(input.library.map((article) => [article.key, article]));
  return input.saved.flatMap((entry) => {
    const article = byKey.get(entry.key);
    return article === undefined ? [] : [article];
  });
};
