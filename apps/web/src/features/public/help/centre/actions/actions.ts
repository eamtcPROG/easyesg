'use server';

import type { RecordHelpSearchRequest, ReportUnansweredSearchRequest } from '@easyesg/contracts';
import type { ApiOutcome } from '@/lib/api-outcome';
import { api } from '@/server/api/api-client';

/**
 * S-32's search, recorded once its results have loaded in a browser (task 232; `architecture.md` §12.5.6's task-232 row
 * (2)) — the words, the help's language and how many articles the page kept, naming no reader. **Its outcome is nobody's
 * business**, the reading's reason: a search that failed to record is nothing the reader can act on.
 */
export async function recordSearchAction(input: RecordHelpSearchRequest): Promise<void> {
  await api.post<RecordHelpSearchRequest, undefined>('/content/help/searches', input);
}

/**
 * *Nothing here answered it?* (row (3)) — what the reader typed, naming no reader. **Its outcome is the reader's**: words
 * that were not recorded are theirs to send again, so the card says so.
 */
export async function reportUnansweredAction(input: ReportUnansweredSearchRequest): Promise<ApiOutcome<undefined>> {
  return api.post<ReportUnansweredSearchRequest, undefined>('/content/help/unanswered', input);
}
