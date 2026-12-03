'use server';

import type { RequestAdvisorAccessRequest } from '@easyesg/contracts';
import { revalidatePath } from 'next/cache';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { CLIENTS_PATH } from '@/lib/revalidate-paths';
import { api } from '@/server/api/api-client';

/**
 * UC-198 — an advisory firm asks a company for access (task 116.7; FR-192). `POST /advisor/clients` answers **202 with
 * no body whatever it matched** (182/145), so the outcome carries nothing to read: the screen's success is one sentence
 * for every case. **S-40 is revalidated on success** (task 118.1): a request that matched a company is on the roster as
 * *pending*, and the counter beside the form counts it.
 */
export async function requestClientAccessAction(
  input: RequestAdvisorAccessRequest,
): Promise<ApiOutcome<null>> {
  const outcome = await api.post<RequestAdvisorAccessRequest, null>('/advisor/clients', input);
  if (outcome.status === API_OUTCOME.Ok) revalidatePath(CLIENTS_PATH, 'page');
  return outcome;
}
