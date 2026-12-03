'use server';

import type { RequestAdvisorAccessRequest } from '@easyesg/contracts';
import type { ApiOutcome } from '@/lib/api-outcome';
import { api } from '@/server/api/api-client';

/**
 * UC-198 — an advisory firm asks a company for access (task 116.7; FR-192). `POST /advisor/clients` answers **202 with
 * no body whatever it matched** (182/145), so the outcome carries nothing to read: the screen's success is one sentence
 * for every case. **Nothing to revalidate** — the firm's roster is S-40's, task 118.1's, and no screen in this app reads
 * the relationships yet.
 */
export async function requestClientAccessAction(
  input: RequestAdvisorAccessRequest,
): Promise<ApiOutcome<null>> {
  return api.post<RequestAdvisorAccessRequest, null>('/advisor/clients', input);
}
