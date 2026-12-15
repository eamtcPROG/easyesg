import type { QueryRunner } from 'typeorm';
import type { ActingFirm } from '@api/modules/core/advisor/models/advisor-entry.model';

/**
 * Binds the tenant to the connection for the life of one transaction (AD-2).
 *
 * Three details here are the decision, not an implementation of it:
 *
 * 1. `set_config(..., true)` — NOT `SET LOCAL`. `SET LOCAL` is utility syntax and takes
 *    no bind parameter, so writing it that way forces string interpolation into the one
 *    value the entire tenancy model rests on.
 * 2. The third argument `true` makes the setting transaction-local. Session-scoped SET is
 *    prohibited: it leaks to the next borrower of a pooled connection, which is the single
 *    most common way RLS multi-tenancy is broken in production. PgBouncer runs in
 *    transaction pooling mode, so this is not hypothetical.
 * 3. The policies read `current_setting(..., true)` in the missing_ok form, so an unset
 *    context yields NULL and therefore zero rows — rather than a 500 on every endpoint.
 */
/**
 * The two identifiers the binding writes. Named rather than positional (CLAUDE.md,
 * "Conventions") because both are `string` and this is the one signature in the codebase where a
 * silent swap is a **tenancy** failure: `app.current_org` set to a user id matches no policy, so
 * every tenant read returns zero rows — which reads downstream as "this customer has no data",
 * exactly the failure `TenantRepository`'s throw exists to prevent, and one that survives review.
 */
export interface TenantBinding {
  readonly organizationId: string;
  readonly actorId: string;
  /**
   * The reporting entities the request may reach inside the organization — an advisor's grant (task 117.3; 182/139,
   * §12.5.6's task-117 row (1)). **Absent is narrowed by nothing**, every direct member's request; an empty list is a
   * grant of nothing. Bound as `app.current_entities`, which every entity-scoped table's restrictive policy reads
   * through `core.entity_in_scope`.
   */
  readonly entityScope?: readonly string[];
  /**
   * The reports the request may reach inside the organization — a monitor's officer, over the reports the client named
   * to the monitor (task 248.1; §12.5.6's task-248 row (1)). **Absent narrows nothing**, every member's and every
   * advisor's request; an empty list reaches no report. Bound as `app.current_reports`, which every report-reached
   * table's restrictive policy reads through `core.report_in_scope`. **Bound with it, the entity set is the database's to
   * derive** — the entities of the reports the request can then read — so a binding carrying both is a contradiction and
   * throws.
   */
  readonly reportScope?: readonly string[];
  /**
   * The advisor firms the request entered the organization through (task 271; §12.5.6's task-271 row (1)). **Absent is
   * none**, every request but an advisor's inside a client. Bound as `app.acting_through`, a JSON array, which
   * `core.capture_field_change` records beside every change the transaction makes; read by nothing else.
   */
  readonly actingThrough?: readonly ActingFirm[];
}

/**
 * The setting's value: a `uuid[]` literal, or the empty string, which the policy's `NULLIF` reads as unset. The ids are
 * the relationship row's own `uuid[]`, so they need no quoting; the cast in the policy refuses anything else.
 */
export const entityScopeSetting = (entityScope: readonly string[] | undefined): string =>
  entityScope === undefined ? '' : `{${entityScope.join(',')}}`;

/** The report set's value, spelled as the entity set's is: a `uuid[]` literal, or the empty string for none bound. */
export const reportScopeSetting = entityScopeSetting;

/**
 * The acting firms' value: a JSON array of `{ organizationId, name }`, or the empty string, which the trigger's `NULLIF`
 * reads as none. JSON rather than an array literal because a name may hold any character an array literal quotes.
 */
export const actingThroughSetting = (actingThrough: readonly ActingFirm[] | undefined): string =>
  actingThrough === undefined || actingThrough.length === 0
    ? ''
    : JSON.stringify(actingThrough.map((firm) => ({ organizationId: firm.organizationId, name: firm.name })));

/**
 * The entities of the reports the request can read, as the entity set's literal — `{}` where it can read none. Run after
 * the report set is bound, under the request's own policies, so the report dimension decides which reports count.
 */
const DERIVE_ENTITY_SCOPE = `SELECT set_config('app.current_entities',
  (SELECT '{' || coalesce(string_agg(DISTINCT reporting_entity_id::text, ','), '') || '}' FROM core.report), true)`;

export async function setTenantContext(
  queryRunner: QueryRunner,
  binding: TenantBinding,
): Promise<void> {
  // One statement for both (task 244): each binding is a round trip on every request's transaction otherwise, and the
  // two are set together or the request fails together either way.
  // The entity set rides in the same statement (task 117.3), and is written on every binding — the empty string where
  // none — so a transaction never inherits a value it did not set.
  if (binding.reportScope !== undefined && binding.entityScope !== undefined) {
    throw new Error('A binding narrowed to reports derives its entities; it cannot name them too');
  }
  // The report set rides in the same statement (task 248.1), written on every binding for the entity set's reason; the
  // acting firms too (task 271), so a transaction never records a firm its own request did not enter through.
  await queryRunner.query(
    'SELECT set_config($1, $2, true), set_config($3, $4, true), set_config($5, $6, true), set_config($7, $8, true), ' +
      'set_config($9, $10, true)',
    [
      'app.current_org',
      binding.organizationId,
      'app.current_user',
      binding.actorId,
      'app.current_entities',
      entityScopeSetting(binding.entityScope),
      'app.current_reports',
      reportScopeSetting(binding.reportScope),
      'app.acting_through',
      actingThroughSetting(binding.actingThrough),
    ],
  );
  // A second statement, only for a request narrowed to reports: the order matters, since the entities read are those of
  // the reports the binding above admits.
  if (binding.reportScope !== undefined) await queryRunner.query(DERIVE_ENTITY_SCOPE);
}
