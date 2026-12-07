import 'server-only';
import type { MonitorRelationship, OfficerLimit } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/**
 * The monitoring organization's reads (task 245.3; FR-214, FR-216): S-44's roster and S-16's officer half.
 * `advisor-workspace.ts`'s split — this file knows the routes and what their failures mean, and each screen's `tools/`
 * knows what the data means.
 *
 * **The roster is every member's** (`architecture.md` §12.5.6's task-245 row (12)): the Administrator reads it whole and
 * an officer limited to their assigned clients, the api deciding which. So its one refusal is an organization that is
 * no monitor, 403 `insufficient-role` — `TENANT_READ.FORBIDDEN`, which S-44 draws as *not a monitoring organization*.
 */
export type MonitorRosterRead =
  | { readonly status: typeof TENANT_READ.READY; readonly clients: readonly MonitorRelationship[] }
  | TenantReadRefusal;

export async function readMonitorRoster(): Promise<MonitorRosterRead> {
  const roster = await api.getList<MonitorRelationship>('/monitor/clients');

  if (isPermissionRefusal(roster)) return { status: TENANT_READ.FORBIDDEN };
  if (roster.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };
  return { status: TENANT_READ.READY, clients: roster.value.items };
}

/**
 * What S-16's officer half reads (task 245.3; FR-214): the monitor's clients and every limited officer's clients, one read
 * each and in parallel. `null` where either could not be read — the list of people does not depend on them, so it is the
 * *Clients* column's partial state and not the screen's, as `readFirmStaff`'s is.
 */
export async function readMonitorStaff(): Promise<{
  readonly clients: readonly MonitorRelationship[];
  readonly limits: readonly OfficerLimit[];
} | null> {
  const [clients, limits] = await Promise.all([
    api.getList<MonitorRelationship>('/monitor/clients'),
    api.getList<OfficerLimit>('/monitor/officers'),
  ]);
  if (clients.status !== API_OUTCOME.Ok || limits.status !== API_OUTCOME.Ok) return null;
  return { clients: clients.value.items, limits: limits.value.items };
}
