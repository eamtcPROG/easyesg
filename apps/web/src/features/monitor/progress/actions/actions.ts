'use server';

import type { RemindLateClientsRequest } from '@easyesg/contracts';
import { revalidatePath } from 'next/cache';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { MONITOR_PROGRESS_PATH } from '@/lib/revalidate-paths';
import { api } from '@/server/api/api-client';

/**
 * UC-233 — the late companies ticked on S-47 reminded (task 251.2; FR-228; `architecture.md` §12.5.6's task-251 row (4)).
 * Every rule is the api's — an officer within their assigned clients, each request overdue, none reminded in the last
 * 24 hours, all of them or none — and its refusal travels back as received. `POST /monitor/requests/reminders` answers 204, so the outcome
 * carries nothing; **a done act redraws S-47**, whose rows now say when each was reminded.
 */
export async function remindLateClientsAction(input: {
  readonly reminder: RemindLateClientsRequest;
}): Promise<ApiOutcome<null>> {
  const outcome = await api.post<RemindLateClientsRequest, null>('/monitor/requests/reminders', input.reminder);
  if (outcome.status === API_OUTCOME.Ok) revalidatePath(MONITOR_PROGRESS_PATH, 'page');
  return outcome;
}
