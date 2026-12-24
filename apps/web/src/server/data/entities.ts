import 'server-only';
import type {
  CountryLegalForms,
  NaceCodeMatch,
  Organization,
  ReportingEntity,
  ReportingPeriod,
} from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { toEntityRows, type EntityRow } from '@/features/entities/tools/entities';
import { periodsByEntity, toEntityPeriods, type EntityPeriod } from '@/features/entities/tools/entity-periods';
import { api } from '../api/api-client';
import { TENANT_READ, isPermissionRefusal, type TenantReadRefusal } from './tenant-read';

/**
 * S-13's reads (task 30.4.2) — the list, and the words its codes stand for.
 *
 * `organization-access.ts`'s split again: this file knows the routes and what their failures mean.
 *
 * **The activity labels are one request for the whole page, not one per code.** `GET /entities`
 * answers bare keys, and a key on a screen is an internal identifier — so the distinct codes across
 * every row are resolved together through `?codes=`, which matches exactly and answers in the order
 * given. Searching per code would be N requests *and* wrong: `?q=` matches by prefix, so `10.7`
 * would answer three rows where one was asked for.
 *
 * **The periods column is one request too** — `GET /periods` answers the organization when no entity is named, and
 * each row carries its entity, so the list's way into S-14 costs one read beside the entities rather than one per row.
 * Like the activity labels, a failure there leaves the list standing: the column still leads to each entity's periods.
 */
export type EntityListRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly rows: readonly EntityRow[];
    }
  | TenantReadRefusal;

/** Resolves a set of stored codes to what each is, by its key, tolerating a failure by answering none of them. */
const resolveActivity = async (
  codes: readonly string[],
): Promise<ReadonlyMap<string, NaceCodeMatch>> => {
  if (codes.length === 0) return new Map();
  const outcome = await api.getList<NaceCodeMatch>(
    `/entities/nace-codes?codes=${encodeURIComponent(codes.join(','))}`,
  );
  // **A vocabulary failure must not fail the list.** The entities are the screen; their activity is
  // a label on it. An unreadable classifier leaves the words absent, which the row renders as the
  // codes it still holds — degraded and honest, rather than an error page over data that arrived.
  if (outcome.status !== API_OUTCOME.Ok) return new Map();
  return new Map(outcome.value.items.map((match) => [match.key, match]));
};

/**
 * A code whose name could not be read, as itself. **Kept rather than left out**: the record sends back the codes it
 * holds, so one missing from the form would be deleted from the entity by the next save of anything else (task 297).
 */
const unnamedActivity = (key: string): NaceCodeMatch => {
  const code = key.slice(key.indexOf(':') + 1);
  return { key, code, label: code, successors: null };
};

/** How many classes the activity picker offers before anything is typed (project owner, 28 Sep 2026). */
const ACTIVITY_SUGGESTIONS = 10;

/**
 * The classes the activity picker offers on its first focus — the classifier's first ten, which the api answers to an
 * empty query (FR-17). **Read with the record rather than on the focus**, so the list is there the moment the reader
 * arrives in the field, and on the server beside the record's other reads rather than as a browser request after it.
 * A failure answers none, and the picker prompts for typing as it did before there were suggestions.
 */
export async function readActivitySuggestions(): Promise<readonly NaceCodeMatch[]> {
  const outcome = await api.getList<NaceCodeMatch>(`/entities/nace-codes?limit=${ACTIVITY_SUGGESTIONS}`);
  return outcome.status === API_OUTCOME.Ok ? outcome.value.items : [];
}

export async function readEntityList(): Promise<EntityListRead> {
  // Independent reads, so they do not queue (`async-parallel`); the activity labels wait on the codes the first answers.
  const [entities, periods] = await Promise.all([
    api.getList<ReportingEntity>('/entities'),
    api.getList<ReportingPeriod>('/periods'),
  ]);

  if (isPermissionRefusal(entities)) return { status: TENANT_READ.FORBIDDEN };
  if (entities.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };

  // Distinct, because several entities in one organization routinely share a trade.
  const codes = [...new Set(entities.value.items.flatMap((entity) => entity.naceCodes))];
  const activity = await resolveActivity(codes);

  return {
    status: TENANT_READ.READY,
    rows: toEntityRows({
      entities: entities.value.items,
      activity,
      periods: periods.status === API_OUTCOME.Ok ? periodsByEntity(periods.value.items) : null,
    }),
  };
}

export type EntityRecordRead =
  | {
      readonly status: typeof TENANT_READ.READY;
      readonly entity: ReportingEntity;
      /** The words for the codes this entity already holds, so the picker opens showing them. */
      readonly activity: readonly NaceCodeMatch[];
      /** What the picker offers before anything is typed — `readActivitySuggestions`. */
      readonly suggestions: readonly NaceCodeMatch[];
      /** Every country's legal forms, for the select — narrowed to `countryCode`'s by `legalFormOptions`. */
      readonly countries: readonly CountryLegalForms[];
      /**
       * The organization's country (task 168), which scopes the legal forms (§7.2) — `null` when the organization could
       * not be read, which offers none rather than guessing a country.
       */
      readonly countryCode: string | null;
      /**
       * Its periods, newest first, for the side panel that leads to S-14 — `null` when they could not be read, which
       * the panel says rather than claiming there are none. The record is what the reader came for, so this read
       * failing does not fail it.
       */
      readonly periods: readonly EntityPeriod[] | null;
    }
  | TenantReadRefusal;

export async function readEntityRecord(entityId: string): Promise<EntityRecordRead> {
  const [entity, vocabulary, organization, suggestions, periods] = await Promise.all([
    api.get<ReportingEntity>(`/entities/${entityId}`),
    api.getList<CountryLegalForms>('/organizations/legal-forms'),
    api.get<Organization>('/organization'),
    readActivitySuggestions(),
    api.getList<ReportingPeriod>(`/periods?reportingEntityId=${encodeURIComponent(entityId)}`),
  ]);

  if (isPermissionRefusal(entity)) return { status: TENANT_READ.FORBIDDEN };
  if (entity.status !== API_OUTCOME.Ok) return { status: TENANT_READ.UNREACHABLE };

  // Sequential after the entity, and a data dependency rather than a waterfall to fix: the codes
  // to resolve are the ones this entity holds, which is what the first read answers.
  const activity = await resolveActivity(entity.value.naceCodes);

  return {
    status: TENANT_READ.READY,
    entity: entity.value,
    activity: entity.value.naceCodes.map((key) => activity.get(key) ?? unnamedActivity(key)),
    suggestions,
    countries: vocabulary.status === API_OUTCOME.Ok ? vocabulary.value.items : [],
    countryCode: organization.status === API_OUTCOME.Ok ? organization.value.countryCode : null,
    periods: periods.status === API_OUTCOME.Ok ? toEntityPeriods(periods.value.items) : null,
  };
}
