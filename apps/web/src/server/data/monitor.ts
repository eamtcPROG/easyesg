import 'server-only';
import type { MonitorRelationship, OfficerLimit, ReportRequest, ReportWatcher } from '@easyesg/contracts';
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
/** The monitor's clients, the roster's read and the ask's. */
const MONITOR_CLIENTS_PATH = '/monitor/clients';

export type MonitorRosterRead =
  | { readonly status: typeof TENANT_READ.READY; readonly clients: readonly MonitorRelationship[] }
  | TenantReadRefusal;

export async function readMonitorRoster(): Promise<MonitorRosterRead> {
  const roster = await api.getList<MonitorRelationship>(MONITOR_CLIENTS_PATH);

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
    api.getList<MonitorRelationship>(MONITOR_CLIENTS_PATH),
    api.getList<OfficerLimit>('/monitor/officers'),
  ]);
  if (clients.status !== API_OUTCOME.Ok || limits.status !== API_OUTCOME.Ok) return null;
  return { clients: clients.value.items, limits: limits.value.items };
}

/**
 * S-46's read (task 247.2; FR-221): the monitor's open report requests, soonest due first — an officer's limited to their
 * assigned clients by the api — and its clients, of which the ask offers those whose access is active. Read in parallel;
 * the refusal and the failure are the roster's, since the two routes answer them alike.
 */
export type ReportRequestsRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly requests: readonly ReportRequest[];
      readonly clients: readonly MonitorRelationship[];
    }
  | TenantReadRefusal;

export async function readReportRequests(): Promise<ReportRequestsRead> {
  const [requests, clients] = await Promise.all([
    api.getList<ReportRequest>('/monitor/requests'),
    api.getList<MonitorRelationship>(MONITOR_CLIENTS_PATH),
  ]);
  if (isPermissionRefusal(requests) || isPermissionRefusal(clients)) return { status: TENANT_READ.FORBIDDEN };
  if (requests.status !== API_OUTCOME.Ok || clients.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };
  return { status: TENANT_READ.READY, requests: requests.value.items, clients: clients.value.items };
}

/**
 * The organizations following a report (task 247.2; FR-222): those whose request names it, read for S-07's notice. **A
 * failed read is no notice**, never an error over the step — the notice informs and the step does not depend on it; the
 * api answers an empty list for a report no request names (§12.5.6's task-247 row (f)).
 */
export async function readReportWatchers(reportId: string): Promise<readonly ReportWatcher[]> {
  const read = await api.getList<ReportWatcher>(`/reports/${encodeURIComponent(reportId)}/monitoring`);
  return read.status === API_OUTCOME.Ok ? read.value.items : [];
}
