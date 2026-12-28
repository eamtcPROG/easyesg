import { randomUUID } from 'node:crypto';
import type { DataSource, QueryRunner } from 'typeorm';
import { deleteGrantHalfRows } from '../src/infrastructure/persistence/migrations/1790294400000-support-access-grants';
import { deleteReportGrantRows } from '../src/infrastructure/persistence/migrations/1795219200000-support-access-with-request';
import { backfillLastRaisedAt } from '../src/infrastructure/persistence/migrations/1790640000000-notification-cancellation';
import { deleteAddressDeliveries } from '../src/infrastructure/persistence/migrations/1790726400000-address-notices';
import { backfillNoticeApplication } from '../src/infrastructure/persistence/migrations/1790812800000-notice-application';
import { backfillPasswordChangedAt } from '../src/infrastructure/persistence/migrations/1791244800000-password-changed-at';
import {
  moveIdentifiersToEntities,
  moveIdentifiersToOrganizations,
} from '../src/infrastructure/persistence/migrations/1791331200000-identifiers-on-entity';
import {
  moveProfileToEntities,
  moveProfileToOrganizations,
} from '../src/infrastructure/persistence/migrations/1791417600000-profile-on-entity';
import { backfillVersionWindows } from '../src/infrastructure/persistence/migrations/1791504000000-configuration-version-window';
import { rewriteColonKeys } from '../src/infrastructure/persistence/migrations/1792540800000-outbox-key-queueable';
import { refuseRepeatedFiscalYears } from '../src/infrastructure/persistence/migrations/1792627200000-period-fiscal-year-unique';
import {
  renameTemplatePinsToDates,
  renameTemplatePinsToReleases,
} from '../src/infrastructure/persistence/migrations/1792886400000-template-release-pins';
import { CONSOLE_ROLES, grantEveryConsoleRole } from '../src/infrastructure/persistence/migrations/1793750400000-console-roles';
import { backfillReportUpdateCause } from '../src/infrastructure/persistence/migrations/1794182400000-report-update-cause';
import { backfillOrganizationType } from '../src/infrastructure/persistence/migrations/1795392000000-organization-type';
import { backfillReportingEntity } from '../src/infrastructure/persistence/migrations/1795651200000-entity-dimension';
import { deleteWaitingRequests } from '../src/infrastructure/persistence/migrations/1795996800000-monitor-relationship';
import { clearWithdrawnNamings } from '../src/infrastructure/persistence/migrations/1797033600000-writes-below-the-api';
import {
  qualifyActivityCodes,
  unqualifyActivityCodes,
} from '../src/infrastructure/persistence/migrations/1797465600000-activity-code-revision';
import { deleteRegistrationGrants } from '../src/infrastructure/persistence/migrations/1797724800000-registration-grant';
import { connectAs } from './support/database';

/**
 * The migrations' data steps, run against rows (task 164; §12.5.6's task-164 row). `migrations:check` applies and
 * reverts over empty tables, so a statement that acts only on rows is never run against one — above all one that
 * lifts `FORCE ROW LEVEL SECURITY`, under which the owner's statement matches nothing and says nothing.
 *
 * **Each case runs a migration's own step** — exported from its file, the SQL `up` or `down` runs — **as the
 * migration owner, against rows it seeds, inside a transaction it rolls back**, and asserts the rows the step exists
 * to move. Removing a step's `NO FORCE`/`FORCE` pair makes it touch nothing, and its case fails. **A later
 * migration's data step adds a case here**, beside its exported function.
 *
 * **Seeding and reading lift `FORCE` themselves** (`unforced`), because the owner is subject to the tables' policies
 * and binds no organization; the step always runs with `FORCE` in place, which is the condition it must survive.
 */
describe('the migrations’ data steps, against rows (task 164)', () => {
  let owner: DataSource;

  beforeAll(async () => {
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-data-steps-owner');
  });

  afterAll(async () => {
    if (owner?.isInitialized) await owner.destroy();
  });

  /** Runs a case inside a transaction that is always rolled back, so nothing a case seeds or moves outlives it. */
  const inRolledBack = async (work: (runner: QueryRunner) => Promise<void>): Promise<void> => {
    const runner = owner.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await work(runner);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  };

  /**
   * Seeds or reads with `FORCE` lifted for the table, and restores it — the step itself never runs inside this. No
   * `finally`: a failed statement aborts the transaction, the case rolls it back, and a restore attempted after would
   * report the abort in place of the statement that caused it.
   */
  const unforced = async <T>(runner: QueryRunner, table: string, work: () => Promise<T>): Promise<T> => {
    await runner.query(`ALTER TABLE ${table} NO FORCE ROW LEVEL SECURITY`);
    const result = await work();
    await runner.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
    return result;
  };

  const NOTICE = 'notification.notification';

  const seedNotice = (runner: QueryRunner, notice: { id: string; organizationId: string; category: string }) =>
    runner.query(
      `INSERT INTO notification.notification
              (id, organization_id, category_key, subject_ref, recipient_scope, deep_link, application,
               params, state, raised_at, last_raised_at)
       VALUES ($1, $2, $3, $4, 'default', '/', 'web', '{}'::jsonb, 'raised', now() - interval '1 hour', now())`,
      [notice.id, notice.organizationId, notice.category, `data-steps:${notice.id}`],
    );

  it('task 50.1.3’s backfill starts each notice’s latest raise at its first', async () => {
    await inRolledBack(async (runner) => {
      const id = randomUUID();
      await unforced(runner, NOTICE, () =>
        seedNotice(runner, { id, organizationId: randomUUID(), category: 'identity.invitation' }),
      );

      await backfillLastRaisedAt(runner);

      const [row] = (await unforced(runner, NOTICE, () =>
        runner.query(`SELECT last_raised_at = raised_at AS backfilled FROM notification.notification WHERE id = $1`, [id]),
      )) as { backfilled: boolean }[];
      expect(row).toEqual({ backfilled: true });
    });
  });

  it('task 165’s backfill names each notice’s application from its category', async () => {
    await inRolledBack(async (runner) => {
      const console = randomUUID();
      const web = randomUUID();
      const organizationId = randomUUID();
      // The column as it was before the step: present, and empty.
      await runner.query(`ALTER TABLE notification.notification ALTER COLUMN application DROP NOT NULL`);
      await unforced(runner, NOTICE, async () => {
        await seedNotice(runner, { id: console, organizationId, category: 'platform.admin_invitation' });
        await seedNotice(runner, { id: web, organizationId, category: 'identity.invitation' });
        await runner.query(`UPDATE notification.notification SET application = NULL WHERE id = ANY($1::uuid[])`, [
          [console, web],
        ]);
      });

      await backfillNoticeApplication(runner);

      const rows = (await unforced(runner, NOTICE, () =>
        runner.query(`SELECT id, application FROM notification.notification WHERE id = ANY($1::uuid[])`, [
          [console, web],
        ]),
      )) as { id: string; application: string | null }[];
      expect(Object.fromEntries(rows.map((row) => [row.id, row.application]))).toEqual({
        [console]: 'console',
        [web]: 'web',
      });
    });
  });

  it('task 67.24’s backfill gives a report-update notice with no cause the factor set’s, and leaves the rest', async () => {
    await inRolledBack(async (runner) => {
      const organizationId = randomUUID();
      const before = randomUUID();
      const after = randomUUID();
      const reminder = randomUUID();
      const factorParams = { reach: 'one', setLabel: '2026.1', newSetLabel: '2026.2', entityName: 'E', fiscalYear: '2026' };
      await unforced(runner, NOTICE, async () => {
        await seedNotice(runner, { id: before, organizationId, category: 'reporting.report_update' });
        await seedNotice(runner, { id: after, organizationId, category: 'reporting.report_update' });
        await seedNotice(runner, { id: reminder, organizationId, category: 'reporting.manual_reminder' });
        await runner.query(`UPDATE notification.notification SET params = $2::jsonb WHERE id = $1`, [
          before,
          JSON.stringify(factorParams),
        ]);
        await runner.query(`UPDATE notification.notification SET params = $2::jsonb WHERE id = $1`, [
          after,
          JSON.stringify({ reach: 'one', cause: 'migrated', version: '2', entityName: 'E', fiscalYear: '2026' }),
        ]);
      });

      await backfillReportUpdateCause(runner);

      const rows = (await unforced(runner, NOTICE, () =>
        runner.query(`SELECT id, params FROM notification.notification WHERE id = ANY($1::uuid[])`, [
          [before, after, reminder],
        ]),
      )) as { id: string; params: Record<string, string> }[];
      expect(Object.fromEntries(rows.map((row) => [row.id, row.params]))).toEqual({
        [before]: { ...factorParams, cause: 'factors', version: '' },
        [after]: { reach: 'one', cause: 'migrated', version: '2', entityName: 'E', fiscalYear: '2026' },
        [reminder]: {},
      });
    });
  });

  it('task 116.4’s backfill makes every existing organization a direct SME, and keeps a type already set', async () => {
    await inRolledBack(async (runner) => {
      const [untyped, typed] = [randomUUID(), randomUUID()];
      // The state `up` leaves between adding the column and constraining it: every existing row untyped.
      await runner.query(`ALTER TABLE core.organization ALTER COLUMN type DROP NOT NULL`);
      await unforced(runner, 'core.organization', async () => {
        await runner.query(
          `INSERT INTO core.organization (id, name, type, country_code) VALUES ($1, 'Untyped', NULL, 'MD'), ($2, 'Typed', 'advisor', 'MD')`,
          [untyped, typed],
        );
      });

      await backfillOrganizationType(runner);

      const rows = await unforced(
        runner,
        'core.organization',
        () =>
          runner.query(`SELECT id, type FROM core.organization WHERE id = ANY($1::uuid[])`, [[untyped, typed]]) as Promise<
            { id: string; type: string }[]
          >,
      );
      expect(Object.fromEntries(rows.map((row) => [row.id, row.type]))).toEqual({
        [untyped]: 'direct_sme',
        [typed]: 'advisor',
      });
    });
  });

  it('task 245.1’s revert removes a monitor’s waiting requests, and keeps every relationship that names a client', async () => {
    await inRolledBack(async (runner) => {
      const [monitor, client] = [randomUUID(), randomUUID()];
      const relationships = 'core.org_relationship';
      await unforced(runner, 'core.organization', () =>
        runner.query(
          `INSERT INTO core.organization (id, name, type, country_code) VALUES ($1, 'Banca Verde', 'monitor', 'MD'), ($2, 'Cașcaval', 'direct_sme', 'MD')`,
          [monitor, client],
        ),
      );
      await unforced(runner, relationships, () =>
        runner.query(
          `INSERT INTO core.org_relationship (organization_id, related_organization_id, kind, organization_type, client_name, invited_email, invited_name_key)
           VALUES ($1, $2, 'peer', 'monitor', 'Cașcaval', NULL, NULL),
                  ($1, NULL, 'peer', 'monitor', 'Lactate', 'ana@data-steps.test', 'lactate')`,
          [monitor, client],
        ),
      );

      await deleteWaitingRequests(runner);

      const rows = (await unforced(runner, relationships, () =>
        runner.query(`SELECT related_organization_id FROM core.org_relationship WHERE organization_id = $1`, [monitor]),
      )) as { related_organization_id: string | null }[];
      expect(rows).toEqual([{ related_organization_id: client }]);
    });
  });

  it('task 282’s clearing takes the naming off a withdrawn report request, records it, and leaves an open one’s', async () => {
    await inRolledBack(async (runner) => {
      const [monitor, client, relationship, withdrawn, open, report] = Array.from({ length: 6 }, () => randomUUID());
      const requests = 'core.monitor_report_request';
      // The state `up` finds: the constraint it adds afterwards not there yet.
      await runner.query(`ALTER TABLE ${requests} DROP CONSTRAINT monitor_report_request_withdrawn_unnamed`);
      await unforced(runner, 'core.organization', () =>
        runner.query(
          `INSERT INTO core.organization (id, name, type, country_code) VALUES ($1, 'Banca Verde', 'monitor', 'MD'), ($2, 'Cașcaval', 'direct_sme', 'MD')`,
          [monitor, client],
        ),
      );
      await unforced(runner, 'core.org_relationship', () =>
        runner.query(
          `INSERT INTO core.org_relationship (id, organization_id, related_organization_id, kind, organization_type, state)
           VALUES ($1, $2, $3, 'peer', 'monitor', 'active')`,
          [relationship, monitor, client],
        ),
      );
      await unforced(runner, requests, () =>
        runner.query(
          `INSERT INTO ${requests}
             (id, organization_id, relationship_id, client_organization_id, fiscal_year, scope, due_date, due_date_tz,
              named_report_id, named_scope, named_at, withdrawn_at)
           VALUES ($1, $3, $4, $5, 2025, 'basic', '2026-06-30', 'Europe/Chisinau', $6, 'basic', now(), now()),
                  ($2, $3, $4, $5, 2026, 'basic', '2027-06-30', 'Europe/Chisinau', $6, 'basic', now(), NULL)`,
          [withdrawn, open, monitor, relationship, client, report],
        ),
      );

      await clearWithdrawnNamings(runner);

      const rows = (await unforced(runner, requests, () =>
        runner.query(`SELECT id, named_report_id, named_scope, named_at IS NULL AS unnamed FROM ${requests} WHERE organization_id = $1`, [
          monitor,
        ]),
      )) as { id: string; named_report_id: string | null; named_scope: string | null; unnamed: boolean }[];
      expect(Object.fromEntries(rows.map(({ id, ...naming }) => [id, naming]))).toEqual({
        [withdrawn]: { named_report_id: null, named_scope: null, unnamed: true },
        [open]: { named_report_id: report, named_scope: 'basic', unnamed: false },
      });
      const trail = (await unforced(runner, 'core.field_change', () =>
        runner.query(
          `SELECT old_value, new_value FROM core.field_change
            WHERE record_id = $1 AND field_name = 'named_report_id' AND operation = 'UPDATE'`,
          [withdrawn],
        ),
      )) as { old_value: string | null; new_value: string | null }[];
      expect(trail).toEqual([{ old_value: report, new_value: null }]);
    });
  });

  /**
   * Task 117.3's backfill, against a locked filing: the derived column is emptied the way the expand half leaves it —
   * nullable, no trigger to fill it — and the step must fill the report from its period and the value from its report,
   * through the lock's guard and without a trail row, and put `FORCE` and every trigger back.
   */
  it('task 117.3’s backfill files every row under its parent’s entity, a locked period’s included, and records nothing', async () => {
    await inRolledBack(async (runner) => {
      const [{ id: organizationId }] = (await unforced(runner, 'core.organization', () =>
        runner.query(`INSERT INTO core.organization (name, country_code) VALUES ('Livada SRL', 'MD') RETURNING id`),
      )) as { id: string }[];
      const [{ id: entityId }] = (await unforced(runner, 'core.reporting_entity', () =>
        runner.query(`INSERT INTO core.reporting_entity (organization_id, name) VALUES ($1, 'Livada') RETURNING id`, [
          organizationId,
        ]),
      )) as { id: string }[];
      const [{ id: periodId }] = (await unforced(runner, 'core.reporting_period', () =>
        runner.query(
          `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year, period_start,
                  period_start_tz, period_end, period_end_tz, template_version, taxonomy_version)
           VALUES ($1, $2, 2026, '2026-01-01', 'Europe/Chisinau', '2026-12-31', 'Europe/Chisinau', '1.3.0', '2026-05-01')
           RETURNING id`,
          [organizationId, entityId],
        ),
      )) as { id: string }[];
      const [{ id: reportId }] = (await unforced(runner, 'core.reporting_period', () =>
        unforced(runner, 'core.report', () =>
          runner.query(
            `INSERT INTO core.report (organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
             VALUES ($1, $2, 'basic', 'open', '1.3.0', '2026-05-01') RETURNING id`,
            [organizationId, periodId],
          ),
        ),
      )) as { id: string }[];
      await unforced(runner, 'core.report', () =>
        unforced(runner, 'core.report_disclosure_value', () =>
          runner.query(
            `INSERT INTO core.report_disclosure_value (organization_id, report_id, element_key, state)
             VALUES ($1, $2, 'Turnover', 'ok')`,
            [organizationId, reportId],
          ),
        ),
      );
      await unforced(runner, 'core.reporting_period', () =>
        runner.query(`UPDATE core.reporting_period SET locked_at = now() WHERE id = $1`, [periodId]),
      );

      // The expand half's state: the column nullable, nothing filling it, every row without it.
      for (const table of ['core.report', 'core.report_disclosure_value']) {
        await runner.query(`ALTER TABLE ${table} ALTER COLUMN reporting_entity_id DROP NOT NULL`);
        await unforced(runner, table, async () => {
          await runner.query(`ALTER TABLE ${table} DISABLE TRIGGER USER`);
          await runner.query(`UPDATE ${table} SET reporting_entity_id = NULL WHERE organization_id = $1`, [organizationId]);
          await runner.query(`ALTER TABLE ${table} ENABLE TRIGGER USER`);
        });
      }
      const trailBefore = (await unforced(runner, 'core.field_change', () =>
        runner.query(`SELECT count(*)::int AS n FROM core.field_change WHERE organization_id = $1`, [organizationId]),
      )) as { n: number }[];

      await backfillReportingEntity(runner);

      const guarantees = (await runner.query(
        `SELECT c.relname, c.relforcerowsecurity AS forced,
                (SELECT string_agg(DISTINCT t.tgenabled::text, '') FROM pg_trigger t
                  WHERE t.tgrelid = c.oid AND NOT t.tgisinternal) AS triggers
           FROM pg_class c WHERE c.oid IN ('core.reporting_period'::regclass, 'core.report'::regclass,
                                           'core.report_disclosure_value'::regclass) ORDER BY 1`,
      )) as { relname: string; forced: boolean; triggers: string }[];
      expect(guarantees).toEqual([
        { relname: 'report', forced: true, triggers: 'O' },
        { relname: 'report_disclosure_value', forced: true, triggers: 'O' },
        { relname: 'reporting_period', forced: true, triggers: 'O' },
      ]);

      const filed = (await unforced(runner, 'core.report', () =>
        unforced(runner, 'core.report_disclosure_value', () =>
          runner.query(
            `SELECT 'report' AS kind, reporting_entity_id FROM core.report WHERE organization_id = $1
             UNION ALL
             SELECT 'value', reporting_entity_id FROM core.report_disclosure_value WHERE organization_id = $1
             ORDER BY 1`,
            [organizationId],
          ),
        ),
      )) as { kind: string; reporting_entity_id: string | null }[];
      expect(filed).toEqual([
        { kind: 'report', reporting_entity_id: entityId },
        { kind: 'value', reporting_entity_id: entityId },
      ]);

      const trailAfter = (await unforced(runner, 'core.field_change', () =>
        runner.query(`SELECT count(*)::int AS n FROM core.field_change WHERE organization_id = $1`, [organizationId]),
      )) as { n: number }[];
      expect(trailAfter).toEqual(trailBefore);
    });
  });

  it('task 297’s rewrite gives every stored activity code its revision, an archived entity’s too, and records nothing', async () => {
    await inRolledBack(async (runner) => {
      const ENTITY = 'core.reporting_entity';
      // The column as it was before the check, which the migration adds after its data step.
      await runner.query(`ALTER TABLE ${ENTITY} DROP CONSTRAINT reporting_entity_nace_codes_carry_revision`);
      const [{ id: organizationId }] = (await unforced(runner, 'core.organization', () =>
        runner.query(`INSERT INTO core.organization (name, country_code) VALUES ('Moara SRL', 'MD') RETURNING id`),
      )) as { id: string }[];
      await unforced(runner, ENTITY, () =>
        runner.query(
          `INSERT INTO core.reporting_entity (organization_id, name, nace_codes, status, archived_at)
           VALUES ($1, 'Activă', '{10.71,A}', 'active', NULL),
                  ($1, 'Arhivată', '{47.91}', 'archived', now()),
                  ($1, 'Neclasificată', '{}', 'active', NULL)`,
          [organizationId],
        ),
      );
      const held = async () =>
        (await unforced(runner, ENTITY, () =>
          runner.query(`SELECT name, nace_codes, updated_at = created_at AS untouched FROM ${ENTITY} WHERE organization_id = $1 ORDER BY name`, [
            organizationId,
          ]),
        )) as { name: string; nace_codes: string[]; untouched: boolean }[];
      const trail = async () =>
        (await unforced(runner, 'core.field_change', () =>
          runner.query(`SELECT count(*)::int AS n FROM core.field_change WHERE organization_id = $1`, [organizationId]),
        )) as { n: number }[];
      const before = { rows: await held(), trail: await trail() };

      await qualifyActivityCodes(runner);

      expect((await held()).map((row) => row.nace_codes)).toEqual([['2:10.71', '2:A'], ['2:47.91'], []]);
      expect((await held()).map((row) => row.untouched)).toEqual(before.rows.map((row) => row.untouched));
      expect(await trail()).toEqual(before.trail);

      await unqualifyActivityCodes(runner);
      expect(await held()).toEqual(before.rows);
      const [guarantees] = (await runner.query(
        `SELECT relforcerowsecurity AS forced,
                (SELECT string_agg(DISTINCT t.tgenabled::text, '') FROM pg_trigger t
                  WHERE t.tgrelid = c.oid AND NOT t.tgisinternal) AS triggers
           FROM pg_class c WHERE c.oid = '${ENTITY}'::regclass`,
      )) as { forced: boolean; triggers: string }[];
      expect(guarantees).toEqual({ forced: true, triggers: 'O' });
    });
  });

  it('task 169’s backfill dates each password by its row’s last write, and keeps a date already set', async () => {
    await inRolledBack(async (runner) => {
      // `identity.credential` carries no row-level security, so nothing is lifted around the seed or the read.
      const seedAccount = async (email: string, updatedAt: string): Promise<string> => {
        const [{ id }] = (await runner.query(
          `INSERT INTO identity.account (email, locale) VALUES ($1, 'ro') RETURNING id`,
          [email],
        )) as { id: string }[];
        await runner.query(
          `INSERT INTO identity.credential (account_id, password_hash, updated_at) VALUES ($1, 'hash', $2)`,
          [id, updatedAt],
        );
        return id;
      };
      const undated = await seedAccount(`data-steps-${randomUUID()}@example.test`, '2026-02-12T09:30:00Z');
      const dated = await seedAccount(`data-steps-${randomUUID()}@example.test`, '2026-03-01T00:00:00Z');

      // The state `up` leaves between adding the column and constraining it: every existing row undated.
      await runner.query(`ALTER TABLE identity.credential ALTER COLUMN password_changed_at DROP NOT NULL`);
      await runner.query(`UPDATE identity.credential SET password_changed_at = NULL WHERE account_id = $1`, [undated]);
      await runner.query(
        `UPDATE identity.credential SET password_changed_at = '2026-01-05T00:00:00Z' WHERE account_id = $1`,
        [dated],
      );

      await backfillPasswordChangedAt(runner);

      const rows = (await runner.query(
        `SELECT account_id, password_changed_at FROM identity.credential WHERE account_id = ANY($1::uuid[])`,
        [[undated, dated]],
      )) as { account_id: string; password_changed_at: Date }[];
      expect(
        Object.fromEntries(rows.map((row) => [row.account_id, row.password_changed_at.toISOString()])),
      ).toEqual({
        [undated]: '2026-02-12T09:30:00.000Z',
        [dated]: '2026-01-05T00:00:00.000Z',
      });
    });
  });

  it('task 50.1.4’s revert removes the deliveries to an address, and keeps an account’s', async () => {
    await inRolledBack(async (runner) => {
      const notice = randomUUID();
      const organizationId = randomUUID();
      const deliveries = 'notification.delivery';
      await unforced(runner, NOTICE, () => seedNotice(runner, { id: notice, organizationId, category: 'identity.invitation' }));
      await unforced(runner, deliveries, async () => {
        await runner.query(
          `INSERT INTO notification.delivery (notification_id, organization_id, recipient_address, channel, outcome)
           VALUES ($1, $2, 'someone@data-steps.test', 'email', 'delivered')`,
          [notice, organizationId],
        );
        await runner.query(
          `INSERT INTO notification.delivery (notification_id, organization_id, recipient_account_id, channel, outcome)
           VALUES ($1, $2, $3, 'email', 'delivered')`,
          [notice, organizationId, randomUUID()],
        );
      });

      await deleteAddressDeliveries(runner);

      const rows = (await unforced(runner, deliveries, () =>
        runner.query(
          `SELECT recipient_account_id IS NOT NULL AS to_account FROM notification.delivery WHERE notification_id = $1`,
          [notice],
        ),
      )) as { to_account: boolean }[];
      expect(rows).toEqual([{ to_account: true }]);
    });
  });

  it('task 67.9’s revert removes every support-access row but an acquisition', async () => {
    await inRolledBack(async (runner) => {
      const log = 'audit.support_access_log';
      const request = randomUUID();
      const acquisition = randomUUID();
      const organizationId = randomUUID();
      const requesterId = randomUUID();
      await unforced(runner, log, async () => {
        await runner.query(
          `INSERT INTO audit.support_access_log
                  (id, entry_kind, requester_id, organization_id, ticket_reference, reason)
           VALUES ($1, 'request', $2, $3, 'DATA-164', 'A migration data step, exercised')`,
          [request, requesterId, organizationId],
        );
        await runner.query(
          `INSERT INTO audit.support_access_log (id, entry_kind, requester_id, organization_id, purpose)
           VALUES ($1, 'acquisition', $2, $3, 'organization_register')`,
          [acquisition, requesterId, organizationId],
        );
      });

      await deleteGrantHalfRows(runner);

      const rows = (await unforced(runner, log, () =>
        runner.query(`SELECT id FROM audit.support_access_log WHERE id = ANY($1::uuid[])`, [[request, acquisition]]),
      )) as { id: string }[];
      expect(rows).toEqual([{ id: acquisition }]);
    });
  });

  it('task 238’s revert removes a grant given with a request and the rows against it, and nothing else', async () => {
    await inRolledBack(async (runner) => {
      const log = 'audit.support_access_log';
      const [grant, grantRead, request, requestRead] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
      const organizationId = randomUUID();
      const memberId = randomUUID();
      const operatorId = randomUUID();
      await unforced(runner, log, async () => {
        await runner.query(
          `INSERT INTO audit.support_access_log
                  (id, entry_kind, requester_id, organization_id, actor_id, actor_realm, ticket_reference, report_id)
           VALUES ($1, 'report_grant', $2, $3, $2, 'organization', 'SR-000238', $4)`,
          [grant, memberId, organizationId, randomUUID()],
        );
        await runner.query(
          `INSERT INTO audit.support_access_log
                  (id, entry_kind, requester_id, organization_id, ticket_reference, reason)
           VALUES ($1, 'request', $2, $3, 'SR-000164', 'A migration data step, exercised')`,
          [request, operatorId, organizationId],
        );
        for (const [id, under] of [[grantRead, grant], [requestRead, request]]) {
          await runner.query(
            `INSERT INTO audit.support_access_log (id, entry_kind, request_id, requester_id, organization_id, purpose)
             VALUES ($1, 'access', $2, $3, $4, 'reports')`,
            [id, under, operatorId, organizationId],
          );
        }
      });

      await deleteReportGrantRows(runner);

      const rows = (await unforced(runner, log, () =>
        runner.query(`SELECT id FROM audit.support_access_log WHERE id = ANY($1::uuid[]) ORDER BY id`, [
          [grant, grantRead, request, requestRead],
        ]),
      )) as { id: string }[];
      expect(rows.map((row) => row.id).sort()).toEqual([request, requestRead].sort());
    });
  });

  describe('task 175’s identifiers, between the organization and its entities', () => {
    const ORGANIZATION = 'core.organization';
    const ENTITY = 'core.reporting_entity';

    /** The schema both steps run in: the entity's columns and the organization's, side by side. */
    const restoreOrganizationIdentifiers = (runner: QueryRunner) =>
      runner.query(`ALTER TABLE core.organization ADD COLUMN idno text, ADD COLUMN lei text`);

    const seedOrganization = async (
      runner: QueryRunner,
      organization: { name: string; idno?: string; lei?: string },
    ): Promise<string> => {
      const [{ id }] = (await unforced(runner, ORGANIZATION, () =>
        runner.query(
          `INSERT INTO core.organization (name, country_code, idno, lei) VALUES ($1, 'MD', $2, $3) RETURNING id`,
          [organization.name, organization.idno ?? null, organization.lei ?? null],
        ),
      )) as { id: string }[];
      return id;
    };

    const seedEntity = async (
      runner: QueryRunner,
      entity: { organizationId: string; name: string; createdAt: string; archived?: boolean; idno?: string },
    ): Promise<string> => {
      const [{ id }] = (await unforced(runner, ENTITY, () =>
        runner.query(
          `INSERT INTO core.reporting_entity (organization_id, name, status, archived_at, created_at, idno)
           VALUES ($1, $2, $3, CASE WHEN $3 = 'archived' THEN $4::timestamptz END, $4, $5) RETURNING id`,
          [entity.organizationId, entity.name, entity.archived ? 'archived' : 'active', entity.createdAt, entity.idno ?? null],
        ),
      )) as { id: string }[];
      return id;
    };

    const entitiesOf = async (runner: QueryRunner, organizationId: string) =>
      (await unforced(runner, ENTITY, () =>
        runner.query(
          `SELECT id, name, idno, lei FROM core.reporting_entity WHERE organization_id = $1 ORDER BY created_at, id`,
          [organizationId],
        ),
      )) as { id: string; name: string; idno: string | null; lei: string | null }[];

    it('`up` moves them onto the oldest active entity, founds one where there is none, and leaves the rest', async () => {
      await inRolledBack(async (runner) => {
        await restoreOrganizationIdentifiers(runner);
        const group = await seedOrganization(runner, { name: 'Grup', idno: '1009600041284', lei: '5299000J2N45DDNE4Y28' });
        const archived = await seedEntity(runner, {
          organizationId: group,
          name: 'Veche',
          createdAt: '2026-01-01T00:00:00Z',
          archived: true,
        });
        const receiving = await seedEntity(runner, { organizationId: group, name: 'Mama', createdAt: '2026-02-01T00:00:00Z' });
        const later = await seedEntity(runner, { organizationId: group, name: 'Fiica', createdAt: '2026-03-01T00:00:00Z' });
        const alone = await seedOrganization(runner, { name: 'Singur', idno: '1003600012345' });
        const bare = await seedOrganization(runner, { name: 'Fără' });

        await moveIdentifiersToEntities(runner);

        expect(await entitiesOf(runner, group)).toEqual([
          { id: archived, name: 'Veche', idno: null, lei: null },
          { id: receiving, name: 'Mama', idno: '1009600041284', lei: '5299000J2N45DDNE4Y28' },
          { id: later, name: 'Fiica', idno: null, lei: null },
        ]);
        expect(await entitiesOf(runner, alone)).toEqual([
          { id: expect.any(String) as string, name: 'Singur', idno: '1003600012345', lei: null },
        ]);
        expect(await entitiesOf(runner, bare)).toEqual([]);
      });
    });

    it('`down` gives each organization its oldest active entity’s, and drops a later one’s', async () => {
      await inRolledBack(async (runner) => {
        await restoreOrganizationIdentifiers(runner);
        const group = await seedOrganization(runner, { name: 'Grup' });
        await seedEntity(runner, {
          organizationId: group,
          name: 'Veche',
          createdAt: '2026-01-01T00:00:00Z',
          archived: true,
          idno: '1002600000001',
        });
        await seedEntity(runner, {
          organizationId: group,
          name: 'Mama',
          createdAt: '2026-02-01T00:00:00Z',
          idno: '1009600041284',
        });
        await seedEntity(runner, {
          organizationId: group,
          name: 'Fiica',
          createdAt: '2026-03-01T00:00:00Z',
          idno: '1003600012345',
        });

        await moveIdentifiersToOrganizations(runner);

        const rows = (await unforced(runner, ORGANIZATION, () =>
          runner.query(`SELECT idno, lei FROM core.organization WHERE id = $1`, [group]),
        )) as { idno: string | null; lei: string | null }[];
        expect(rows).toEqual([{ idno: '1009600041284', lei: null }]);
      });
    });
  });

  describe('task 177’s profile, from the organization to the entities it describes', () => {
    const ORGANIZATION = 'core.organization';
    const ENTITY = 'core.reporting_entity';

    /** The schema both steps run in: the organization's columns back beside the entity's. */
    const restoreOrganizationProfile = (runner: QueryRunner) =>
      runner.query(`
        ALTER TABLE core.organization
          ADD COLUMN legal_form text, ADD COLUMN registered_address_line1 text, ADD COLUMN registered_address_line2 text,
          ADD COLUMN registered_locality text, ADD COLUMN registered_postal_code text,
          ADD COLUMN report_contact_name text, ADD COLUMN report_contact_email text`);

    interface Profile {
      legal_form?: string;
      registered_address_line1?: string;
      registered_locality?: string;
      report_contact_name?: string;
      report_contact_email?: string;
    }

    const seedOrganization = async (runner: QueryRunner, name: string, profile: Profile = {}): Promise<string> => {
      const [{ id }] = (await unforced(runner, ORGANIZATION, () =>
        runner.query(
          `INSERT INTO core.organization (name, country_code, legal_form, registered_address_line1, registered_locality,
                                          report_contact_name, report_contact_email)
           VALUES ($1, 'MD', $2, $3, $4, $5, $6) RETURNING id`,
          [
            name,
            profile.legal_form ?? null,
            profile.registered_address_line1 ?? null,
            profile.registered_locality ?? null,
            profile.report_contact_name ?? null,
            profile.report_contact_email ?? null,
          ],
        ),
      )) as { id: string }[];
      return id;
    };

    const seedEntity = async (
      runner: QueryRunner,
      entity: { organizationId: string; name: string; createdAt: string; archived?: boolean; profile?: Profile },
    ): Promise<string> => {
      const profile = entity.profile ?? {};
      const [{ id }] = (await unforced(runner, ENTITY, () =>
        runner.query(
          `INSERT INTO core.reporting_entity (organization_id, name, status, archived_at, created_at, legal_form,
                                              registered_address_line1, registered_locality,
                                              report_contact_name, report_contact_email)
           VALUES ($1, $2, $3, CASE WHEN $3 = 'archived' THEN $4::timestamptz END, $4, $5, $6, $7, $8, $9) RETURNING id`,
          [
            entity.organizationId,
            entity.name,
            entity.archived ? 'archived' : 'active',
            entity.createdAt,
            profile.legal_form ?? null,
            profile.registered_address_line1 ?? null,
            profile.registered_locality ?? null,
            profile.report_contact_name ?? null,
            profile.report_contact_email ?? null,
          ],
        ),
      )) as { id: string }[];
      return id;
    };

    const entitiesOf = async (runner: QueryRunner, organizationId: string) =>
      (await unforced(runner, ENTITY, () =>
        runner.query(
          `SELECT name, legal_form, registered_address_line1, registered_locality, report_contact_name,
                  report_contact_email
             FROM core.reporting_entity WHERE organization_id = $1 ORDER BY created_at, id`,
          [organizationId],
        ),
      )) as Record<string, string | null>[];

    it('`up` fills the oldest active entity’s address and form, every active entity’s contact, and founds one', async () => {
      await inRolledBack(async (runner) => {
        await restoreOrganizationProfile(runner);
        const group = await seedOrganization(runner, 'Grup', {
          legal_form: 'sa',
          registered_address_line1: 'str. Ștefan cel Mare 1',
          registered_locality: 'Chișinău',
          report_contact_name: 'Ana Rusu',
          report_contact_email: 'raport@grup.md',
        });
        await seedEntity(runner, { organizationId: group, name: 'Veche', createdAt: '2026-01-01T00:00:00Z', archived: true });
        await seedEntity(runner, {
          organizationId: group,
          name: 'Mama',
          createdAt: '2026-02-01T00:00:00Z',
          profile: { legal_form: 'srl' },
        });
        await seedEntity(runner, { organizationId: group, name: 'Fiica', createdAt: '2026-03-01T00:00:00Z' });
        const alone = await seedOrganization(runner, 'Singur', { report_contact_name: 'Ion Popa' });
        const bare = await seedOrganization(runner, 'Fără');

        await moveProfileToEntities(runner);

        const none = { legal_form: null, registered_address_line1: null, registered_locality: null };
        const contact = { report_contact_name: 'Ana Rusu', report_contact_email: 'raport@grup.md' };
        expect(await entitiesOf(runner, group)).toEqual([
          // Archived and not receiving: its master data is frozen (FR-20), so it takes nothing.
          { name: 'Veche', ...none, report_contact_name: null, report_contact_email: null },
          // Receiving: the address, and its own legal form kept over the organization's.
          {
            name: 'Mama',
            legal_form: 'srl',
            registered_address_line1: 'str. Ștefan cel Mare 1',
            registered_locality: 'Chișinău',
            ...contact,
          },
          // The report contact printed on every report the organization produced, so every active entity keeps it.
          { name: 'Fiica', ...none, ...contact },
        ]);
        expect(await entitiesOf(runner, alone)).toEqual([
          { name: 'Singur', ...none, report_contact_name: 'Ion Popa', report_contact_email: null },
        ]);
        expect(await entitiesOf(runner, bare)).toEqual([]);
      });
    });

    it('`down` gives each organization its receiving entity’s values', async () => {
      await inRolledBack(async (runner) => {
        await restoreOrganizationProfile(runner);
        const group = await seedOrganization(runner, 'Grup');
        await seedEntity(runner, {
          organizationId: group,
          name: 'Mama',
          createdAt: '2026-02-01T00:00:00Z',
          profile: { legal_form: 'srl', registered_locality: 'Chișinău', report_contact_name: 'Ana Rusu' },
        });
        await seedEntity(runner, {
          organizationId: group,
          name: 'Fiica',
          createdAt: '2026-03-01T00:00:00Z',
          profile: { legal_form: 'sa', registered_locality: 'Bălți' },
        });

        await moveProfileToOrganizations(runner);

        const rows = (await unforced(runner, ORGANIZATION, () =>
          runner.query(
            `SELECT legal_form, registered_locality, report_contact_name FROM core.organization WHERE id = $1`,
            [group],
          ),
        )) as Record<string, string | null>[];
        expect(rows).toEqual([{ legal_form: 'srl', registered_locality: 'Chișinău', report_contact_name: 'Ana Rusu' }]);
      });
    });
  });

  /**
   * Task 37.2's backfill: a version records the window it was published for where the schedule can say so, and stays
   * unrecorded where it cannot — a superseded version of a scope holding two windows, which a revert must refuse.
   */
  it('task 37.2’s backfill records each version’s window where the schedule can say it', async () => {
    await inRolledBack(async (runner) => {
      const seedVersion = async (scope: string, revision: number, state: string): Promise<string> => {
        const [row] = (await runner.query(
          `INSERT INTO config.entry_version (kind, scope, revision, state, payload, validity)
           VALUES ('data_steps', $1, $2, $3::config.entry_state, '{}'::jsonb, NULL) RETURNING id`,
          [scope, revision, state],
        )) as { id: string }[];
        return row.id;
      };
      const slot = (scope: string, validity: string, versionId: string) =>
        runner.query(
          `INSERT INTO config.entry_schedule (kind, scope, validity, version_id) VALUES ('data_steps', $1, $2::daterange, $3)`,
          [scope, validity, versionId],
        );

      // One window: its superseded revision and its revision in force were both published into it.
      await seedVersion('single', 1, 'superseded');
      await slot('single', '[,)', await seedVersion('single', 2, 'published'));
      // Two windows: each in-force version has its slot, and the superseded one could have been either's.
      await slot('dated', '[2026-01-01,2027-01-01)', await seedVersion('dated', 1, 'superseded'));
      await slot('dated', '[2027-01-01,)', await seedVersion('dated', 2, 'published'));
      await seedVersion('dated', 3, 'superseded');

      await backfillVersionWindows(runner);

      const rows = (await runner.query(
        `SELECT scope, revision, validity::text AS validity FROM config.entry_version
          WHERE kind = 'data_steps' ORDER BY scope, revision`,
      )) as { scope: string; revision: number; validity: string | null }[];
      expect(rows).toEqual([
        { scope: 'dated', revision: 1, validity: '[2026-01-01,2027-01-01)' },
        { scope: 'dated', revision: 2, validity: '[2027-01-01,)' },
        { scope: 'dated', revision: 3, validity: null },
        { scope: 'single', revision: 1, validity: '(,)' },
        { scope: 'single', revision: 2, validity: '(,)' },
      ]);
      // And the guarantee it lifted is back in place.
      await expect(
        runner.query(`UPDATE config.entry_version SET validity = NULL WHERE kind = 'data_steps' AND revision = 2`),
      ).rejects.toThrow(/immutable/);
    });
  });

  /**
   * Task 186's check, which refuses rather than moves (§12.5.6's task-186 row (1)): an entity holding a fiscal year twice
   * stops the migration, named, and nothing is changed. Without its `NO FORCE`/`FORCE` pair the read matches no row and
   * the first case's refusal never comes.
   */
  describe('task 186’s check, before one period per fiscal year', () => {
    const ORGANIZATION = 'core.organization';
    const ENTITY = 'core.reporting_entity';
    const PERIOD = 'core.reporting_period';

    /** The schema the step runs against: the key not yet added, so a repeated year can be seeded at all. */
    const dropFiscalYearKey = (runner: QueryRunner) =>
      runner.query(`ALTER TABLE core.reporting_period DROP CONSTRAINT reporting_period_fiscal_year_unique`);

    const seedEntity = async (runner: QueryRunner): Promise<{ organizationId: string; entityId: string }> => {
      const [{ id: organizationId }] = (await unforced(runner, ORGANIZATION, () =>
        runner.query(`INSERT INTO core.organization (name, country_code) VALUES ('Lina SRL', 'MD') RETURNING id`),
      )) as { id: string }[];
      const [{ id: entityId }] = (await unforced(runner, ENTITY, () =>
        runner.query(`INSERT INTO core.reporting_entity (organization_id, name) VALUES ($1, 'Brutăria') RETURNING id`, [
          organizationId,
        ]),
      )) as { id: string }[];
      return { organizationId, entityId };
    };

    const seedPeriod = async (
      runner: QueryRunner,
      period: { organizationId: string; entityId: string; fiscalYear: number; start: string; end: string },
    ): Promise<string> => {
      const [{ id }] = (await unforced(runner, PERIOD, () =>
        runner.query(
          `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year,
                  period_start, period_start_tz, period_end, period_end_tz, template_version, taxonomy_version)
           VALUES ($1, $2, $3, $4, 'Europe/Chisinau', $5, 'Europe/Chisinau', '1.3.0', '2026-05-01') RETURNING id`,
          [period.organizationId, period.entityId, period.fiscalYear, period.start, period.end],
        ),
      )) as { id: string }[];
      return id;
    };

    it('stops on an entity holding a year twice, naming it, and changes nothing', async () => {
      await inRolledBack(async (runner) => {
        await dropFiscalYearKey(runner);
        const held = await seedEntity(runner);
        // A transition period and the full year after it, both labelled 2026 — task 31.1's admitted case.
        const transition = await seedPeriod(runner, { ...held, fiscalYear: 2026, start: '2026-01-01', end: '2026-06-30' });
        const full = await seedPeriod(runner, { ...held, fiscalYear: 2026, start: '2026-07-01', end: '2027-06-30' });

        await expect(refuseRepeatedFiscalYears(runner)).rejects.toThrow(
          `entity ${held.entityId}, fiscal year 2026: periods ${transition}, ${full}`,
        );
        // The guarantee the step lifted is back in place, the refusal notwithstanding — read before anything below lifts
        // and restores it again, which would put it back whatever the step had done.
        const [{ forced }] = (await runner.query(
          `SELECT relforcerowsecurity AS forced FROM pg_class WHERE oid = 'core.reporting_period'::regclass`,
        )) as { forced: boolean }[];
        expect(forced).toBe(true);

        const rows = (await unforced(runner, PERIOD, () =>
          runner.query(`SELECT id, fiscal_year FROM core.reporting_period WHERE reporting_entity_id = $1 ORDER BY period_start`, [
            held.entityId,
          ]),
        )) as { id: string; fiscal_year: number }[];
        expect(rows).toEqual([
          { id: transition, fiscal_year: 2026 },
          { id: full, fiscal_year: 2026 },
        ]);
      });
    });

    it('lets the migration on where each entity holds each year once, another entity’s same year included', async () => {
      await inRolledBack(async (runner) => {
        await dropFiscalYearKey(runner);
        const first = await seedEntity(runner);
        const second = await seedEntity(runner);
        await seedPeriod(runner, { ...first, fiscalYear: 2025, start: '2025-01-01', end: '2025-12-31' });
        await seedPeriod(runner, { ...first, fiscalYear: 2026, start: '2026-01-01', end: '2026-12-31' });
        await seedPeriod(runner, { ...second, fiscalYear: 2026, start: '2026-01-01', end: '2026-12-31' });

        await expect(refuseRepeatedFiscalYears(runner)).resolves.toBeUndefined();
      });
    });
  });

  describe('task 45.3’s template pins, from the taxonomy’s date to EFRAG’s release', () => {
    /** One table's pins, read with `FORCE` lifted — each of the three tables a template pin is stored in. */
    const pins = async (
      runner: QueryRunner,
      table: 'core.reporting_period' | 'core.report' | 'core.export_artifact',
      organizationId: string,
    ) =>
      (
        (await unforced(runner, table, () =>
          runner.query(`SELECT template_version, taxonomy_version FROM ${table} WHERE organization_id = $1 ORDER BY 1`, [
            organizationId,
          ]),
        )) as { template_version: string; taxonomy_version: string }[]
      ).map((row) => `${row.template_version} ${row.taxonomy_version}`);

    /**
     * A FY2025 period locked under the February pins, and a FY2026 period with a locked report and an export record under
     * the May ones — so the step meets both pairs, both locks and the one table no lock guards.
     */
    const seedFiling = async (runner: QueryRunner): Promise<string> => {
      const accountId = randomUUID();
      const [{ id: organizationId }] = (await unforced(runner, 'core.organization', () =>
        runner.query(`INSERT INTO core.organization (name, country_code) VALUES ('Lina SRL', 'MD') RETURNING id`),
      )) as { id: string }[];
      const [{ id: entityId }] = (await unforced(runner, 'core.reporting_entity', () =>
        runner.query(`INSERT INTO core.reporting_entity (organization_id, name) VALUES ($1, 'Brutăria') RETURNING id`, [
          organizationId,
        ]),
      )) as { id: string }[];
      const period = (fiscalYear: number, pin: string, locked: boolean) =>
        unforced(runner, 'core.reporting_period', () =>
          runner.query(
            `INSERT INTO core.reporting_period (organization_id, reporting_entity_id, fiscal_year, period_start,
                    period_start_tz, period_end, period_end_tz, template_version, taxonomy_version, locked_at)
             VALUES ($1, $2, $3, make_date($3, 1, 1), 'Europe/Chisinau', make_date($3, 12, 31), 'Europe/Chisinau',
                     $4, $4, CASE WHEN $5 THEN now() END) RETURNING id`,
            [organizationId, entityId, fiscalYear, pin, locked],
          ),
        ) as Promise<{ id: string }[]>;
      await period(2025, '2026-02-01', true);
      const [{ id: periodId }] = await period(2026, '2026-05-01', false);
      // The report's entity is derived from its period (task 117.3), so the period's policy is lifted while it reads.
      const [{ id: reportId }] = (await unforced(runner, 'core.reporting_period', () =>
        unforced(runner, 'core.report', () =>
          runner.query(
            `INSERT INTO core.report (organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
             VALUES ($1, $2, 'basic', 'locked', '2026-05-01', '2026-05-01') RETURNING id`,
            [organizationId, periodId],
          ),
        ),
      )) as { id: string }[];
      // The export's insert stamps its pins from the report, so the report's policy is lifted while it reads.
      await runner.query(`SELECT set_config('app.current_user', $1, true)`, [accountId]);
      await unforced(runner, 'core.report', () =>
        unforced(runner, 'core.export_artifact', () =>
          runner.query(`INSERT INTO core.export_artifact (organization_id, report_id, format, locale) VALUES ($1, $2, 'pdf', 'en')`, [
            organizationId,
            reportId,
          ]),
        ),
      );
      // A migration binds no one, so the step must run as one does: the trail's actor is then the step's, none.
      await runner.query(`SELECT set_config('app.current_user', '', true)`);
      return organizationId;
    };

    it('`up` renames every pin to the release it names, locked rows included, and puts every guarantee back', async () => {
      await inRolledBack(async (runner) => {
        const organizationId = await seedFiling(runner);

        await renameTemplatePinsToReleases(runner);

        // Read before anything below lifts and restores `FORCE` again, which would put it back whatever the step had done.
        const guarantees = (await runner.query(
          `SELECT c.relname, c.relforcerowsecurity AS forced,
                  (SELECT string_agg(t.tgenabled::text, '') FROM pg_trigger t
                    WHERE t.tgrelid = c.oid AND t.tgname = 'refuse_locked_write') AS lock
             FROM pg_class c WHERE c.oid IN ('core.reporting_period'::regclass, 'core.report'::regclass,
                                             'core.export_artifact'::regclass) ORDER BY 1`,
        )) as { relname: string; forced: boolean; lock: string | null }[];
        expect(guarantees).toEqual([
          { relname: 'export_artifact', forced: true, lock: null },
          { relname: 'report', forced: true, lock: 'O' },
          { relname: 'reporting_period', forced: true, lock: 'O' },
        ]);

        expect(await pins(runner, 'core.reporting_period', organizationId)).toEqual(['1.2.0 2026-02-01', '1.3.0 2026-05-01']);
        expect(await pins(runner, 'core.report', organizationId)).toEqual(['1.3.0 2026-05-01']);
        expect(await pins(runner, 'core.export_artifact', organizationId)).toEqual(['1.3.0 2026-05-01']);

        // The trail records each rename, with no actor — a migration's.
        const trail = (await unforced(runner, 'core.field_change', () =>
          runner.query(
            `SELECT table_name, old_value, new_value, actor_id FROM core.field_change
              WHERE organization_id = $1 AND field_name = 'template_version' AND operation = 'UPDATE' ORDER BY 1, 2`,
            [organizationId],
          ),
        )) as { table_name: string; old_value: string; new_value: string; actor_id: string | null }[];
        expect(trail).toEqual([
          { table_name: 'core.report', old_value: '2026-05-01', new_value: '1.3.0', actor_id: null },
          { table_name: 'core.reporting_period', old_value: '2026-02-01', new_value: '1.2.0', actor_id: null },
          { table_name: 'core.reporting_period', old_value: '2026-05-01', new_value: '1.3.0', actor_id: null },
        ]);
      });
    });

    it('`down` renames them back to the dates they were written as', async () => {
      await inRolledBack(async (runner) => {
        const organizationId = await seedFiling(runner);
        await renameTemplatePinsToReleases(runner);

        await renameTemplatePinsToDates(runner);

        expect(await pins(runner, 'core.reporting_period', organizationId)).toEqual(['2026-02-01 2026-02-01', '2026-05-01 2026-05-01']);
        expect(await pins(runner, 'core.report', organizationId)).toEqual(['2026-05-01 2026-05-01']);
        expect(await pins(runner, 'core.export_artifact', organizationId)).toEqual(['2026-05-01 2026-05-01']);
      });
    });
  });

  it('task 206’s rewrite gives every colon key the slash, pending or dispatched, and leaves the rest', async () => {
    await inRolledBack(async (runner) => {
      // The table as it was before the step: no constraint, so the keys the producers wrote until then can be seeded.
      await runner.query(`ALTER TABLE audit.outbox_event DROP CONSTRAINT outbox_event_key_queueable`);
      const suffix = randomUUID();
      const seed = (key: string, dispatched: boolean) =>
        runner.query(
          `INSERT INTO audit.outbox_event (event_type, idempotency_key, dispatched_at)
           VALUES ('data_steps', $1, CASE WHEN $2 THEN now() END)`,
          [key, dispatched],
        );
      await seed(`identity.invitation.issued:${suffix}:1790726400000`, false);
      await seed(`identity.email_verification.requested:${suffix}:1790726400000`, true);
      await seed(`validation.report_notice_sweep/${suffix}`, false);

      await rewriteColonKeys(runner);

      const rows = (await runner.query(
        `SELECT idempotency_key FROM audit.outbox_event WHERE event_type = 'data_steps' ORDER BY idempotency_key`,
      )) as { idempotency_key: string }[];
      expect(rows.map((row) => row.idempotency_key)).toEqual([
        `identity.email_verification.requested/${suffix}/1790726400000`,
        `identity.invitation.issued/${suffix}/1790726400000`,
        `validation.report_notice_sweep/${suffix}`,
      ]);
    });
  });

  it('task 308’s revert deletes the registration grants its CHECK refuses, and no other token', async () => {
    await inRolledBack(async (runner) => {
      const [account] = (await runner.query(
        `INSERT INTO identity.account (email, locale) VALUES ($1, 'ro') RETURNING id`,
        [`data-steps-${randomUUID()}@example.test`],
      )) as { id: string }[];
      for (const purpose of ['reset', 'account_setup', 'registration']) {
        await runner.query(
          `INSERT INTO identity.password_reset_token (account_id, token_hash, expires_at, purpose)
           VALUES ($1, $2, now() + interval '1 day', $3)`,
          [account.id, Buffer.from(randomUUID()), purpose],
        );
      }

      await deleteRegistrationGrants(runner);

      const left = (await runner.query(
        `SELECT purpose FROM identity.password_reset_token WHERE account_id = $1 ORDER BY purpose`,
        [account.id],
      )) as { purpose: string }[];
      expect(left.map((row) => row.purpose)).toEqual(['account_setup', 'reset']);
    });
  });

  it('task 67.13’s grant gives every Platform Administrator account and pending invitation every role, and no one else', async () => {
    await inRolledBack(async (runner) => {
      const seedAccount = async (role: string, status: string) =>
        (
          (await runner.query(
            `INSERT INTO identity.admin_account (email, role, status, password_hash, totp_secret)
             VALUES ($1, $2, $3, 'x', 'v1.' || repeat('A', 40)) RETURNING id`,
            [`data-step-${randomUUID()}@easyesg.md`, role, status],
          )) as { id: string }[]
        )[0].id;
      const seedInvitation = async (role: string, status: string) =>
        (
          (await runner.query(
            `INSERT INTO identity.admin_invitation (email, role, status, invited_by, token_hash, issued_at, expires_at)
             VALUES ($1, $2, $3, $4, $5, now(), now() + interval '1 day') RETURNING id`,
            [`data-step-${randomUUID()}@easyesg.md`, role, status, randomUUID(), Buffer.from(randomUUID())],
          )) as { id: string }[]
        )[0].id;

      const active = await seedAccount('platform_administrator', 'active');
      const suspended = await seedAccount('platform_administrator', 'suspended');
      const removed = await seedAccount('platform_administrator', 'removed');
      const billing = await seedAccount('billing_operator', 'active');
      const pending = await seedInvitation('platform_administrator', 'pending');
      const revoked = await seedInvitation('platform_administrator', 'revoked');
      const billingInvitation = await seedInvitation('billing_operator', 'pending');
      // An account that already holds a role keeps it, and is given the rest.
      await runner.query(`DELETE FROM identity.admin_console_role WHERE account_id = $1`, [active]);
      await runner.query(`INSERT INTO identity.admin_console_role (account_id, role) VALUES ($1, 'support')`, [active]);

      await grantEveryConsoleRole(runner);

      const rolesOf = async (accountId: string) =>
        ((await runner.query(`SELECT role FROM identity.admin_console_role WHERE account_id = $1 ORDER BY role`, [
          accountId,
        ])) as { role: string }[]).map((row) => row.role);
      const invitationRoles = async (invitationId: string) =>
        ((await runner.query(`SELECT console_roles FROM identity.admin_invitation WHERE id = $1`, [
          invitationId,
        ])) as { console_roles: string[] }[])[0].console_roles;

      expect(await rolesOf(active)).toEqual([...CONSOLE_ROLES].sort());
      expect(await rolesOf(suspended)).toEqual([...CONSOLE_ROLES].sort());
      expect(await rolesOf(removed)).toEqual([]);
      expect(await rolesOf(billing)).toEqual([]);
      expect(await invitationRoles(pending)).toEqual([...CONSOLE_ROLES]);
      expect(await invitationRoles(revoked)).toEqual([]);
      expect(await invitationRoles(billingInvitation)).toEqual([]);
    });
  });
});

