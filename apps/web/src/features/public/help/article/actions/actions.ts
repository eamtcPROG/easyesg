'use server';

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
