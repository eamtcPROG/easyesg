import 'server-only';
import type { MonitoringAccessEntry, ReportOpening } from '@easyesg/contracts';
import { API_OUTCOME, type ListResult } from '@/lib/api-outcome';
import { api } from '../api/api-client';

/**
 * S-16's *Monitoring access* (task 246.2; FR-218 … FR-220): every monitoring organization that asked to follow the
 * organization's reporting or may follow it — waiting, granted, declined — in the api's order, each with the monitor's
 * side read inside the monitor's own query. An Organization Administrator's read, which the api refuses anyone else.
 * `null` where it could not be read, which is the region's partial state alone: the people above it do not depend on it.
 */
export const readMonitoringAccess = async (): Promise<readonly MonitoringAccessEntry[] | null> => {
  const outcome = await api.getList<MonitoringAccessEntry>('/monitoring-access');
  return outcome.status === API_OUTCOME.Ok ? outcome.value.items : null;
};

/**
 * One page of the record of who opened the organization's report (task 246.2; FR-220 behaviour 3), newest first. `null`
 * where it could not be read, which is the record's partial state alone.
 */
export const readReportOpenings = async (window: {
  readonly page: number;
  readonly pageSize: number;
}): Promise<ListResult<ReportOpening> | null> => {
  const outcome = await api.getList<ReportOpening>('/monitoring-access/openings', {
    page: window.page,
    onpage: window.pageSize,
  });
  return outcome.status === API_OUTCOME.Ok ? outcome.value : null;
};
