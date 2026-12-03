import type { QueryRunner } from 'typeorm';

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
}

/**
 * The setting's value: a `uuid[]` literal, or the empty string, which the policy's `NULLIF` reads as unset. The ids are
 * the relationship row's own `uuid[]`, so they need no quoting; the cast in the policy refuses anything else.
 */
export const entityScopeSetting = (entityScope: readonly string[] | undefined): string =>
  entityScope === undefined ? '' : `{${entityScope.join(',')}}`;

export async function setTenantContext(
  queryRunner: QueryRunner,
  binding: TenantBinding,
): Promise<void> {
  // One statement for both (task 244): each binding is a round trip on every request's transaction otherwise, and the
  // two are set together or the request fails together either way.
  // The entity set rides in the same statement (task 117.3), and is written on every binding — the empty string where
  // none — so a transaction never inherits a value it did not set.
  await queryRunner.query('SELECT set_config($1, $2, true), set_config($3, $4, true), set_config($5, $6, true)', [
    'app.current_org',
    binding.organizationId,
    'app.current_user',
    binding.actorId,
    'app.current_entities',
    entityScopeSetting(binding.entityScope),
  ]);
}
