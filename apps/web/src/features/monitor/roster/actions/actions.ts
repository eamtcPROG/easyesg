'use server';

import type { MonitorRelationship } from '@easyesg/contracts';
import { revalidatePath } from 'next/cache';
import { API_OUTCOME, mapOutcome, type ApiOutcome } from '@/lib/api-outcome';
import { MONITOR_CLIENTS_PATH } from '@/lib/revalidate-paths';
import { api } from '@/server/api/api-client';

/**
 * UC-220 — the monitor ends a relationship or withdraws a request (task 245.1's act, offered on S-44 by task 245.3;
 * FR-217). One act either way: `POST /monitor/clients/{id}/end` takes an active or a pending relationship to `ended`,
 * and every rule is the api's — the Administrator's role and the state. **Only an ending redraws** S-44, whose entry
 * becomes an ended record.
 */
export async function endMonitorRelationshipAction(input: {
  readonly relationshipId: string;
}): Promise<ApiOutcome<null>> {
  const outcome = await api.post<undefined, MonitorRelationship>(
    `/monitor/clients/${encodeURIComponent(input.relationshipId)}/end`,
    undefined,
  );
  if (outcome.status === API_OUTCOME.Ok) revalidatePath(MONITOR_CLIENTS_PATH, 'page');
  return mapOutcome(outcome, () => null);
}
