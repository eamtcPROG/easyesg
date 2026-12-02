'use server';

import type { HelpArticleVotes, HelpVoteAnswer, VoteHelpArticleRequest } from '@easyesg/contracts';
import { revalidatePath } from 'next/cache';
import type { ApiOutcome } from '@/lib/api-outcome';
import { HELP_LAYOUT_PATH } from '@/lib/revalidate-paths';
import { api } from '@/server/api/api-client';

/**
 * S-33's reading (task 230; `architecture.md` §12.5.6's task-230 row (2)) — posted by the page once it has loaded in a
 * browser, so a prefetch or a crawler counts nothing. The api counts it against the article and the day and names no
 * reader. **Its outcome is nobody's business**: a reading that failed to count is not something the reader can act on,
 * so nothing is answered and nothing is shown.
 */
export async function countReadingAction(input: { readonly articleKey: string }): Promise<void> {
  await api.post<undefined, undefined>(`/content/help/articles/${encodeURIComponent(input.articleKey)}/readings`, undefined);
}

/**
 * S-33's vote (task 231; §12.5.6's task-231 row (2)) — one press, one vote, counted in this request and answered with the
 * month's counts after it. **Its outcome is the reader's**, unlike the reading's: a press that counted nothing is theirs
 * to repeat, so the island says so.
 */
export async function voteAction(input: {
  readonly articleKey: string;
  readonly answer: HelpVoteAnswer;
}): Promise<ApiOutcome<HelpArticleVotes>> {
  return api.post<VoteHelpArticleRequest, HelpArticleVotes>(
    `/content/help/articles/${encodeURIComponent(input.articleKey)}/votes`,
    { answer: input.answer },
  );
}

/**
 * S-33's *Save this article for later* (task 235; `architecture.md` §12.5.6's task-235 row (5)) — a form's action, bound
 * to the article, so it works before the page hydrates. The api saves it for the session's account, idempotently, and
 * refuses an article not in force; **its outcome is the page's to show**: the help's layout is revalidated either way,
 * and the toggle and S-32's *Saved* read what the api now holds.
 */
export async function saveArticleAction(input: { readonly articleKey: string }): Promise<void> {
  await api.put<undefined, undefined>(`/account/saved-articles/${encodeURIComponent(input.articleKey)}`, undefined);
  revalidatePath(HELP_LAYOUT_PATH, 'layout');
}

/** Its reverse — unsaved whether or not the article is still in force, so a withdrawn one can be taken away. */
export async function unsaveArticleAction(input: { readonly articleKey: string }): Promise<void> {
  await api.delete(`/account/saved-articles/${encodeURIComponent(input.articleKey)}`);
  revalidatePath(HELP_LAYOUT_PATH, 'layout');
}
