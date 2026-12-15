'use server';

import type { AskForReportRequest, ReportRequest, ReportTermsRequest } from '@easyesg/contracts';
import { revalidatePath } from 'next/cache';
import { API_OUTCOME, mapOutcome, type ApiOutcome } from '@/lib/api-outcome';
import { MONITOR_REQUESTS_PATH } from '@/lib/revalidate-paths';
import { api } from '@/server/api/api-client';

/**
 * S-46's writes (task 247.2; FR-221; UC-225, UC-226): the ask, the change and the withdrawal. Every rule is the api's —
 * the access granted, one open request per year, an officer's assigned clients, a due date not before today in
 * Chișinău — and its refusal travels back as received. **A done act redraws S-46**, whose list it changed; nothing is
 * returned, the list being read again.
 */

const done = (outcome: ApiOutcome<unknown>): ApiOutcome<null> => {
  if (outcome.status === API_OUTCOME.Ok) revalidatePath(MONITOR_REQUESTS_PATH, 'page');
  return mapOutcome(outcome, () => null);
};

/** UC-225 — the companies ticked asked for their report, one request each, all recorded or none. */
export async function askForReportAction(input: { readonly ask: AskForReportRequest }): Promise<ApiOutcome<null>> {
  return done(await api.postList<AskForReportRequest, ReportRequest>('/monitor/requests', input.ask));
}

/** UC-226 — what one request asks, changed; a named report that no longer answers stops being named. */
export async function changeReportRequestAction(input: {
  readonly requestId: string;
  readonly terms: ReportTermsRequest;
}): Promise<ApiOutcome<null>> {
  return done(
    await api.post<ReportTermsRequest, ReportRequest>(
      `/monitor/requests/${encodeURIComponent(input.requestId)}/change`,
      input.terms,
    ),
  );
}

/** UC-226 — a request withdrawn; a report named in answer stops being shared. */
export async function withdrawReportRequestAction(input: { readonly requestId: string }): Promise<ApiOutcome<null>> {
  return done(
    await api.post<undefined, ReportRequest>(`/monitor/requests/${encodeURIComponent(input.requestId)}/withdraw`, undefined),
  );
}
