'use server';

import type { MonitorRequestAnswer, RequestMonitorAccessRequest } from '@easyesg/contracts';
import { revalidatePath } from 'next/cache';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { MONITOR_CLIENTS_PATH } from '@/lib/revalidate-paths';
import { api } from '@/server/api/api-client';

/**
 * UC-218 — a monitoring organization asks a company to let it follow its reporting (task 245.3; FR-215).
 * `POST /monitor/clients` **answers which happened** (`architecture.md` §12.5.6's task-245 row (5)): `requested` where
 * the name and the address matched a company, `invited` where the request waits and the address was invited to
 * register. Either is a new entry on S-44, which is revalidated.
 */
export async function addMonitorClientAction(
  input: RequestMonitorAccessRequest,
): Promise<ApiOutcome<MonitorRequestAnswer>> {
  const outcome = await api.post<RequestMonitorAccessRequest, MonitorRequestAnswer>('/monitor/clients', input);
  if (outcome.status === API_OUTCOME.Ok) revalidatePath(MONITOR_CLIENTS_PATH, 'page');
  return outcome;
}
