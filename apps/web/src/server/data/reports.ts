import 'server-only';
import type { ListedReport, Report, ReportingEntity, ReportingPeriod } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { creationEntities, type OfferedEntity } from '@/features/reports/creation/tools/report-creation';
import { toReportRows, type ReportRow } from '@/features/reports/index/tools/reports';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/**
 * S-06's read, and the two the creation flow needs (tasks 32.2.2, 32.3).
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
 * What the creation flow can offer (task 32.3).
 *
 * **The periods are an entity's, so the flow asks for the entity first** — *"a period only means
 * anything against one"* (FR-21). The choice rides the address rather than component state, which is
 * UX-4 and is what makes a half-made choice a link — and, once made, what lets the entity's periods
 * and reports be asked for beside the entities rather than after them (task 275.5).
 *
 * **Two refusal causes are filtered here rather than met on submit**, and the second was missed on
 * the first pass. A period holds at most one report (the API's own rule), *and* `CreateReport`
 * refuses a **locked** period outright — FR-26's *"an editable session is refused where the period
 * is locked"*, UC-18's precondition, and task 31.2's rule that the lock is not a role gate. Either
 * one offered would put a refusal behind a control that looked available, which is `entities.ts`'s
 * reasoning about a control that cannot act applied to an option that cannot be chosen. Filtering
 * one of the two and not the other is the same defect wearing the fix.
 */
export type ReportCreationRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly entities: readonly OfferedEntity[];
      /** The entity chosen in the address, where it is one of `entities` — `creationEntities` says why. */
      readonly entityId?: string;
      /** Empty until an entity is chosen, and empty again when every period of it is taken. */
      readonly periods: readonly ReportingPeriod[];
    }
  | TenantReadRefusal;

export async function readReportCreation(requested?: string): Promise<ReportCreationRead> {
  // **Started together where the address names an entity** (task 275.5): which periods to read is the reader's choice, and
  // the address already says it. Whether that entity is offered is the entities' to answer, so it decides what is kept of
  // the other two, never whether they are asked.
  const [entities, ofEntity] = await Promise.all([
    api.getList<ReportingEntity>('/entities'),
    requested === undefined ? null : readPeriodsAndReportsOf(requested),
  ]);

  if (isPermissionRefusal(entities)) return { status: TENANT_READ.FORBIDDEN };
  if (entities.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };

  const { entities: named, entityId } = creationEntities({ entities: entities.value.items, entityId: requested });

  // No entity chosen yet, or one this screen does not offer — archived, or not the organization's: it renders its first
  // decision, and what was read of that entity is put down, a failure of it included.
  if (entityId === undefined || ofEntity === null) {
    return { status: TENANT_READ.READY, entities: named, periods: [] };
  }

  const { periods, existing } = ofEntity;
  if (periods.status !== API_OUTCOME.Ok || existing.status !== API_OUTCOME.Ok) {
    // The entities arrived; the periods did not. Reported as unreachable rather than as an empty
    // period list, because "this entity has no open period" and "we could not ask" are different
    // answers and only one of them is the reader's to act on.
    return { status: TENANT_READ.UNREACHABLE };
  }

  const taken = new Set(existing.value.items.map((report) => report.reportingPeriodId));

  return {
    status: TENANT_READ.READY,
    entities: named,
    entityId,
    periods: periods.value.items.filter(
      (period) => !taken.has(period.id) && period.lockedAt === null,
    ),
  };
}

/** One entity's periods, and the reports already opened against them, which the flow withholds. */
async function readPeriodsAndReportsOf(entityId: string) {
  const ofEntity = `reportingEntityId=${encodeURIComponent(entityId)}`;
  const [periods, existing] = await Promise.all([
    api.getList<ReportingPeriod>(`/periods?${ofEntity}`),
    api.getList<Report>(`/reports?${ofEntity}`),
  ]);
  return { periods, existing };
}
