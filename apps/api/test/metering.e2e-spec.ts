import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { METERED_ACTION } from '../src/contracts/metering.port';
import { ExportArtifactStoreRepository } from '../src/infrastructure/persistence/core/export-artifact-store.repository';
import { MeteringStreamRepository } from '../src/infrastructure/persistence/platform/metering-stream.repository';
import { WorkerTenantWork } from '../src/infrastructure/persistence/worker-tenant-work';
import { configureHttpApp } from '../src/main.http';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { EXPORT_FORMAT } from '../src/modules/core/export/constants/export.constants';
import { runExportAttempt } from '../src/modules/core/export/use-cases/run-export-attempt';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs, deleteNoticeWithdrawalsOf } from './support/database';
import { exportStorage, inertNotifications } from './support/export-files';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

const ORG = '01930000-0000-7000-8000-000000000262';
const EMAILS = { admin: 'oa@metering.test', editor: 'rc@metering.test' };
const CHISINAU = 'Europe/Chisinau';
const FILE = Buffer.from('%PDF-1.7 a metered export');
const TURNOVER = { elementKey: 'Turnover', valueNumeric: '1250000', state: DISCLOSURE_STATE.OK };

interface MeteringRow {
  readonly organization_id: string;
  readonly action: string;
  readonly quantity: number;
  readonly event_key: string;
  readonly report_id: string | null;
  readonly interface_locale: string | null;
  readonly legal_form: string | null;
  readonly report_scope: string | null;
  readonly export_format: string | null;
  readonly module_key: string | null;
  readonly rule_key: string | null;
}

/**
 * FR-105's stream and the two events FR-83's metrics read (tasks 62.1, 62.4; `architecture.md` §12.5.6's task-62 row):
 * **append-only** for the application and the owner alike, partitions included; a report's **first value saved**,
 * recorded by either S-07 write once it stores something and kept once however many follow; a **completed export**,
 * recorded where the job settles its record, with its format, and nothing for a failure; **the segment as it stood** —
 * the actor's interface locale, the entity's legal form, the report's scope; and **one event per key** when two
 * transactions record it at once, which is the lock's to make true.
 */
describe('the metering stream (tasks 62.1, 62.4)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let appRole: DataSource;
  let admin: SignedInAccount;
  let editor: SignedInAccount;

  const http = () => request(app.getHttpServer());
  const objectOf = <T>(body: unknown): T => (body as { object: T }).object;

  const eventsOf = (reportId: string): Promise<MeteringRow[]> =>
    asOrganization(owner, ORG, (run) =>
      run(
        `SELECT organization_id, action, quantity, event_key, report_id, interface_locale, legal_form, report_scope,
                export_format, module_key, rule_key
           FROM audit.metering_event WHERE report_id = $1 ORDER BY occurred_at, id`,
        [reportId],
      )) as Promise<MeteringRow[]>;

  /** An entity of legal form `srl`, a 2026 period on it and its report, opened by the editor. */
  const openReport = async (): Promise<string> => {
    const entity = await http().post('/api/v1/entities').set(admin.authorization).send({
      name: `Moara Contorizată ${randomUUID().slice(0, 8)}`, legalForm: 'srl', naceCodes: ['10.71'], idno: '1003600005148',
      sites: [{ name: 'Moara', locality: 'Bălți', countryCode: 'MD' }],
    }).expect(201);
    const period = await http().post('/api/v1/periods').set(admin.authorization).send({
      reportingEntityId: objectOf<{ id: string }>(entity.body).id,
      fiscalYear: 2026,
      periodStart: { date: '2026-01-01', timezone: CHISINAU },
      periodEnd: { date: '2026-12-31', timezone: CHISINAU },
    }).expect(201);
    const report = await http().post('/api/v1/reports').set(editor.authorization)
      .send({ reportingPeriodId: objectOf<{ id: string }>(period.body).id }).expect(201);
    return objectOf<{ id: string }>(report.body).id;
  };

  const settle = (input: { exportId: string; attempts?: number; fails?: boolean }) =>
    runExportAttempt({
      command: { organizationId: ORG, exportId: input.exportId, attempt: 1, attempts: input.attempts ?? 3 },
      format: EXPORT_FORMAT.PDF,
      tenantWork: new WorkerTenantWork(worker),
      store: new ExportArtifactStoreRepository(),
      storage: exportStorage(),
      notifications: inertNotifications(),
      metering: new MeteringStreamRepository(),
      now: () => new Date(),
      compose: () => Promise.resolve(null),
      produce: () => (input.fails ? Promise.reject(new Error('the renderer did not answer')) : Promise.resolve(new Uint8Array(FILE))),
    });

  const askExport = async (reportId: string): Promise<string> =>
    objectOf<{ id: string }>((await http().post(`/api/v1/reports/${reportId}/exports`).set(editor.authorization)
      .send({ format: EXPORT_FORMAT.PDF, locale: 'ro', acknowledgeUnresolvedFindings: true }).expect(202)).body).id;

  const removeFixtures = async (): Promise<void> => {
    await owner.query(
      `DELETE FROM audit.outbox_event WHERE idempotency_key IN
         (SELECT prefix || id FROM identity.support_request
           CROSS JOIN (VALUES ('support-request/'), ('support-request-copy/')) AS mail (prefix)
          WHERE sender_email = $1)`,
      [EMAILS.editor],
    );
    await owner.query(`DELETE FROM identity.support_request WHERE sender_email = $1`, [EMAILS.editor]);
    await owner.query(`DELETE FROM audit.outbox_event WHERE organization_id = $1`, [ORG]);
    await asOrganization(owner, ORG, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [ORG]));
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false, abortOnError: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-metering-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-metering-worker');
    appRole = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-metering-app');
    await removeFixtures();
    await asOrganization(owner, null, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Moara Contorizată SRL', 'MD')`, [ORG]));
    const server = app.getHttpServer();
    admin = await signInFreshAccount({ server, worker, email: EMAILS.admin });
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    // The editor's interface is in Russian, which the events they cause record (182/54).
    await owner.query(`UPDATE identity.account SET locale = 'ru' WHERE id = $1`, [editor.accountId]);
    for (const [account, role] of [
      [admin, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
      [editor, MEMBERSHIP_ROLE.EDITOR],
    ] as const) {
      await asOrganization(owner, ORG, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,$3)`, [account.accountId, ORG, role]));
    }
  }, 120_000);

  afterAll(async () => {
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: [ORG] });
    await cleanupSignedInAccounts({ owner });
    await removeFixtures();
    await app?.close();
    for (const source of [owner, worker, appRole]) if (source?.isInitialized) await source.destroy();
  });

  it('records a report’s first value saved once, however many writes store one, with the segment as it stood', async () => {
    const reportId = await openReport();
    await http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization).send({ values: [TURNOVER] }).expect(200);
    await http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization)
      .send({ values: [{ ...TURNOVER, valueNumeric: '1300000' }] }).expect(200);

    expect((await eventsOf(reportId)).filter((event) => event.action === 'report.first_value_saved')).toEqual([
      {
        organization_id: ORG,
        action: 'report.first_value_saved',
        quantity: 1,
        event_key: `report.first_value_saved/${reportId}`,
        report_id: reportId,
        interface_locale: 'ru',
        legal_form: 'srl',
        report_scope: 'basic',
        export_format: null,
        module_key: null,
        rule_key: null,
      },
    ]);
  });

  it('records it from a derivation input’s write as well, the wizard’s other write', async () => {
    const reportId = await openReport();
    await http().put(`/api/v1/reports/${reportId}/derivation-inputs`).set(editor.authorization)
      .send({ values: [{ inputKey: 'NumberOfEmployeesCoveredByCollectiveBargainingAgreements', valueNumeric: '10' }] })
      .expect(200);
    expect((await eventsOf(reportId)).map((event) => event.action)).toEqual(['report.first_value_saved', 'report.module_reached']);
  });

  it('records nothing for a write that stored nothing', async () => {
    const reportId = await openReport();
    const refused = await http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization)
      .send({ values: [{ elementKey: 'NoSuchElement', valueNumeric: '1', state: DISCLOSURE_STATE.OK }] });
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(await eventsOf(reportId)).toEqual([]);
  });

  it('records a completed export once, with its format and its requester’s locale, and nothing for one that failed', async () => {
    const reportId = await openReport();
    await http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization).send({ values: [TURNOVER] }).expect(200);
    const completed = await askExport(reportId);
    await settle({ exportId: completed });
    // A re-emitted job finds the export settled and records nothing more.
    await settle({ exportId: completed });
    const failed = await askExport(reportId);
    await settle({ exportId: failed, attempts: 1, fails: true }).catch(() => undefined);

    const exports = (await eventsOf(reportId)).filter((event) => event.action === METERED_ACTION.EXPORT_COMPLETED);
    expect(exports).toEqual([
      {
        organization_id: ORG,
        action: 'report.export_completed',
        quantity: 1,
        event_key: `report.export_completed/${completed}`,
        report_id: reportId,
        interface_locale: 'ru',
        legal_form: 'srl',
        report_scope: 'basic',
        export_format: 'pdf',
        module_key: null,
        rule_key: null,
      },
    ]);
  });

  it('records each module a write reaches once, keyed by report and module (task 62.5)', async () => {
    const reportId = await openReport();
    await http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization).send({ values: [TURNOVER] }).expect(200);
    await http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization)
      .send({ values: [{ ...TURNOVER, valueNumeric: '1300000' }] }).expect(200);

    const reached = (await eventsOf(reportId)).filter((event) => event.action === 'report.module_reached');
    expect(reached.length).toBeGreaterThan(0);
    expect(reached.map((event) => event.event_key)).toEqual(reached.map((event) => `report.module_reached/${reportId}/${event.module_key}`));
    expect(new Set(reached.map((event) => event.module_key)).size).toBe(reached.length);
    expect(reached.every((event) => event.interface_locale === 'ru' && event.legal_form === 'srl')).toBe(true);
  });

  it('records each rule a check the editor asked for fired, its findings as the quantity (task 62.5)', async () => {
    const reportId = await openReport();
    await http().put(`/api/v1/reports/${reportId}/values`).set(editor.authorization).send({ values: [TURNOVER] }).expect(200);
    await http().post(`/api/v1/reports/${reportId}/validation/runs`).set(editor.authorization).expect(201);
    const fired = (await eventsOf(reportId)).filter((event) => event.action === 'validation.rule_fired');
    expect(fired.length).toBeGreaterThan(0);
    expect(fired.every((event) => event.rule_key !== null && event.quantity >= 1 && event.interface_locale === 'ru')).toBe(true);
  });

  it('records a member’s support request with the module it names, and the organization’s first entity’s legal form (task 69.5)', async () => {
    await openReport();
    const sent = await http().post('/api/v1/support/requests').set(editor.authorization)
      .send({ topic: 'reporting', question: 'Ce cifră introduc în B3?', replyLocale: 'ro', module: 'B3' }).expect(201);
    const reference = (sent.body as { object: { reference: string } }).object.reference;
    const [event] = (await asOrganization(owner, ORG, (run) =>
      run(
        `SELECT action, module_key, interface_locale, legal_form, report_id FROM audit.metering_event WHERE event_key = $1`,
        [`support.request_received/${reference}`],
      ))) as Record<string, string | null>[];
    expect(event).toEqual({ action: 'support.request_received', module_key: 'B3', interface_locale: 'ru', legal_form: 'srl', report_id: null });
    const [stored] = await owner.query<{ module_key: string | null }[]>(
      `SELECT module_key FROM identity.support_request WHERE reference = $1`,
      [reference],
    );
    expect(stored?.module_key).toBe('B3');

    const refused = await http().post('/api/v1/support/requests').set(editor.authorization)
      .send({ topic: 'reporting', question: 'Și în B12?', replyLocale: 'ro', module: 'B12' });
    expect(refused.status).toBe(400);
  });

  /**
   * The lock is what this proves, so the second transaction must reach its statement while the first is still open:
   * the case waits until it is seen waiting on an advisory lock — or, with the lock removed, until it has finished,
   * having appended a second event, which is what the count then refuses.
   */
  it('appends one event when two transactions record the same key at once', async () => {
    const reportId = await openReport();
    const stream = new MeteringStreamRepository();
    const event = { action: METERED_ACTION.FIRST_VALUE_SAVED, subjectId: reportId, reportId, actorId: editor.accountId };
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    let recordedFirst: () => void = () => undefined;
    const firstRecorded = new Promise<void>((resolve) => (recordedFirst = resolve));

    const first = new WorkerTenantWork(worker).inOrganization({ organizationId: ORG }, async () => {
      await stream.record(event);
      recordedFirst();
      await held;
    });
    await firstRecorded;
    let secondDone = false;
    const second = new WorkerTenantWork(worker)
      .inOrganization({ organizationId: ORG }, () => stream.record(event))
      .then(() => void (secondDone = true));

    for (let tries = 0; tries < 100 && !secondDone; tries += 1) {
      const [waiting] = await owner.query<{ count: string }[]>(
        `SELECT count(*)::text AS count FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`,
      );
      if (waiting.count !== '0') break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    release();
    await Promise.all([first, second]);

    expect((await eventsOf(reportId)).map((row) => row.event_key)).toEqual([`report.first_value_saved/${reportId}`]);
  });

  describe('append-only, by privilege and by trigger (DR-6, FR-105 AC-2)', () => {
    const inRolledBack = async (source: DataSource, work: (run: (sql: string) => Promise<unknown>) => Promise<void>) => {
      const runner = source.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      try {
        await runner.query('SELECT set_config($1, $2, true)', ['app.current_org', ORG]);
        await work((sql) => runner.query(sql));
      } finally {
        await runner.rollbackTransaction();
        await runner.release();
      }
    };

    it.each([
      ['UPDATE', `UPDATE audit.metering_event SET quantity = 2`],
      ['DELETE', `DELETE FROM audit.metering_event`],
      ['TRUNCATE', `TRUNCATE audit.metering_event`],
      ['TRUNCATE of a partition', `TRUNCATE audit.metering_event_2026_12`],
      ['SELECT of a partition', `SELECT count(*) FROM audit.metering_event_2026_12`],
    ])('refuses the application %s outright', async (_label, sql) => {
      await inRolledBack(appRole, async (run) => {
        await expect(run(sql)).rejects.toThrow(/permission denied/i);
      });
    });

    it.each([
      ['the parent', `TRUNCATE audit.metering_event`],
      ['a partition directly', `TRUNCATE audit.metering_event_2027_06`],
      ['the default partition', `TRUNCATE audit.metering_event_default`],
    ])('stops the owning role truncating %s', async (_label, sql) => {
      await inRolledBack(owner, async (run) => {
        await expect(run(sql)).rejects.toThrow(/append-only/i);
      });
    });

    it.each([
      ['UPDATE', 'FOR UPDATE USING (true) WITH CHECK (true)', `UPDATE audit.metering_event SET quantity = 2`],
      ['DELETE', 'FOR DELETE USING (true)', `DELETE FROM audit.metering_event`],
    ])('stops the owner’s %s even when a permissive policy would allow it', async (label, policy, sql) => {
      await inRolledBack(owner, async (run) => {
        await run(
          `INSERT INTO audit.metering_event (organization_id, action, quantity, event_key)
           VALUES ('${ORG}', 'probe.action', 1, 'probe/${randomUUID()}')`,
        );
        await run(`CREATE POLICY probe_${label.toLowerCase()} ON audit.metering_event ${policy}`);
        await expect(run(sql)).rejects.toThrow(/append-only/i);
      });
    });

    it('lets an expired month be detached and dropped, which is how 24 months’ retention runs (§12.5.7)', async () => {
      await inRolledBack(owner, async (run) => {
        await run(`ALTER TABLE audit.metering_event DETACH PARTITION audit.metering_event_2026_11`);
        await run(`DROP TABLE audit.metering_event_2026_11`);
      });
    });

    it('holds a month per partition from November 2026 through December 2028, and a default', async () => {
      const partitions: { name: string; bound: string }[] = [];
      await inRolledBack(owner, async (run) => {
        // A bound is printed in the session's zone, so the reading is made in UTC.
        await run(`SELECT set_config('TimeZone', 'UTC', true)`);
        partitions.push(...((await run(
          `SELECT c.relname AS name, pg_get_expr(c.relpartbound, c.oid) AS bound
             FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid
            WHERE i.inhparent = 'audit.metering_event'::regclass ORDER BY c.relname`,
        )) as { name: string; bound: string }[]));
      });
      expect(partitions).toHaveLength(27);
      expect(partitions[0]).toEqual({
        name: 'metering_event_2026_11',
        bound: `FOR VALUES FROM ('2026-11-01 00:00:00+00') TO ('2026-12-01 00:00:00+00')`,
      });
      expect(partitions[1]?.name).toBe('metering_event_2026_12');
      expect(partitions.at(-2)).toEqual({
        name: 'metering_event_2028_12',
        bound: `FOR VALUES FROM ('2028-12-01 00:00:00+00') TO ('2029-01-01 00:00:00+00')`,
      });
      expect(partitions.at(-1)).toEqual({ name: 'metering_event_default', bound: 'DEFAULT' });
    });
  });
});
