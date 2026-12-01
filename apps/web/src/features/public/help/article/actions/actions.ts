'use server';

import type { HelpArticleVotes, HelpVoteAnswer, VoteHelpArticleRequest } from '@easyesg/contracts';
import type { ApiOutcome } from '@/lib/api-outcome';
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
