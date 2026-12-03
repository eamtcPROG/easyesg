import 'server-only';
import type { AdvisorRelationship, StaffScope } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';

/**
 * What S-16's firm half reads (task 116.6; FR-191): the firm's open clients — those a staff scope may name, waiting or
 * granted (§12.5.6's task-116 row (7)) — and every member's scope, in one read each and in parallel. `null` where
 * either could not be read: the list of people does not depend on them, so it is the *Clients* column's partial state
 * and not the screen's.
 */
export async function readFirmStaff(): Promise<{
  readonly clients: readonly AdvisorRelationship[];
  readonly scopes: readonly StaffScope[];
} | null> {
  const [clients, scopes] = await Promise.all([
    api.getList<AdvisorRelationship>('/advisor/clients'),
    api.getList<StaffScope>('/advisor/staff'),
  ]);
  if (clients.status !== API_OUTCOME.Ok || scopes.status !== API_OUTCOME.Ok) return null;
  return { clients: clients.value.items, scopes: scopes.value.items };
}
