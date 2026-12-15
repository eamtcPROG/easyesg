import 'server-only';
import type { ListedReportingPeriod, PeriodReopening, ReportingEntity, ReportingPeriod } from '@easyesg/contracts';
import { API_OUTCOME, type ApiOutcome, type ListResult } from '@/lib/api-outcome';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/**
 * S-14's reads (task 32.1.2) — the periods of one entity, and one period with its amendments.
 *
 * `entities.ts`'s split: this file knows the routes and what their failures mean, and the feature's
 * own module holds the rules over what comes back.
 *
 * **The entity is read alongside the periods, and it is not decoration.** A period only means
 * anything against an entity, which is why S-14 asks for one entity's — so the screen has to name
 * which undertaking these years belong to. (The parameter stopped being *required* at task 32.4:
 * FR-23's overview asks the same table an organization-wide question, and `readOrganizationPeriods`
 * below is that read. The entity read stays because the empty state has to name it too, and a list
 * with no rows carries no name.) An organization reporting on
 * three entities has three period lists, and a heading reading only *"Reporting periods"* would
 * make them indistinguishable in a bookmark, a screenshot or a support message.
 */
export type PeriodListRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly entity: ReportingEntity;
      readonly periods: readonly ReportingPeriod[];
    }
  | TenantReadRefusal;

export async function readPeriodList(entityId: string): Promise<PeriodListRead> {
  // Independent reads, so they do not queue (`async-parallel`). Both are tenant-scoped by the
  // session; neither takes an organization.
  const [entity, periods] = await Promise.all([
    api.get<ReportingEntity>(`/entities/${entityId}`),
    api.getList<ReportingPeriod>(`/periods?reportingEntityId=${encodeURIComponent(entityId)}`),
  ]);

  if (isPermissionRefusal(entity) || isPermissionRefusal(periods)) {
    return { status: TENANT_READ.FORBIDDEN };
  }
  if (entity.status !== API_OUTCOME.Ok || periods.status !== API_OUTCOME.Ok) {
    return { status: TENANT_READ.UNREACHABLE };
  }

  return { status: TENANT_READ.READY, entity: entity.value, periods: periods.value.items };
}

/**
 * S-05's read (UC-67, FR-23; task 32.4) — **one request for the whole overview**.
 *
 * `GET /periods` answers the organization when no entity is named, and every row carries its
 * entity's name and the report opened against it, so *not started* is a row rather than an absence
 * (`architecture.md` §12.5.6). The shape this replaced is the one that decision declined: an
 * entities read plus one period read per entity, which is an N+1 on the most-visited screen in the
 * workspace and was already refused once for S-06.
 *
 * **The three arms are `readReportList`'s**, and the forbidden one is reachable here despite the
 * route admitting every role: a caller holding several memberships with no active organization
 * resolves none, and `@RequiresRole` answers `membership-required` for them (`tenant-read.ts`).
 */
export type OverviewRead =
  | { readonly status: typeof TENANT_READ.READY; readonly periods: readonly ListedReportingPeriod[] }
  | TenantReadRefusal;

export async function readOrganizationPeriods(): Promise<OverviewRead> {
  const periods = await api.getList<ListedReportingPeriod>('/periods');

  if (isPermissionRefusal(periods)) return { status: TENANT_READ.FORBIDDEN };
  if (periods.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };

  return { status: TENANT_READ.READY, periods: periods.value.items };
}

/**
 * S-14's create form's read (30 Sep 2026) — the entity alone, for the trail that names it. The form read nothing until
 * S-14 took S-13's way back (project owner): the version pin and the prior period are the system's to resolve at open
 * (FR-45, FR-66, DR-4), but a trail reading *Reporting entities / OkFlora / Reporting periods / New period* needs the
 * entity's name, and a refusal here is one the reader would otherwise meet only at the write.
 */
export type NewPeriodRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly entity: ReportingEntity;
      /** The years its periods already hold — `takenYears`' reason. */
      readonly takenYears: readonly number[];
    }
  | TenantReadRefusal;

/**
 * The fiscal years an entity's periods already hold, which S-14's year list offers disabled (30 Sep 2026). **A failed
 * read answers none rather than failing the form**: the list then offers every year, and the api's own overlap
 * refusal — which marks the dates — still stands behind it.
 */
const takenYears = (periods: ApiOutcome<ListResult<ReportingPeriod>>): readonly number[] =>
  periods.status === API_OUTCOME.Ok ? periods.value.items.map((period) => period.fiscalYear) : [];

export async function readNewPeriod(entityId: string): Promise<NewPeriodRead> {
  const [entity, periods] = await Promise.all([
    api.get<ReportingEntity>(`/entities/${entityId}`),
    api.getList<ReportingPeriod>(`/periods?reportingEntityId=${encodeURIComponent(entityId)}`),
  ]);

  if (isPermissionRefusal(entity)) return { status: TENANT_READ.FORBIDDEN };
  if (entity.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };

  return { status: TENANT_READ.READY, entity: entity.value, takenYears: takenYears(periods) };
}

export type PeriodRecordRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly entity: ReportingEntity;
      readonly period: ReportingPeriod;
      /**
       * UX-72's record. **Read with the period rather than behind a disclosure**, because the
       * requirement is that an amendment *looks like* an amendment — one that has to be opened to
       * be seen is one a reader can miss, which is the state the requirement exists to prevent.
       */
      readonly reopenings: readonly PeriodReopening[];
      /** The years the entity's periods hold, this one's included — `takenYears`' reason. */
      readonly takenYears: readonly number[];
    }
  | TenantReadRefusal;

export async function readPeriodRecord(input: {
  readonly entityId: string;
  readonly periodId: string;
}): Promise<PeriodRecordRead> {
  const [entity, period, reopenings, periods] = await Promise.all([
    api.get<ReportingEntity>(`/entities/${input.entityId}`),
    api.get<ReportingPeriod>(`/periods/${input.periodId}`),
    api.getList<PeriodReopening>(`/periods/${input.periodId}/reopenings`),
    api.getList<ReportingPeriod>(`/periods?reportingEntityId=${encodeURIComponent(input.entityId)}`),
  ]);

  if (isPermissionRefusal(entity) || isPermissionRefusal(period)) {
    return { status: TENANT_READ.FORBIDDEN };
  }
  if (entity.status !== API_OUTCOME.Ok || period.status !== API_OUTCOME.Ok) {
    return { status: TENANT_READ.UNREACHABLE };
  }

  return {
    status: TENANT_READ.READY,
    entity: entity.value,
    period: period.value,
    // **A failed amendment read does not fail the screen**, following the activity labels in
    // `entities.ts`: the period is what the reader came for. It degrades to "no reopenings shown",
    // which is honest — and the lock state, which is the fact that actually gates editing, comes
    // from the period itself rather than from this list.
    reopenings: reopenings.status === API_OUTCOME.Ok ? reopenings.value.items : [],
    takenYears: takenYears(periods),
  };
}
