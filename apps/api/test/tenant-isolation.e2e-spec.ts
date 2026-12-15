import { randomUUID } from 'node:crypto';
import { DataSource, QueryRunner } from 'typeorm';
import { asOrganization, MOVED_NOW, refusedByGrant, refusedByPolicy } from './support/database';

/**
 * AD-2's cross-tenant probe suite, at the database boundary (DR-5, NFR-63).
 *
 * NFR-63's whole point is that isolation be **structural rather than filtered at call sites**, so
 * this deliberately does not go through the API. It opens a connection, sets the tenant the way a
 * request would, and issues bare SQL with no `WHERE organization_id` — the query a careless
 * repository method would write. If the policies are right, that query cannot see another tenant's
 * rows no matter who wrote it.
 *
 * **It runs as two roles, and the second one is the point.** `esg_app` is the runtime role. But a
 * table's owner is exempt from its own policies regardless of `rolbypassrls`, and `esg_migrator`
 * owns every table here — so if the migration had said `ENABLE ROW LEVEL SECURITY` without
 * `FORCE`, every assertion below would still pass as `esg_app` and the owner would quietly see
 * everything. A probe that only ever connects as the application role cannot tell those two worlds
 * apart, which is the failure §7.6 records and AD-2 calls worse than having no probe at all.
 *
 * Everything happens inside a transaction that is always rolled back, so the suite seeds and
 * asserts against real rows without leaving any.
 */

const ORG_A = '01920000-0000-7000-8000-00000000000a';
const ORG_B = '01920000-0000-7000-8000-00000000000b';

/**
 * Two accounts, because task 25.1's membership policies are the first that can leak in two
 * directions. `ACCOUNT_BOTH` belongs to Alpha and Beta — the multi-membership FR-12 requires and
 * UC-16's picker exists for — and `ACCOUNT_BETA_ONLY` is the row it must never see while acting
 * for Alpha.
 */
const ACCOUNT_BOTH = '01920000-0000-7000-8000-0000000000c1';
const ACCOUNT_BETA_ONLY = '01920000-0000-7000-8000-0000000000c2';

const required = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `${key} is not set. Copy apps/api/.env.example to apps/api/.env and run via ` +
        '`pnpm test:e2e` with the Compose stack up.',
    );
  }
  return value;
};

const connect = async (user: string, password: string, applicationName: string) => {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    database: process.env.DB_NAME ?? 'esg',
    username: user,
    password,
    synchronize: false,
    entities: [],
    applicationName,
  });
  await dataSource.initialize();
  return dataSource;
};

/**
 * TypeORM's postgres driver returns `[rows, affectedCount]` for an UPDATE or DELETE — not the bare
 * row array a SELECT gives back. The count is the stronger assertion of the two: an empty
 * RETURNING clause only proves nothing came back, while `affected = 0` proves nothing was written.
 */
const writeResult = (result: unknown): { rows: unknown[]; affected: number } => {
  const [rows, affected] = result as [unknown[], number];
  return { rows, affected };
};

/**
 * Sets the request context exactly as `setTenantContext` does — bind parameters, transaction-local,
 * and **both** settings, because `identity.membership` is the first table whose policies read the
 * second one.
 *
 * Named fields rather than two positional strings, for the reason the production signature gives:
 * swapped, `app.current_org` holds an account id, matches no policy, and every tenant read returns
 * zero rows — which reads downstream as "this customer has no data" rather than as an error.
 * Omitting a field binds the empty string, which is the unset context the `NULLIF` in every policy
 * collapses to NULL.
 */
interface Binding {
  readonly organizationId?: string | null;
  readonly accountId?: string | null;
}

const bind = async (runner: QueryRunner, binding: Binding) => {
  await runner.query('SELECT set_config($1, $2, true)', [
    'app.current_org',
    binding.organizationId ?? '',
  ]);
  await runner.query('SELECT set_config($1, $2, true)', [
    'app.current_user',
    binding.accountId ?? '',
  ]);
};

const visibleIds = async (runner: QueryRunner): Promise<string[]> => {
  // No WHERE clause anywhere. That absence is the assertion.
  const rows = (await runner.query(
    `SELECT id FROM core.organization WHERE id IN ($1, $2) ORDER BY id`,
    [ORG_A, ORG_B],
  )) as { id: string }[];
  return rows.map((r) => r.id);
};

describe.each([
  ['esg_app — the runtime role', 'DB_USER', 'DB_PASSWORD', 'easyesg-isolation-app'],
  ['esg_migrator — the table owner, which only FORCE subjects to policy', 'DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-isolation-owner'],
])('tenant isolation as %s (AD-2, NFR-63)', (_label, userKey, passwordKey, applicationName) => {
  let dataSource: DataSource;
  let runner: QueryRunner;

  beforeAll(async () => {
    dataSource = await connect(required(userKey), required(passwordKey), applicationName);
  }, 30_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  beforeEach(async () => {
    runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    // Seeded through the permissive INSERT policy the tenant root carries for FR-13. Creating a
    // row you then own is not a cross-tenant act; reading or altering someone else's is.
    await bind(runner, {});
    await runner.query(
      `INSERT INTO core.organization (id, name, country_code)
         VALUES ($1, 'Alpha SRL', 'MD'), ($2, 'Beta SRL', 'MD')`,
      [ORG_A, ORG_B],
    );
    // `identity.account` carries no RLS by design — an account exists before any organization does.
    await runner.query(
      `INSERT INTO identity.account (id, email, locale)
            VALUES ($1, 'ana@alpha.md', 'ro'), ($2, 'boris@beta.md', 'ro')`,
      [ACCOUNT_BOTH, ACCOUNT_BETA_ONLY],
    );
    // Memberships are seeded with each organization bound, because `membership_tenant_insert` is a
    // real WITH CHECK rather than the tenant root's permissive exception — so seeding them any
    // other way would be refused, which is itself half of what this suite asserts.
    await bind(runner, { organizationId: ORG_A });
    await runner.query(
      `INSERT INTO identity.membership (account_id, organization_id, role)
            VALUES ($1, $2, 'organization_administrator')`,
      [ACCOUNT_BOTH, ORG_A],
    );
    await bind(runner, { organizationId: ORG_B });
    await runner.query(
      `INSERT INTO identity.membership (account_id, organization_id, role)
            VALUES ($1, $3, 'viewer'), ($2, $3, 'editor')`,
      [ACCOUNT_BOTH, ACCOUNT_BETA_ONLY, ORG_B],
    );
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  it('shows a tenant only its own row', async () => {
    await bind(runner, { organizationId: ORG_A });
    expect(await visibleIds(runner)).toEqual([ORG_A]);

    await bind(runner, { organizationId: ORG_B });
    expect(await visibleIds(runner)).toEqual([ORG_B]);
  });

  it('returns nothing for another tenant asked for by id', async () => {
    await bind(runner, { organizationId: ORG_A });
    const rows = (await runner.query(`SELECT id FROM core.organization WHERE id = $1`, [
      ORG_B,
    ])) as unknown[];
    expect(rows).toEqual([]);
  });

  /**
   * The fail-closed default. An unset context yields NULL and therefore zero rows rather than a
   * 500 on every endpoint (AD-2) — and the empty string, which is what a context set from a blank
   * value produces, must behave identically. Without the `NULLIF` in the policy the cast raises
   * `invalid input syntax for type uuid` and every query fails instead of returning nothing.
   */
  it('sees nothing with no tenant bound, and does not raise', async () => {
    await bind(runner, {});
    expect(await visibleIds(runner)).toEqual([]);
  });

  it('cannot update another tenant’s row', async () => {
    await bind(runner, { organizationId: ORG_A });
    const { rows, affected } = writeResult(
      await runner.query(`UPDATE core.organization SET name = 'seized' WHERE id = $1 RETURNING id`, [
        ORG_B,
      ]),
    );
    expect({ rows, affected }).toEqual({ rows: [], affected: 0 });

    // And the row is genuinely untouched, not merely invisible to the RETURNING clause.
    await bind(runner, { organizationId: ORG_B });
    const surviving = (await runner.query(`SELECT name FROM core.organization WHERE id = $1`, [
      ORG_B,
    ])) as { name: string }[];
    expect(surviving[0].name).toBe('Beta SRL');
  });

  it('cannot move its own row to another tenant (WITH CHECK)', async () => {
    await bind(runner, { organizationId: ORG_A });
    await expect(
      runner.query(`UPDATE core.organization SET id = $1 WHERE id = $2`, [ORG_B, ORG_A]),
    ).rejects.toThrow(/row-level security/i);
  });

  it('cannot delete another tenant’s row', async () => {
    await bind(runner, { organizationId: ORG_A });
    const { rows, affected } = writeResult(
      await runner.query(`DELETE FROM core.organization WHERE id = $1 RETURNING id`, [ORG_B]),
    );
    expect({ rows, affected }).toEqual({ rows: [], affected: 0 });
  });

  /**
   * `identity.membership` — the first tenant-scoped table outside `core`, and the first with two
   * SELECT policies (task 25.1, FR-12, FR-56 … FR-60).
   *
   * The second policy is what makes sign-in possible at all: AD-2 grounds `app.current_org` in the
   * membership lookup `AuthGuard` performs, so that lookup necessarily runs *before* any tenant is
   * bound. Scoping every policy to the bound organization would have returned zero rows for
   * everyone, forever, and presented as "this account belongs to no organization" rather than as a
   * failure. What the pair has to be is generous in exactly one direction and no other — an account
   * reads its own rows anywhere; everything else is the bound tenant's — and that asymmetry is what
   * the block below probes from both sides.
   */
  describe('membership', () => {
    const visibleMemberships = async (): Promise<{ account: string; org: string }[]> => {
      // Again no WHERE clause. The policies are the filter, which is the whole of NFR-63.
      const rows = (await runner.query(
        `SELECT account_id, organization_id FROM identity.membership
          ORDER BY organization_id, account_id`,
      )) as { account_id: string; organization_id: string }[];
      return rows.map((r) => ({ account: r.account_id, org: r.organization_id }));
    };

    it('shows a tenant only its own members', async () => {
      await bind(runner, { organizationId: ORG_A });
      expect(await visibleMemberships()).toEqual([{ account: ACCOUNT_BOTH, org: ORG_A }]);

      await bind(runner, { organizationId: ORG_B });
      expect(await visibleMemberships()).toEqual([
        { account: ACCOUNT_BOTH, org: ORG_B },
        { account: ACCOUNT_BETA_ONLY, org: ORG_B },
      ]);
    });

    /**
     * **Narrowed by task 130, and the previous assertion is why the bug existed.** This case used to
     * expect the ORG_B row here too, on the reasoning that *"UC-16's picker and the bootstrap
     * `AuthGuard` depend on it"* — and both of those run with **no organization bound**, which the
     * next case covers and which is unchanged. Nothing needed the widening while an organization was
     * bound; what it produced instead was a confirmed FR-60 bypass, because
     * `countActiveAdministrators()` counts with no `WHERE organization_id` and correctly relies on
     * the policies to say what "this organization's administrators" means.
     *
     * So with an organization bound the answer is that organization's members, whoever is asking.
     * The account binding no longer widens it, and the line between *"my memberships"* and
     * *"Beta's members"* is now drawn by which bindings are set rather than by remembering a
     * predicate at every call site (AD-2, P-4).
     */
    it('does not widen a bound organization’s read with the caller’s memberships elsewhere', async () => {
      await bind(runner, { organizationId: ORG_A, accountId: ACCOUNT_BOTH });
      expect(await visibleMemberships()).toEqual([{ account: ACCOUNT_BOTH, org: ORG_A }]);
    });

    // The same read with no organization bound at all — which is the state the guard is actually in
    // when it runs, and the one a single-policy table answers with silence.
    it('answers the pre-tenant lookup from the account alone', async () => {
      await bind(runner, { accountId: ACCOUNT_BETA_ONLY });
      expect(await visibleMemberships()).toEqual([{ account: ACCOUNT_BETA_ONLY, org: ORG_B }]);
    });

    it('sees nothing with neither organization nor account bound', async () => {
      await bind(runner, {});
      expect(await visibleMemberships()).toEqual([]);
    });

    it('cannot grant itself membership of another tenant (WITH CHECK)', async () => {
      await bind(runner, { organizationId: ORG_A, accountId: ACCOUNT_BOTH });
      await expect(
        runner.query(
          `INSERT INTO identity.membership (account_id, organization_id, role)
                VALUES ($1, $2, 'organization_administrator')`,
          [ACCOUNT_BETA_ONLY, ORG_B],
        ),
      ).rejects.toThrow(/row-level security/i);
    });

    it('cannot change another tenant’s member’s role', async () => {
      await bind(runner, { organizationId: ORG_A });
      const { affected } = writeResult(
        await runner.query(
          `UPDATE identity.membership SET role = 'organization_administrator'
            WHERE organization_id = $1 RETURNING id`,
          [ORG_B],
        ),
      );
      expect(affected).toBe(0);
    });

    /**
     * **Both halves now, where task 130 left one.** This used to assert the asymmetry —
     * `membership_self_select` grants *read* and nothing more, so the row was visible from a session
     * scoped to Alpha and not writable. Narrowing the policy removes the read as well, so the
     * assertion becomes the stronger one: from a session acting for Alpha, the caller's own Beta
     * membership is neither readable nor writable.
     *
     * The write half is kept rather than dropped as redundant. It is `membership_tenant_update`'s
     * `USING` clause that refuses it, not the select policy, so the two could be changed
     * independently — and a future widening of the read must not quietly restore the write with it.
     */
    it('can neither see nor edit its own membership in an organization it is not acting for', async () => {
      await bind(runner, { organizationId: ORG_A, accountId: ACCOUNT_BOTH });

      const visible = (await runner.query(
        `SELECT role FROM identity.membership WHERE account_id = $1 AND organization_id = $2`,
        [ACCOUNT_BOTH, ORG_B],
      )) as { role: string }[];
      expect(visible).toEqual([]);

      const { affected } = writeResult(
        await runner.query(
          `UPDATE identity.membership SET role = 'organization_administrator'
            WHERE account_id = $1 AND organization_id = $2 RETURNING id`,
          [ACCOUNT_BOTH, ORG_B],
        ),
      );
      expect(affected).toBe(0);
    });

    it('cannot move a membership to another tenant (WITH CHECK)', async () => {
      await bind(runner, { organizationId: ORG_A });
      await expect(
        runner.query(`UPDATE identity.membership SET organization_id = $1 WHERE organization_id = $2`, [
          ORG_B,
          ORG_A,
        ]),
      ).rejects.toThrow(/row-level security/i);
    });
  });
});

/**
 * `organization_directory_select` — the pre-tenant read, and the proof that it stays pre-tenant
 * (task 25.3, FR-12).
 *
 * The switcher and `AuthGuard` need the *names* of every organization an account belongs to, and
 * `core.organization` was readable only as the bound tenant — so the join returned nothing. The
 * policy that fixes it is conditioned on `app.current_org` being unset, and the whole safety of the
 * design is in that conjunct: a request that has resolved a tenant sees exactly what it saw before,
 * which matters because task 29 is about to put IDNO, registered address and contact details on
 * this row.
 *
 * A policy is only as good as the state it is *not* active in, so all three are asserted here —
 * including the one that would be silently wrong. Without the first conjunct the second case below
 * would return two organizations and no other test in the repository would notice.
 */
describe('the organization directory is readable only before a tenant is bound (task 25.3)', () => {
  const ACCOUNT = '01920000-0000-7000-8000-0000000000d1';

  describe.each([
    ['esg_app — the runtime role', 'DB_USER', 'DB_PASSWORD', 'easyesg-directory-app'],
    ['esg_migrator — the owner', 'DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-directory-owner'],
  ])('as %s', (_label, userKey, passwordKey, applicationName) => {
    let dataSource: DataSource;
    let runner: QueryRunner;

    beforeAll(async () => {
      dataSource = await connect(required(userKey), required(passwordKey), applicationName);
    }, 30_000);

    afterAll(async () => {
      if (dataSource?.isInitialized) await dataSource.destroy();
    });

    beforeEach(async () => {
      runner = dataSource.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      await bind(runner, {});
      await runner.query(
        `INSERT INTO core.organization (id, name, country_code)
         VALUES ($1, 'Alpha SRL', 'MD'), ($2, 'Beta SRL', 'MD')`,
        [ORG_A, ORG_B],
      );
      await runner.query(`INSERT INTO identity.account (id, email, locale) VALUES ($1,'ana@x.md','ro')`, [
        ACCOUNT,
      ]);
      for (const organization of [ORG_A, ORG_B]) {
        await bind(runner, { organizationId: organization });
        await runner.query(
          `INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,'editor')`,
          [ACCOUNT, organization],
        );
      }
    });

    afterEach(async () => {
      await runner.rollbackTransaction();
      await runner.release();
    });

    it('shows an account every organization it belongs to, by name, before a tenant is bound', async () => {
      await bind(runner, { accountId: ACCOUNT });
      expect(await visibleIds(runner)).toEqual([ORG_A, ORG_B]);
    });

    /**
     * The conjunct doing the work. Same account, same memberships — but a tenant is bound, so the
     * tenant policy alone applies and the directory adds nothing. Remove
     * `app.current_org IS NULL` from the policy and this test is the only thing that fails.
     */
    it('adds nothing once a tenant is bound, which is every ordinary request', async () => {
      await bind(runner, { organizationId: ORG_A, accountId: ACCOUNT });
      expect(await visibleIds(runner)).toEqual([ORG_A]);
    });

    it('shows nothing to an account bound with no memberships at all', async () => {
      await bind(runner, { accountId: '01920000-0000-7000-8000-0000000000d9' });
      expect(await visibleIds(runner)).toEqual([]);
    });

    // Removing access (FR-59) removes the organization from the directory, though the row stays.
    it('drops an organization the account was removed from', async () => {
      await bind(runner, { organizationId: ORG_B });
      await runner.query(
        `UPDATE identity.membership SET status = 'removed', removed_at = now()
          WHERE account_id = $1`,
        [ACCOUNT],
      );

      await bind(runner, { accountId: ACCOUNT });
      expect(await visibleIds(runner)).toEqual([ORG_A]);
    });
  });
});

/**
 * FR-59 made structural rather than remembered (task 25.1).
 *
 * Removing a member is a `status` change, so that the membership's own history — when the role was
 * granted, by whom, when it was withdrawn — survives alongside the field-level attribution
 * `core.field_change` already keeps. That is a rule the application could simply forget in task
 * 25.2 or 26.2, which is why it is not the application's to keep: no runtime role holds `DELETE` on
 * the table, so the destructive path does not exist to be taken by mistake.
 *
 * The row still leaves on the cascade from its account (NFR-28's erasure) or its organization —
 * referential-integrity actions bypass row security by design, so those keep working.
 */
describe('a membership cannot be deleted by any runtime role (FR-59)', () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = await connect(
      required('DB_MIGRATOR_USER'),
      required('DB_MIGRATOR_PASSWORD'),
      'easyesg-isolation-membership-privileges',
    );
  }, 30_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it.each(['esg_app', 'esg_worker', 'esg_admin_ro'])('holds for %s', async (role) => {
    const [{ permitted }] = await dataSource.query<{ permitted: boolean }[]>(
      `SELECT has_table_privilege($1, 'identity.membership', 'DELETE') AS permitted`,
      [role],
    );
    expect(permitted).toBe(false);
  });
});

/**
 * Proves that `FORCE` is the clause doing the work, not `ENABLE` alone.
 *
 * Without this, the owner suite above passes and nobody can say why. The whole trap §7.6 records
 * is that a table's owner is exempt from its own policies regardless of `rolbypassrls`, so a
 * migration saying only `ENABLE ROW LEVEL SECURITY` produces a database that looks protected,
 * passes every application-role probe, and leaks completely to the role that runs migrations and
 * to anyone holding its credentials.
 *
 * The proof drops `FORCE` inside a transaction and shows isolation collapsing, then rolls back.
 * Only the owner may run the `ALTER`, which is why this is separate from the two-role suite.
 */
describe('FORCE ROW LEVEL SECURITY is what subjects the owner (§7.6)', () => {
  let dataSource: DataSource;
  let runner: QueryRunner;

  beforeAll(async () => {
    dataSource = await connect(
      required('DB_MIGRATOR_USER'),
      required('DB_MIGRATOR_PASSWORD'),
      'easyesg-isolation-force-probe',
    );
  }, 30_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('collapses to full visibility the moment FORCE is dropped', async () => {
    runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await bind(runner, {});
      await runner.query(
        `INSERT INTO core.organization (id, name, country_code)
         VALUES ($1, 'Alpha SRL', 'MD'), ($2, 'Beta SRL', 'MD')`,
        [ORG_A, ORG_B],
      );
      await bind(runner, { organizationId: ORG_A });
      expect(await visibleIds(runner)).toEqual([ORG_A]);

      await runner.query(`ALTER TABLE core.organization NO FORCE ROW LEVEL SECURITY`);

      // Same connection, same bound tenant, same query — and now the owner sees both tenants.
      // This is precisely what would have shipped had the migration said ENABLE and stopped.
      expect(await visibleIds(runner)).toEqual([ORG_A, ORG_B]);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });

  it('leaves FORCE in place afterwards, so the proof cannot damage the schema', async () => {
    // A type argument, not a cast: `DataSource.query` is generic, unlike `QueryRunner.query`
    // whose `useStructuredResult` overload makes one select the wrong signature.
    const rows = await dataSource.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }[]>(
      `SELECT relrowsecurity, relforcerowsecurity FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'core' AND c.relname = 'organization'`,
    );
    expect(rows[0]).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
  });
});

/**
 * The `core` tables task 29.3 added, probed the same way (FR-17, FR-20).
 *
 * **These are the first tenant tables with a parent-child pair**, so the isolation question has a
 * second half the organization and membership suites above could not ask: a site's tenant is not
 * merely *declared* by its own `organization_id`, it is **tied** to its entity's by the composite
 * foreign key §7.3 specifies. The last test is that tie — a site claiming one tenant while its
 * entity belongs to another is refused by the database, not by a policy that would happily enforce
 * whatever the column said.
 */
describe.each([
  ['esg_app — the runtime role', 'DB_USER', 'DB_PASSWORD', 'easyesg-isolation-entity-app'],
  [
    'esg_migrator — the table owner, which only FORCE subjects to policy',
    'DB_MIGRATOR_USER',
    'DB_MIGRATOR_PASSWORD',
    'easyesg-isolation-entity-owner',
  ],
])('reporting entities are isolated as %s (AD-2, NFR-63)', (_label, userKey, passwordKey, applicationName) => {
  let dataSource: DataSource;
  let runner: QueryRunner;

  const ENTITY_A = '01930000-0000-7000-8000-00000000ea01';
  const ENTITY_B = '01930000-0000-7000-8000-00000000eb01';

  beforeAll(async () => {
    dataSource = await connect(required(userKey), required(passwordKey), applicationName);
  }, 30_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  beforeEach(async () => {
    runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    await runner.query(
      `INSERT INTO core.organization (id, name, country_code)
         VALUES ($1, 'Alpha SRL', 'MD'), ($2, 'Beta SRL', 'MD')`,
      [ORG_A, ORG_B],
    );
    // Seeded with each tenant bound, because these carry a real `WITH CHECK` — unlike the tenant
    // root's permissive exception, seeding them any other way is refused, which is half the point.
    for (const [organizationId, entityId, name] of [
      [ORG_A, ENTITY_A, 'Brutăria Alpha'],
      [ORG_B, ENTITY_B, 'Brutăria Beta'],
    ] as const) {
      await bind(runner, { organizationId });
      await runner.query(
        `INSERT INTO core.reporting_entity (id, organization_id, name) VALUES ($1, $2, $3)`,
        [entityId, organizationId, name],
      );
      await runner.query(
        `INSERT INTO core.site (organization_id, reporting_entity_id, name)
              VALUES ($1, $2, 'Sediu')`,
        [organizationId, entityId],
      );
      await runner.query(
        `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year,
                                            period_start, period_start_tz, period_end, period_end_tz,
                                            template_version, taxonomy_version)
              VALUES ($1, $2, 2026, '2026-01-01', 'Europe/Chisinau', '2026-12-31', 'Europe/Chisinau',
                      '1.3.0', '2026-05-01')`,
        [organizationId, entityId],
      );
    }
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  const visible = async (table: string): Promise<number> => {
    // No WHERE clause. That absence is the assertion.
    const rows = (await runner.query(`SELECT id FROM ${table}`)) as unknown[];
    return rows.length;
  };

  it('shows a tenant only its own entities, sites and periods', async () => {
    await bind(runner, { organizationId: ORG_A });
    expect(await visible('core.reporting_entity')).toBe(1);
    expect(await visible('core.site')).toBe(1);
    expect(await visible('core.reporting_period')).toBe(1);

    await bind(runner, { organizationId: ORG_B });
    expect(await visible('core.reporting_entity')).toBe(1);
    expect(await visible('core.reporting_period')).toBe(1);
  });

  /**
   * The exclusion constraint sees every row, RLS or not — constraints are enforced below row
   * security by design. What makes that safe rather than a cross-tenant leak is the composite
   * foreign key: a period's entity is tied to its own tenant, so two tenants can hold identically
   * dated periods and never collide. Asserted because the alternative — an overlap refusal that
   * revealed another tenant's filing calendar — is exactly the kind of thing nobody would notice.
   */
  it('lets two tenants hold identically dated periods, which the exclusion constraint does not confuse', async () => {
    await bind(runner, { organizationId: ORG_A });
    const rows = (await runner.query(
      `SELECT period_start::text AS period_start FROM core.reporting_period`,
    )) as { period_start: string }[];
    expect(rows).toHaveLength(1);
    expect(rows[0].period_start).toBe('2026-01-01');

    await bind(runner, { organizationId: ORG_B });
    const others = (await runner.query(
      `SELECT period_start::text AS period_start FROM core.reporting_period`,
    )) as { period_start: string }[];
    expect(others).toHaveLength(1);
    expect(others[0].period_start).toBe('2026-01-01');
  });

  it('returns nothing for another tenant’s entity asked for by id', async () => {
    await bind(runner, { organizationId: ORG_A });
    const rows = (await runner.query(`SELECT id FROM core.reporting_entity WHERE id = $1`, [
      ENTITY_B,
    ])) as unknown[];
    // Not an error — zero rows. "Not yours" and "not there" are one answer, which is what stops the
    // route becoming a cross-tenant existence oracle.
    expect(rows).toHaveLength(0);
  });

  it('sees nothing with no tenant bound, and does not raise', async () => {
    await bind(runner, {});
    expect(await visible('core.reporting_entity')).toBe(0);
    expect(await visible('core.site')).toBe(0);
  });

  it('cannot rename another tenant’s entity', async () => {
    await bind(runner, { organizationId: ORG_A });
    const result = (await runner.query(
      `UPDATE core.reporting_entity SET name = 'Taken' WHERE id = $1 RETURNING id`,
      [ENTITY_B],
    )) as [unknown[], number];
    expect(result[0]).toHaveLength(0);
  });

  it('cannot archive another tenant’s entity', async () => {
    await bind(runner, { organizationId: ORG_A });
    const result = (await runner.query(
      `UPDATE core.reporting_entity SET status = 'archived', archived_at = now()
        WHERE id = $1 RETURNING id`,
      [ENTITY_B],
    )) as [unknown[], number];
    expect(result[0]).toHaveLength(0);
  });

  it('cannot move its own entity to another tenant (WITH CHECK)', async () => {
    await bind(runner, { organizationId: ORG_A });
    await expect(
      runner.query(`UPDATE core.reporting_entity SET organization_id = $2 WHERE id = $1`, [
        ENTITY_A,
        ORG_B,
      ]),
    ).rejects.toThrow(/row-level security/i);
  });

  it('cannot attach a site to another tenant’s entity, by foreign key as well as by policy', async () => {
    await bind(runner, { organizationId: ORG_A });
    // The tenant column says ORG_A, which the INSERT policy admits — and the composite foreign key
    // refuses it anyway, because the pair (entity, tenant) does not exist. That is §7.3's tie
    // doing the work a policy alone cannot: RLS enforces whatever the column claims, and this is
    // what stops the column claiming something false.
    await expect(
      runner.query(
        `INSERT INTO core.site (organization_id, reporting_entity_id, name)
              VALUES ($1, $2, 'Smuggled')`,
        [ORG_A, ENTITY_B],
      ),
    ).rejects.toThrow(/foreign key|violates/i);
  });

  it('cannot write a snapshot for another tenant, and cannot rewrite one at all', async () => {
    await bind(runner, { organizationId: ORG_A });
    await runner.query(
      `INSERT INTO core.entity_snapshot (organization_id, reporting_entity_id, payload)
            VALUES ($1, $2, '{"name":"Brutăria Alpha"}'::jsonb)`,
      [ORG_A, ENTITY_A],
    );

    // FR-18 rests on the snapshot being immutable: a closed period keeps the values in force when
    // it was prepared. Two layers refuse it — `esg_app` holds no UPDATE grant, and no role has an
    // UPDATE policy — and the two fail differently: a missing grant raises, a missing policy matches
    // zero rows. The assertion is "nothing was rewritten", which both satisfy, so it holds for the
    // runtime role and the owner alike without either being asserted as the mechanism.
    const updated = (await runner.query(
      `UPDATE core.entity_snapshot SET payload = '{}'::jsonb WHERE reporting_entity_id = $1 RETURNING id`,
      [ENTITY_A],
    ).catch(() => [[], 0])) as [unknown[], number];
    expect(updated[0]).toHaveLength(0);
  });
});

/**
 * Stage 3's three tenant tables, probed across tenants (Stage 3's close review): **an export's record**
 * (`core.export_artifact`, task 44), **a migrated report's retained state** (`core.report_migration`, task 67.19) and
 * **the metering stream** (`audit.metering_event`, task 62.1). `schema-invariants` proves each has row security enabled
 * and forced; only a probe proves the condition is the right one — an export and its file are read by the export's id
 * (`GET /exports/{id}`), so `export_artifact_tenant_select` alone stands between a tenant and another's file, and S-49
 * reads a migration by its id the same way.
 *
 * **Seeded once and committed, by the owner bound to each organization**, because no one runtime role may write all
 * three — the request tier states an export, the worker records a migration — and a role can only probe rows another
 * connection committed. Fresh ids per run; the organizations are deleted after, which cascades the export and the
 * migration. **The two metering events stay**: the stream is append-only even to its owner, as every suite's events do.
 */
describe.each([
  ['esg_app — the runtime role', 'DB_USER', 'DB_PASSWORD', 'easyesg-isolation-stage3-app'],
  ['esg_worker — the worker, which writes two of the three', 'DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-isolation-stage3-worker'],
  [
    'esg_migrator — the table owner, which only FORCE subjects to policy',
    'DB_MIGRATOR_USER',
    'DB_MIGRATOR_PASSWORD',
    'easyesg-isolation-stage3-owner',
  ],
])('an export, a migration and a metering event are isolated as %s (AD-2, NFR-63)', (_label, userKey, passwordKey, applicationName) => {
  const ORGANIZATIONS = [randomUUID(), randomUUID()] as const;
  const TABLES = ['core.export_artifact', 'core.report_migration', 'audit.metering_event'] as const;
  let owner: DataSource;
  let dataSource: DataSource;
  let runner: QueryRunner;

  beforeAll(async () => {
    owner = await connect(required('DB_MIGRATOR_USER'), required('DB_MIGRATOR_PASSWORD'), `${applicationName}-seed`);
    for (const organizationId of ORGANIZATIONS) {
      await asOrganization(owner, organizationId, async (run) => {
        await run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Probă SRL', 'MD')`, [organizationId]);
        const [entity] = (await run(
          `INSERT INTO core.reporting_entity (organization_id, name) VALUES ($1, 'Probă') RETURNING id`,
          [organizationId],
        )) as { id: string }[];
        const [period] = (await run(
          `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year,
                                              period_start, period_start_tz, period_end, period_end_tz,
                                              template_version, taxonomy_version)
                VALUES ($1, $2, 2026, '2026-01-01', 'Europe/Chisinau', '2026-12-31', 'Europe/Chisinau',
                        '1.3.0', '2026-05-01') RETURNING id`,
          [organizationId, entity.id],
        )) as { id: string }[];
        const [report] = (await run(
          `INSERT INTO core.report (organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
                VALUES ($1, $2, 'basic', 'open', '1.3.0', '2026-05-01') RETURNING id`,
          [organizationId, period.id],
        )) as { id: string }[];
        // The export's insert stamps its requester from the bound account, a bare uuid.
        await run(`SELECT set_config('app.current_user', $1, true)`, [randomUUID()]);
        await run(
          `INSERT INTO core.export_artifact (organization_id, report_id, format, locale) VALUES ($1, $2, 'pdf', 'ro')`,
          [organizationId, report.id],
        );
        await run(
          `INSERT INTO core.report_migration (organization_id, report_id, run_id, from_taxonomy_version,
                                              from_template_version, to_taxonomy_version, to_template_version, status)
                VALUES ($1, $2, $3, '2026-02-01', '1.2.0', '2026-05-01', '1.3.0', 'migrated')`,
          [organizationId, report.id, randomUUID()],
        );
        await run(
          `INSERT INTO audit.metering_event (organization_id, action, quantity, event_key)
                VALUES ($1, 'test.isolation_probe', 1, $2)`,
          [organizationId, `test.isolation_probe/${randomUUID()}`],
        );
      });
    }
    dataSource = await connect(required(userKey), required(passwordKey), applicationName);
  }, 30_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
    for (const organizationId of ORGANIZATIONS) {
      await asOrganization(owner, organizationId, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [organizationId]));
    }
    await owner.destroy();
  });

  beforeEach(async () => {
    runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  /** Rows of a table with no `WHERE` clause — that absence is the assertion. */
  const visibleOrganizations = async (table: string): Promise<string[]> => {
    const rows = (await runner.query(`SELECT organization_id::text AS id FROM ${table}`)) as { id: string }[];
    return rows.map((row) => row.id);
  };

  it.each(TABLES)('shows a tenant only its own row of %s', async (table) => {
    for (const organizationId of ORGANIZATIONS) {
      await bind(runner, { organizationId });
      expect(await visibleOrganizations(table)).toEqual([organizationId]);
    }
  });

  it.each(TABLES)('shows nothing of %s with no tenant bound', async (table) => {
    await bind(runner, {});
    expect(await visibleOrganizations(table)).toEqual([]);
  });
});

/**
 * Task 117.2: the probes AD-2 owes the advisor's way in (FR-195, FR-199; §12.5.6's task-117 row). Three properties, each
 * at the database boundary as every probe here is, and each as the runtime role and as the owner FORCE subjects:
 *
 * - **The grant's entities bound every entity-owned table** (117.3): with `app.current_entities` naming one entity a bare
 *   `SELECT` of each of the eighteen tables reaches that entity's row and never the other's; an empty set reaches none;
 *   unset, nothing narrows, which is every direct member's request. A write naming the withheld entity is refused.
 * - **A binding never spans two organizations**: `app.current_org` is one `uuid`, so a list in it raises rather than
 *   widening, and there is no second setting a resolver could fill.
 * - **Bound to the firm, the client is invisible** — the board's path, which reads with the firm bound: an active
 *   relationship and a member of the firm with the client in their scope reach none of the client's rows, the
 *   relationship's own row aside, which both sides read by design (task 116).
 *
 * Seeded once as the owner, committed, and deleted with the organizations.
 */
describe.each([
  ['esg_app — the runtime role', 'DB_USER', 'DB_PASSWORD', 'easyesg-isolation-entity-scope-app'],
  [
    'esg_migrator — the table owner, which only FORCE subjects to policy',
    'DB_MIGRATOR_USER',
    'DB_MIGRATOR_PASSWORD',
    'easyesg-isolation-entity-scope-owner',
  ],
])('an advisor’s reach is bound to one organization and the granted entities, as %s (task 117.2)', (_label, userKey, passwordKey, applicationName) => {
  const FIRM = randomUUID();
  const CLIENT = randomUUID();
  const ADVISOR = randomUUID();
  const ENTITIES = [randomUUID(), randomUUID()] as const;
  const REPORTS: string[] = [];
  /** One table of each shape: an entity named by `id`, by its own column, and inherited from a period and a report. */
  const TABLES = [
    'core.reporting_entity',
    'core.site',
    'core.reporting_period',
    'core.report',
    'core.report_disclosure_value',
  ] as const;
  let owner: DataSource;
  let dataSource: DataSource;
  let runner: QueryRunner;

  beforeAll(async () => {
    owner = await connect(required('DB_MIGRATOR_USER'), required('DB_MIGRATOR_PASSWORD'), `${applicationName}-seed`);
    await owner.query(`INSERT INTO identity.account (id, email, locale) VALUES ($1, $2, 'ro')`, [
      ADVISOR,
      `${ADVISOR}@entity-scope.test`,
    ]);
    await asOrganization(owner, FIRM, async (run) => {
      await run(`INSERT INTO core.organization (id, name, country_code, type) VALUES ($1, 'Firma SRL', 'MD', 'advisor')`, [FIRM]);
      await run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, 'editor')`, [ADVISOR, FIRM]);
    });
    await asOrganization(owner, CLIENT, async (run) => {
      await run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Client SRL', 'MD')`, [CLIENT]);
      for (const entityId of ENTITIES) {
        await run(`INSERT INTO core.reporting_entity (id, organization_id, name) VALUES ($1, $2, $3)`, [
          entityId,
          CLIENT,
          `Entitate ${entityId.slice(0, 4)}`,
        ]);
        await run(`INSERT INTO core.site (organization_id, reporting_entity_id, name) VALUES ($1, $2, 'Sediu')`, [CLIENT, entityId]);
        const [period] = (await run(
          `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year,
                                              period_start, period_start_tz, period_end, period_end_tz,
                                              template_version, taxonomy_version)
                VALUES ($1, $2, 2026, '2026-01-01', 'Europe/Chisinau', '2026-12-31', 'Europe/Chisinau',
                        '1.3.0', '2026-05-01') RETURNING id`,
          [CLIENT, entityId],
        )) as { id: string }[];
        const [report] = (await run(
          `INSERT INTO core.report (organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
                VALUES ($1, $2, 'basic', 'open', '1.3.0', '2026-05-01') RETURNING id`,
          [CLIENT, period.id],
        )) as { id: string }[];
        REPORTS.push(report.id);
        await run(
          `INSERT INTO core.report_disclosure_value (organization_id, report_id, element_key, state)
                VALUES ($1, $2, 'TotalEnergyConsumption', 'ok')`,
          [CLIENT, report.id],
        );
      }
    });
    await asOrganization(owner, FIRM, async (run) => {
      await run(
        `INSERT INTO core.org_relationship (organization_id, related_organization_id, kind, organization_type)
              VALUES ($1, $2, 'peer', 'advisor')`,
        [FIRM, CLIENT],
      );
      await run(`INSERT INTO core.advisor_staff_scope (organization_id, account_id, client_organization_id) VALUES ($1, $2, $3)`, [
        FIRM,
        ADVISOR,
        CLIENT,
      ]);
    });
    // The grant is the client's own write (task 283).
    await asOrganization(owner, CLIENT, (run) =>
      run(`UPDATE core.org_relationship SET state = 'active', ${MOVED_NOW}, entity_scope = ARRAY[$2]::uuid[] WHERE organization_id = $1`, [
        FIRM,
        ENTITIES[0],
      ]),
    );
    dataSource = await connect(required(userKey), required(passwordKey), applicationName);
  }, 30_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
    for (const organizationId of [FIRM, CLIENT]) {
      await asOrganization(owner, organizationId, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [organizationId]));
    }
    await owner.query(`DELETE FROM identity.account WHERE id = $1`, [ADVISOR]);
    await owner.destroy();
  });

  beforeEach(async () => {
    runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  const bindEntities = (entities: string) =>
    runner.query(`SELECT set_config('app.current_entities', $1, true)`, [entities]);

  /** The entities a table's rows belong to, with no `WHERE` clause — that absence is the assertion. */
  const visibleEntities = async (table: string): Promise<string[]> => {
    const column = table === 'core.reporting_entity' ? 'id' : 'reporting_entity_id';
    const rows = (await runner.query(`SELECT ${column}::text AS entity FROM ${table}`)) as { entity: string }[];
    return rows.map((row) => row.entity);
  };

  it.each(TABLES)('reaches only the granted entity’s rows of %s', async (table) => {
    await bind(runner, { organizationId: CLIENT, accountId: ADVISOR });
    await bindEntities(`{${ENTITIES[0]}}`);
    expect(await visibleEntities(table)).toEqual([ENTITIES[0]]);
  });

  it.each(TABLES)('reaches no row of %s under a grant of nothing', async (table) => {
    await bind(runner, { organizationId: CLIENT, accountId: ADVISOR });
    await bindEntities('{}');
    expect(await visibleEntities(table)).toEqual([]);
  });

  it.each(TABLES)('narrows nothing of %s where no entity set is bound, which is a direct member’s request', async (table) => {
    await bind(runner, { organizationId: CLIENT, accountId: ADVISOR });
    expect([...(await visibleEntities(table))].sort()).toEqual([...ENTITIES].sort());
  });

  /**
   * The report is invisible to the writer, so the trigger finds no entity for the value, and the entity scope's
   * `WITH CHECK` — which PostgreSQL applies before the column's `NOT NULL` — refuses the row.
   */
  it('refuses a value written into the withheld entity’s report, its entity being unreadable to the writer', async () => {
    await bind(runner, { organizationId: CLIENT, accountId: ADVISOR });
    await bindEntities(`{${ENTITIES[0]}}`);
    await expect(
      runner.query(
        `INSERT INTO core.report_disclosure_value (organization_id, report_id, element_key, state)
              VALUES ($1, $2, 'Turnover', 'ok')`,
        [CLIENT, REPORTS[1]],
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('refuses an entity moved out of the grant (WITH CHECK)', async () => {
    await bind(runner, { organizationId: CLIENT, accountId: ADVISOR });
    await bindEntities(`{${ENTITIES[0]}}`);
    await expect(
      runner.query(`UPDATE core.site SET reporting_entity_id = $1 WHERE reporting_entity_id = $2`, [ENTITIES[1], ENTITIES[0]]),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('cannot bind two organizations at once: a list in the binding raises rather than widening', async () => {
    await bind(runner, { organizationId: `{${FIRM},${CLIENT}}`, accountId: ADVISOR });
    await expect(runner.query(`SELECT id FROM core.organization`)).rejects.toMatchObject({ code: '22P02' });
  });

  it('shows the firm none of the client’s rows while the firm is bound, whatever its relationship and scope say', async () => {
    await bind(runner, { organizationId: FIRM, accountId: ADVISOR });
    const clientRows = (await runner.query(
      `SELECT 'organization' AS kind FROM core.organization WHERE id = $1
       UNION ALL SELECT 'entity' FROM core.reporting_entity
       UNION ALL SELECT 'report' FROM core.report
       UNION ALL SELECT 'value' FROM core.report_disclosure_value`,
      [CLIENT],
    )) as unknown[];
    expect(clientRows).toEqual([]);
    const relationships = (await runner.query(`SELECT related_organization_id FROM core.org_relationship`)) as {
      related_organization_id: string;
    }[];
    expect(relationships).toEqual([{ related_organization_id: CLIENT }]);
  });
});

/**
 * Task 249.3: the probe AD-2 owes the monitor's copy (FR-229; D-18; §12.5.6's task-249 row). A monitor reads its clients'
 * shared figures from a copy held in its own tenant, so the property is the one every tenant table has, asked from the
 * side that has a reason to look across: **bound to the monitor, a bare `SELECT` reaches its copy and none of the client's
 * rows** — not the organization, entity, report or value the copy was taken from, though an active relationship and a
 * request naming the report say the client shares it. Bound to the client, the copy is out of reach; bound to nobody, so
 * is everything. And a copy row cannot be filed under the client from the monitor's binding.
 *
 * Three roles: the request tier's, the worker's — which writes the copy — and the owner FORCE subjects. **What refuses the
 * last is not the same for each** (task 270): the request tier holds no `INSERT` at all, so its refusal is the grant's and
 * is asserted as that, while the two roles that may write meet the policy. Seeded once as the owner, committed, and
 * deleted with the organizations; the naming's outbox row with them.
 */
describe.each([
  [
    'esg_app — the runtime role',
    'DB_USER',
    'DB_PASSWORD',
    'easyesg-isolation-shared-copy-app',
    refusedByGrant('table', 'monitor_shared_figure'),
  ],
  [
    'esg_worker — the copy’s writer',
    'DB_WORKER_USER',
    'DB_WORKER_PASSWORD',
    'easyesg-isolation-shared-copy-worker',
    refusedByPolicy('monitor_shared_figure'),
  ],
  [
    'esg_migrator — the table owner, which only FORCE subjects to policy',
    'DB_MIGRATOR_USER',
    'DB_MIGRATOR_PASSWORD',
    'easyesg-isolation-shared-copy-owner',
    refusedByPolicy('monitor_shared_figure'),
  ],
])('a monitor reaches its copy and no client row, as %s (task 249.3)', (_label, userKey, passwordKey, applicationName, refusal) => {
  const MONITOR = randomUUID();
  const CLIENT = randomUUID();
  const CLIENT_TABLES = ['core.reporting_entity', 'core.reporting_period', 'core.report', 'core.report_disclosure_value'] as const;
  const COPY_TABLES = ['core.monitor_shared_report', 'core.monitor_shared_figure'] as const;
  let requestId: string;
  let owner: DataSource;
  let dataSource: DataSource;
  let runner: QueryRunner;

  beforeAll(async () => {
    owner = await connect(required('DB_MIGRATOR_USER'), required('DB_MIGRATOR_PASSWORD'), `${applicationName}-seed`);
    let reportId = '';
    let relationshipId = '';
    await asOrganization(owner, CLIENT, async (run) => {
      await run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Client SRL', 'MD')`, [CLIENT]);
      const [entity] = (await run(
        `INSERT INTO core.reporting_entity (organization_id, name) VALUES ($1, 'Entitate') RETURNING id`,
        [CLIENT],
      )) as { id: string }[];
      const [period] = (await run(
        `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year,
                                            period_start, period_start_tz, period_end, period_end_tz,
                                            template_version, taxonomy_version)
              VALUES ($1, $2, 2026, '2026-01-01', 'Europe/Chisinau', '2026-12-31', 'Europe/Chisinau',
                      '1.3.0', '2026-05-01') RETURNING id`,
        [CLIENT, entity.id],
      )) as { id: string }[];
      const [report] = (await run(
        `INSERT INTO core.report (organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
              VALUES ($1, $2, 'basic', 'open', '1.3.0', '2026-05-01') RETURNING id`,
        [CLIENT, period.id],
      )) as { id: string }[];
      reportId = report.id;
      await run(
        `INSERT INTO core.report_disclosure_value (organization_id, report_id, element_key, state, value_numeric)
              VALUES ($1, $2, 'Turnover', 'ok', 840000)`,
        [CLIENT, report.id],
      );
    });
    await asOrganization(owner, MONITOR, async (run) => {
      await run(`INSERT INTO core.organization (id, name, country_code, type) VALUES ($1, 'Banca SA', 'MD', 'monitor')`, [MONITOR]);
      const [relationship] = (await run(
        `INSERT INTO core.org_relationship (organization_id, related_organization_id, kind, organization_type)
              VALUES ($1, $2, 'peer', 'monitor') RETURNING id`,
        [MONITOR, CLIENT],
      )) as { id: string }[];
      relationshipId = relationship.id;
    });
    // The grant is the client's own write (task 283).
    await asOrganization(owner, CLIENT, (run) =>
      run(`UPDATE core.org_relationship SET state = 'active', ${MOVED_NOW} WHERE id = $1`, [relationshipId]),
    );
    await asOrganization(owner, MONITOR, async (run) => {
      const [asked] = (await run(
        `INSERT INTO core.monitor_report_request (organization_id, relationship_id, client_organization_id,
                                                  fiscal_year, scope, due_date, due_date_tz)
              VALUES ($1, $2, $3, 2026, 'basic', '2099-06-30', 'Europe/Chisinau') RETURNING id`,
        [MONITOR, relationshipId, CLIENT],
      )) as { id: string }[];
      requestId = asked.id;
    });
    await asOrganization(owner, CLIENT, (run) =>
      run(`UPDATE core.monitor_report_request SET named_report_id = $1, named_scope = 'basic', named_at = now() WHERE id = $2`, [
        reportId,
        requestId,
      ]),
    );
    await asOrganization(owner, MONITOR, async (run) => {
      await run(
        `INSERT INTO core.monitor_shared_report (request_id, organization_id, relationship_id, client_organization_id,
                                                 report_id, report_state, completion_status)
              VALUES ($1, $2, $3, $4, $5, 'draft', 'not_started')`,
        [requestId, MONITOR, relationshipId, CLIENT, reportId],
      );
      await run(
        `INSERT INTO core.monitor_shared_figure (organization_id, request_id, client_organization_id, report_state,
                                                 element_key, value_numeric)
              VALUES ($1, $2, $3, 'draft', 'Turnover', 840000)`,
        [MONITOR, requestId, CLIENT],
      );
    });
    dataSource = await connect(required(userKey), required(passwordKey), applicationName);
  }, 30_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
    await owner.query(`DELETE FROM audit.outbox_event WHERE organization_id = $1`, [MONITOR]);
    for (const organizationId of [MONITOR, CLIENT]) {
      await asOrganization(owner, organizationId, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [organizationId]));
    }
    await owner.destroy();
  });

  beforeEach(async () => {
    runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  /** The organizations a table's rows belong to, with no `WHERE` clause — that absence is the assertion. */
  const visibleOrganizations = async (table: string): Promise<string[]> => {
    const rows = (await runner.query(`SELECT DISTINCT organization_id::text AS organization FROM ${table}`)) as {
      organization: string;
    }[];
    return rows.map((row) => row.organization);
  };

  it.each(COPY_TABLES)('shows the monitor its own copy in %s', async (table) => {
    await bind(runner, { organizationId: MONITOR });
    expect(await visibleOrganizations(table)).toEqual([MONITOR]);
  });

  it.each(CLIENT_TABLES)('shows the monitor no client row of %s, the report shared or not', async (table) => {
    await bind(runner, { organizationId: MONITOR });
    expect(await visibleOrganizations(table)).not.toContain(CLIENT);
  });

  it('shows the monitor no client organization by id', async () => {
    await bind(runner, { organizationId: MONITOR });
    expect(await runner.query(`SELECT id FROM core.organization WHERE id = $1`, [CLIENT])).toEqual([]);
  });

  it.each(COPY_TABLES)('shows the client none of the monitor’s copy in %s', async (table) => {
    await bind(runner, { organizationId: CLIENT });
    expect(await visibleOrganizations(table)).toEqual([]);
  });

  it.each(COPY_TABLES)('shows nothing of %s with no tenant bound', async (table) => {
    await bind(runner, {});
    expect(await visibleOrganizations(table)).toEqual([]);
  });

  it('cannot file a copied figure under the client from the monitor’s binding', async () => {
    await bind(runner, { organizationId: MONITOR });
    await expect(
      runner.query(
        `INSERT INTO core.monitor_shared_figure (organization_id, request_id, client_organization_id, report_state,
                                                 element_key, value_numeric)
              VALUES ($1, $2, $1, 'draft', 'Assets', 1)`,
        [CLIENT, requestId],
      ),
    ).rejects.toMatchObject(refusal);
  });
});
