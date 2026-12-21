import 'server-only';
import type { MonitoringAccessEntry, ReportOpening } from '@easyesg/contracts';
import { cache } from 'react';
import { API_OUTCOME, type ListResult } from '@/lib/api-outcome';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/** What the read of the monitoring organizations answers. */
export type MonitoringAccessRead =
  | { readonly status: typeof TENANT_READ.READY; readonly entries: readonly MonitoringAccessEntry[] }
  | TenantReadRefusal;

/**
 * S-16's *Monitoring* (tasks 246.2, 289; FR-218 … FR-220): every monitoring organization that asked to follow the
 * organization's reporting or may follow it — waiting, granted, declined — in the api's order, each with the monitor's
 * side read inside the monitor's own query. An Organization Administrator's read, which the api refuses anyone else.
 * Its arms and its `cache()` are `readClientAccess`'s, for the same reasons.
 */
export const readMonitoringAccess = cache(async (): Promise<MonitoringAccessRead> => {
  const outcome = await api.getList<MonitoringAccessEntry>('/monitoring-access');
  if (isPermissionRefusal(outcome)) return { status: TENANT_READ.FORBIDDEN };
  return outcome.status === API_OUTCOME.Ok
    ? { status: TENANT_READ.READY, entries: outcome.value.items }
    : { status: TENANT_READ.UNREACHABLE };
});

/**
 * One page of the record of who opened the organization's reports (task 246.2; FR-220 behaviour 3), newest first — every
 * monitoring organization's, or since task 289 one organization's alone, for its page. `null` where it could not be
 * read, which is the record's partial state alone: the entries beside it do not depend on it.
 */
export const readReportOpenings = async (window: {
  readonly page: number;
  readonly pageSize: number;
  /** The one organization whose openings are read; left out, everyone's. */
  readonly monitorOrganizationId?: string;
}): Promise<ListResult<ReportOpening> | null> => {
  const { monitorOrganizationId: monitor } = window;
  const outcome = await api.getList<ReportOpening>(
    monitor === undefined
      ? '/monitoring-access/openings'
      : `/monitoring-access/openings?monitorOrganizationId=${encodeURIComponent(monitor)}`,
    { page: window.page, onpage: window.pageSize },
  );
  return outcome.status === API_OUTCOME.Ok ? outcome.value : null;
};
