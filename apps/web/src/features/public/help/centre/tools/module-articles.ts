import type { HelpArticleSummary } from '@easyesg/contracts';
import type { LibraryGroup } from './help-library';

/** How many of the module's articles *Because you have a draft open* names (the owner's answer, task 235). */
const MODULE_ARTICLES = 3;

/**
 * The articles *Because you have a draft open* names under the draft (task 235; `architecture.md` §12.5.6's task-235
 * row (3)): at most three whose modules name the step's, in the library's order — topic by topic, as the library groups
 * them. None where the draft names no module.
 */
export const moduleArticlesOf = (input: {
  /** The whole library, as `libraryOf` groups it. */
  readonly groups: readonly LibraryGroup[];
  readonly module: string | null;
}): readonly HelpArticleSummary[] => {
  const { module } = input;
  if (module === null) return [];
  return input.groups
    .flatMap((group) => group.articles)
    .filter((article) => article.modules.includes(module))
    .slice(0, MODULE_ARTICLES);
};
