'use server';

import type { AdvisorRelationship } from '@easyesg/contracts';
import { revalidatePath } from 'next/cache';
import { API_OUTCOME, mapOutcome, type ApiOutcome } from '@/lib/api-outcome';
import { CLIENTS_PATH } from '@/lib/revalidate-paths';
import { api } from '@/server/api/api-client';

/**
 * UC-200 — the firm ends an engagement or withdraws a request (task 116.8's act, offered on S-40 by task 118.1; FR-194).
 * One act either way: `POST /advisor/clients/{id}/end` takes an active or a pending relationship to `ended`, and every
 * rule is the api's — the role, the state and the client's notice (FR-203). **Only an ending redraws** the roster, whose
 * entry turns into an ended record and gives back its place against the quota (182/149).
 */
export async function endEngagementAction(input: { readonly relationshipId: string }): Promise<ApiOutcome<null>> {
  const outcome = await api.post<undefined, AdvisorRelationship>(
    `/advisor/clients/${encodeURIComponent(input.relationshipId)}/end`,
    undefined,
  );
  if (outcome.status === API_OUTCOME.Ok) revalidatePath(CLIENTS_PATH, 'page');
  return mapOutcome(outcome, () => null);
}
