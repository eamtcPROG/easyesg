import { DataSource, type QueryRunner } from 'typeorm';
import { FACTOR_SET_CHANGED } from '@api/contracts/latest-factor-set.port';
import { FACTOR_SET_REPLACED } from '@api/modules/core/calculator/constants/calculator.constants';

/**
 * A connection as one of §7.6's roles, for e2e suites that need to see or seed what a request
 * cannot reach through the API.
 *
 * Extracted with task 28.1, when a third suite needed the same twelve lines. Which role matters and
 * is never incidental: `esg_worker` is the only one that may SELECT `audit.outbox_event` — `esg_app`
 * holds INSERT and nothing else, which is what makes the outbox unreadable from the tier that
 * writes it — and `esg_migrator` is the only one that can create a schema object or watch a policy
 * collapse when `FORCE` is dropped.
 */
export const required = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `${key} is not set. Copy apps/api/.env.example to apps/api/.env and run via ` +
        '`pnpm test:e2e` with the Compose stack up.',
    );
  }
  return value;
};

export const connectAs = async (
  userKey: string,
  passwordKey: string,
  applicationName: string,
): Promise<DataSource> => {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    database: process.env.DB_NAME ?? 'esg',
    username: required(userKey),
    password: required(passwordKey),
    synchronize: false,
    entities: [],
    applicationName,
  });
  await dataSource.initialize();
  return dataSource;
};

/**
 * Runs work in one transaction with a tenant bound, committing on success.
 *
 * Seeding and cleaning tenant rows both need this and neither is obvious: `set_config(..., true)` is
 * transaction-local, so without a transaction the binding does not survive to the next statement —
 * and a `DELETE` with no organization bound matches the RLS policy zero times and **removes nothing
 * without failing**, which presents two tests later as a duplicate key.
 */
export const asOrganization = async <T>(
  dataSource: DataSource,
  organizationId: string | null,
  work: (run: (sql: string, parameters?: unknown[]) => Promise<unknown>) => Promise<T>,
): Promise<T> => {
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    await runner.query('SELECT set_config($1, $2, true)', ['app.current_org', organizationId ?? '']);
    const result = await work((sql, parameters) => runner.query(sql, parameters));
    await runner.commitTransaction();
    return result;
  } catch (error) {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    throw error;
  } finally {
    await runner.release();
  }
};

/** One transaction a case drives as whichever side it needs, and the runner it is on for code that takes one. */
export interface SeveralSides {
  /** Binds the organization the statements after it act for, and the person where a policy reads one. */
  readonly bind: (side: { readonly organizationId: string; readonly accountId?: string }) => Promise<void>;
  readonly run: (sql: string, parameters?: unknown[]) => Promise<unknown>;
  readonly runner: QueryRunner;
}

/**
 * Runs work in one transaction that is **always rolled back**, binding each side as it goes (task 270).
 *
 * For a case that proves a policy or a trigger below the use case: the state the guarantee is about is set up as one
 * side — a request withdrawn, a relationship ended — and the statement it must refuse is tried as the other, over rows
 * a suite's other cases still need as they are. `asOrganization` commits, so each such case would otherwise seed an
 * organization of its own.
 */
export const rolledBack = async <T>(dataSource: DataSource, work: (sides: SeveralSides) => Promise<T>): Promise<T> => {
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    return await work({
      bind: async ({ organizationId, accountId }) => {
        await runner.query(`SELECT set_config('app.current_org', $1, true), set_config('app.current_user', $2, true)`, [
          organizationId,
          accountId ?? '',
        ]);
      },
      run: (sql, parameters) => runner.query(sql, parameters),
      runner,
    });
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
  }
};

/** A relationship's two times as a statement that moves its state writes them; the database refuses another (task 284). */
export const MOVED_NOW = 'state_changed_at = now(), updated_at = now()';

/** An owner's ending, whole. */
export const ENDING = `state = 'ended', ${MOVED_NOW}`;

/**
 * A relationship its client has granted, made as its two sides make one: the owner asks and the client answers, since
 * the owner may write neither an active row nor an answer (task 283). Leaves the owner bound.
 */
export const grantedRelationship = async (
  { bind, run }: Pick<SeveralSides, 'bind' | 'run'>,
  relationship: { readonly ownerId: string; readonly clientId: string; readonly organizationType: string },
): Promise<string> => {
  await bind({ organizationId: relationship.ownerId });
  const [asked] = (await run(
    `INSERT INTO core.org_relationship (organization_id, related_organization_id, kind, organization_type)
     VALUES ($1, $2, 'peer', $3) RETURNING id`,
    [relationship.ownerId, relationship.clientId, relationship.organizationType],
  )) as { id: string }[];
  await bind({ organizationId: relationship.clientId });
  await run(`UPDATE core.org_relationship SET state = 'active', ${MOVED_NOW} WHERE id = $1`, [asked.id]);
  await bind({ organizationId: relationship.ownerId });
  return asked.id;
};

/**
 * A statement row security refuses on its row — the policy's own words, because the same SQLSTATE answers a missing
 * grant and a guard trigger's refusal, and a case that cannot tell them apart passes on the wrong one.
 */
export const refusedByPolicy = (table: string) => ({
  code: '42501',
  message: `new row violates row-level security policy for table "${table}"`,
});

/** A statement refused before any row is judged, the role holding no grant for it. */
export const refusedByGrant = (kind: 'table' | 'function', name: string) => ({
  code: '42501',
  message: `permission denied for ${kind} ${name}`,
});

/**
 * The **database's** clock, for a lower bound on a column the database wrote.
 *
 * **A `new Date()` bound is a cross-clock comparison and it is not sound** (9 Sep 2026, diagnosed
 * from an intermittent failure in `members.e2e-spec.ts`). Every audit and outbox column in this
 * schema defaults to `now()`, which is PostgreSQL's **transaction start time** on the *container's*
 * clock; a test process bounding it with `Date.now()` reads the *host's*. Those are two clocks, and
 * on this stack they disagree — measured at **7–8 ms, with the container behind**, which is
 * ordinary for a Docker VM and not a misconfiguration.
 *
 * So `occurred_at >= new Date()` can exclude a row written *after* that line ran, whenever the
 * request completes faster than the skew. That is why the failure was intermittent and why it
 * favoured the **full** run: a warm process answers a `DELETE` in a millisecond or two, well inside
 * the 8 ms window, where the same suite run alone is cold enough to take longer and pass.
 *
 * Taking the bound from the same clock the column is written on removes the comparison entirely.
 * `now()` is this statement's own transaction start, so it is strictly before any transaction the
 * test opens afterwards — which is exactly what a lower bound needs to mean.
 */
export const databaseNow = async (connection: DataSource): Promise<Date> => {
  const rows: { at: Date }[] = await connection.query('SELECT now() AS at');
  return rows[0].at;
};

/**
 * Removes the applicability replacements a suite's publications announced (task 67.8): since a rule set replaced in
 * force writes `disclosure.applicability_replaced`, a suite that publishes one and puts it back leaves two rows no
 * worker drains in an api e2e run. Scoped by the time the suite began, on the database's clock, as the factor set's are.
 *
 * And the counts asked of the worker before a change is confirmed (task 296), each a platform row too.
 */
export const deleteApplicabilityReplacements = async (input: {
  readonly owner: DataSource;
  readonly since: Date;
}): Promise<void> => {
  await input.owner.query(
    `DELETE FROM audit.outbox_event WHERE event_type IN ('disclosure.applicability_replaced', 'disclosure.applicability_reach_requested') AND organization_id IS NULL AND occurred_at >= $1`,
    [input.since],
  );
};

/**
 * Removes the factor-set events a suite's publications announced (task 37.3, task 266). A publication over an occupied
 * window, or a revert, writes a platform `calculator.factor_set_replaced` row on its own transaction, and since task 266
 * every publication, window opened and revert writes `calculator.factor_set_changed` too — and no worker drains either in
 * an api e2e run, so a suite publishing a factor set owes this in its `afterAll`, or `outbox.e2e-spec.ts` names its rows
 * as strays. **Scoped by the suite's own scope and start**, never a sweep, for `deleteHintsOf`'s reason.
 */
export const deleteFactorSetReplacements = async (input: {
  readonly owner: DataSource;
  readonly scope: string;
  /** The database's time when the suite began (`databaseNow`), so a row another suite left is not taken with it. */
  readonly since: Date;
}): Promise<void> => {
  await input.owner.query(
    `DELETE FROM audit.outbox_event
      WHERE event_type = ANY($1::text[]) AND organization_id IS NULL AND payload->>'scope' = $2 AND occurred_at >= $3`,
    [[FACTOR_SET_REPLACED, FACTOR_SET_CHANGED], input.scope, input.since],
  );
};

/**
 * Removes the AD-15 hints a suite's writes committed (task 148). Every tenant write that changes S-16's list or a
 * reader's unread count now leaves a `push.hint` outbox row with the change, and no worker drains it in an api e2e run —
 * so a suite making such writes owes this in its `afterAll`, or `outbox.e2e-spec.ts` names its rows as strays. Scoped
 * by the suite's own organizations, never a sweep.
 */
/**
 * Removes the notice withdrawals a suite's writes committed (task 51.2). Since FR-164's and FR-165's notices exist, a
 * period's lock withdraws them, and a write that answers the last listed field withdraws one — each a
 * `platform.notification.cancelled` outbox row, which no worker drains in an api e2e run. So a suite that locks a period
 * or writes after a validation run owes this in its `afterAll`, or `outbox.e2e-spec.ts` names its rows as strays. Scoped
 * by the suite's own organizations, never a sweep — `deleteHintsOf`'s shape for the same reason.
 */
export const deleteNoticeWithdrawalsOf = async (input: {
  /** A connection as `esg_migrator` — the only role holding DELETE on `audit.outbox_event`. */
  readonly owner: DataSource;
  readonly organizationIds: readonly string[];
}): Promise<void> => {
  await input.owner.query(
    `DELETE FROM audit.outbox_event WHERE event_type = 'platform.notification.cancelled' AND organization_id = ANY($1::uuid[])`,
    [[...input.organizationIds]],
  );
};

/**
 * Removes the daily rows a worker boot scheduled (task 51.2's ticker; found at task 42.1). A worker booted after a
 * `@RunsDaily` slot writes that day's row on its first tick, and a boot that closes before draining it leaves it
 * pending — so the next `pnpm e2e` on the same test stack failed `outbox.e2e-spec.ts` with the row as a stray, whenever
 * `pnpm e2e:worker` had run after 07:00 in Chișinău that day. **Scoped by the event and the suite's own start**, never a
 * sweep: a row another worker wrote before the suite began is not taken with it.
 */
export const deleteScheduledRuns = async (input: {
  /** A connection as `esg_migrator` — the only role holding DELETE on `audit.outbox_event`. */
  readonly owner: DataSource;
  readonly eventType: string;
  /** The database's time when the suite began (`databaseNow`). */
  readonly since: Date;
}): Promise<void> => {
  await input.owner.query(
    `DELETE FROM audit.outbox_event WHERE event_type = $1 AND organization_id IS NULL AND occurred_at >= $2`,
    [input.eventType, input.since],
  );
};

export const deleteHintsOf = async (input: {
  /** A connection as `esg_migrator` — the only role holding DELETE on `audit.outbox_event`. */
  readonly owner: DataSource;
  readonly organizationIds: readonly string[];
}): Promise<void> => {
  await input.owner.query(`DELETE FROM audit.outbox_event WHERE event_type = 'push.hint' AND organization_id = ANY($1::uuid[])`, [
    [...input.organizationIds],
  ]);
};

/**
 * Deletes the changes of advisor relationships a suite's acts announced (task 121.1), for the reason `deleteHintsOf`
 * gives: an api e2e run has no worker, so every `advisor.relationship_changed` row a request, a grant, a change, a
 * decline, a revocation, an ending or the night's expiry commits stays pending, and `outbox.e2e-spec.ts` names it as a
 * stray. Each row is filed under its client; the firm is matched from the payload, so a suite passes every organization
 * it founded on either side.
 */
export const deleteRelationshipChangesOf = async (input: {
  /** A connection as `esg_migrator` — the only role holding DELETE on `audit.outbox_event`. */
  readonly owner: DataSource;
  readonly organizationIds: readonly string[];
}): Promise<void> => {
  await input.owner.query(
    `DELETE FROM audit.outbox_event
      WHERE event_type = 'advisor.relationship_changed'
        AND (organization_id = ANY($1::uuid[]) OR payload->>'firmOrganizationId' = ANY($1::text[]))`,
    [[...input.organizationIds]],
  );
};

/**
 * Deletes the events a suite's monitors' relationships left in the outbox, for `deleteRelationshipChangesOf`'s reason:
 * an api e2e run has no worker, so every row stays pending and `outbox.e2e-spec.ts` names it. Three kinds. Two are filed
 * under the monitor: the invitation to register (task 245.1), and the shared-figures copy gone stale (task 249.1) —
 * written by the database on a grant, a naming, a withdrawal, a revocation and a save or run of a named report. **The
 * third, a change either side is told of (task 251.1), is filed under the company**, so a suite passes the company too.
 */
export const deleteMonitorEventsOf = async (input: {
  /** A connection as `esg_migrator` — the only role holding DELETE on `audit.outbox_event`. */
  readonly owner: DataSource;
  readonly organizationIds: readonly string[];
}): Promise<void> => {
  await input.owner.query(
    `DELETE FROM audit.outbox_event
      WHERE event_type IN ('monitor.client_invited', 'monitor.shared_copy_stale', 'monitor.monitoring_changed')
        AND organization_id = ANY($1::uuid[])`,
    [[...input.organizationIds]],
  );
};
