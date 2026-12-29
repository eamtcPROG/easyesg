import 'server-only';
import type { ListedReport, ListedReportingPeriod, ReportingEntity } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { yearPeriod, type YearPeriod } from '@/features/reports/creation/tools/offered-years';
import { offeredEntities, type OfferedEntity } from '@/features/reports/creation/tools/report-creation';
import { toReportRows, type ReportRow } from '@/features/reports/index/tools/reports';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/**
 * S-06's read, and the one S-39 makes (tasks 32.2.2, 32.3, 312).
 *
 * `entities.ts`'s split again: this file knows the routes and what their failures mean, and the
 * feature module beside it knows what the data means.
 *
 * **The row's entity name and year come from the read, not from a second request.** Task 32.2.1
 * made `GET /reports` answer a `subject` resolved by join, precisely so the row that exists to name
 * an entity and a year does not have to fetch either — the `?codes=` shape task 30.4.2 needed for
 * the entities index is not needed here, and asking for it would be N requests for data already in
 * hand.
 */
export type ReportListRead =
  | { readonly status: typeof TENANT_READ.READY; readonly rows: readonly ReportRow[] }
  | TenantReadRefusal;

export async function readReportList(): Promise<ReportListRead> {
  const reports = await api.getList<ListedReport>('/reports');

  if (isPermissionRefusal(reports)) return { status: TENANT_READ.FORBIDDEN };
  if (reports.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };

  return { status: TENANT_READ.READY, rows: toReportRows(reports.value.items) };
}

/**
 * What S-39 can offer (task 312): the companies a report can be for, and every period they have.
 *
 * **The whole organization's periods, not one company's.** The year is asked on the page the company is, and changing
 * company must change the years at once — so both are read together, once, and the form works out which years the chosen
 * company can take (`offered-years.ts`). `GET /periods` names each row's report and lock, so nothing is asked of the
 * reports.
 *
 * **Nothing is withheld here**: a year that has a report or is locked is listed and says so (UX-13), where it was once
 * left out and the reader could not tell a filed year from one never opened.
 */
export type ReportCreationRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly entities: readonly OfferedEntity[];
      readonly periods: readonly YearPeriod[];
    }
  | TenantReadRefusal;

export async function readReportCreation(): Promise<ReportCreationRead> {
  const [entities, periods] = await Promise.all([
    api.getList<ReportingEntity>('/entities'),
    api.getList<ListedReportingPeriod>('/periods'),
  ]);

  if (isPermissionRefusal(entities) || isPermissionRefusal(periods)) return { status: TENANT_READ.FORBIDDEN };
  // The companies without their periods is unreachable too, never an organization with no year open: the screen would
  // offer to open a year that already has its report.
  if (entities.status !== API_OUTCOME.Ok || periods.status !== API_OUTCOME.Ok) {
    return { status: TENANT_READ.UNREACHABLE };
  }

  return {
    status: TENANT_READ.READY,
    entities: offeredEntities(entities.value.items),
    periods: periods.value.items.map(yearPeriod),
  };
}
