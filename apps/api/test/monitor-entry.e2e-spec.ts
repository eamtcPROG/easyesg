import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { NOTIFICATION_PORT, type NotificationPort } from '../src/contracts/notification.port';
import { ExportArtifactStoreRepository } from '../src/infrastructure/persistence/core/export-artifact-store.repository';
import { MeteringStreamRepository } from '../src/infrastructure/persistence/platform/metering-stream.repository';
import { requestContext, runInRequestContext } from '../src/infrastructure/persistence/request-context';
import { openTenantTransaction, rollbackTenantTransaction } from '../src/infrastructure/persistence/tenant-transaction';
import { WorkerTenantWork } from '../src/infrastructure/persistence/worker-tenant-work';
import { configureHttpApp } from '../src/main.http';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { EXPORT_FORMAT } from '../src/modules/core/export/constants/export.constants';
import { runExportAttempt } from '../src/modules/core/export/use-cases/run-export-attempt';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import {
  asOrganization,
  connectAs,
  deleteMonitorEventsOf,
  deleteNoticeWithdrawalsOf,
  MOVED_NOW,
  refusedByPolicy,
  rolledBack,
  type SeveralSides,
} from './support/database';
import { exportStorage, storageReader } from './support/export-files';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 248.1 end to end: an officer of a monitoring organization entering a client read-only over the report the client
 * named (FR-225, FR-226; `architecture.md` §12.5.6's task-248 row). Through the routes: the entry and its openings, the
 * refusals and their standings, the named report read whole — its values, its trail, its export history and file —
 * and everything else of the client's out of reach, its other year and entity included; nothing written. Below the
 * routes, as `esg_app` in a request's own transaction: that the report set is the database's bound — the change trail's
 * included, read directly for each table a report's records are kept in (task 270) — that the transaction refuses a
 * write the route gates would not have reached, and that an opening is refused wherever the entry would have been.
 */

const EMAILS = {
  monitor: 'monitor@monitor-entry.test',
  officer: 'officer@monitor-entry.test',
  limited: 'limited@monitor-entry.test',
  client: 'client@monitor-entry.test',
};

const CHISINAU = 'Europe/Chisinau';
const MONITOR_NAME = 'Banca Râului SA';
const CLIENT_NAME = 'Grădina Sudului SRL';
const FILE = Buffer.from('%PDF-1.7 the named report, as it was sent');

interface Problem {
  type?: string;
  standing?: string;
  organizationName?: string;
}

interface Listed {
  organizationId: string;
  role: string;
  active: boolean;
  firms: { organizationId: string; organizationName: string }[];
}

describe('an officer entering a client read-only over its named report (task 248.1)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;
  const files = storageReader();

  let monitor: SignedInAccount;
  let officer: SignedInAccount;
  let limited: SignedInAccount;
  let client: SignedInAccount;
  const organizations: string[] = [];
  let monitorId: string;
  let clientId: string;
  let namedReport: string;
  let earlierReport: string;
  let otherEntity: string;
  let relationshipId: string;
  let requestId: string;
  let namedExport: string;
  let earlierExport: string;

  const http = () => request(app.getHttpServer());
  const objectOf = <T>(body: unknown): T => (body as { object: T }).object;
  const objectsOf = <T>(body: unknown): T[] => (body as { objects: T[] }).objects;
  const refused = (body: unknown, standing: string) =>
    expect(body as Problem).toMatchObject({ type: `${PROBLEM_BASE_URI}/monitoring-access-refused`, standing });
  const enter = (actor: SignedInAccount, organizationId: string) =>
    http().put('/api/v1/session/organization').set(actor.authorization).send({ organizationId });
  const memberships = async (actor: SignedInAccount): Promise<Listed[]> =>
    objectsOf<Listed>((await http().get('/api/v1/memberships').set(actor.authorization).expect(200)).body);
  const openings = async () =>
    objectsOf<{ reportId: string; monitorName: string }>(
      (await http().get('/api/v1/monitoring-access/openings').set(client.authorization).expect(200)).body,
    );

  /** One attempt of an export's job, as the worker runs it — the file made up, everything around it real. */
  const settle = (exportId: string) =>
    runExportAttempt({
      command: { organizationId: clientId, exportId, attempt: 1, attempts: 3 },
      format: EXPORT_FORMAT.PDF,
      tenantWork: new WorkerTenantWork(worker),
      store: new ExportArtifactStoreRepository(),
      storage: exportStorage(),
      notifications: app.get<NotificationPort>(NOTIFICATION_PORT, { strict: false }),
      metering: new MeteringStreamRepository(),
      now: () => new Date(),
      compose: () => Promise.resolve(null),
      produce: () => Promise.resolve(new Uint8Array(FILE)),
    });

  /** The client's own export of one of its reports, asked through its route and settled as the worker would. */
  const exported = async (reportId: string): Promise<string> => {
    const queued = await http()
      .post(`/api/v1/reports/${reportId}/exports`)
      .set(client.authorization)
      .send({ format: EXPORT_FORMAT.PDF, locale: 'ro', acknowledgeUnresolvedFindings: true })
      .expect(202);
    const exportId = objectOf<{ id: string }>(queued.body).id;
    await settle(exportId);
    return exportId;
  };

  const answer = (reportId: string, turnover: string) =>
    http()
      .put(`/api/v1/reports/${reportId}/values`)
      .set(client.authorization)
      .send({ values: [{ elementKey: 'Turnover', valueNumeric: turnover, state: DISCLOSURE_STATE.OK }] })
      .expect(200);

  /**
   * A derivation input and an invoice line, the two records of a report beside its values the change trail keeps — the
   * line at a site B1 names first, since a line at a site the report does not list is refused.
   */
  const work = async (reportId: string) => {
    await http()
      .put(`/api/v1/reports/${reportId}/values`)
      .set(client.authorization)
      .send({ values: [{ elementKey: 'CityOfSite', ordinal: 0, valueText: 'Cahul', state: DISCLOSURE_STATE.OK }] })
      .expect(200);
    await http()
      .put(`/api/v1/reports/${reportId}/derivation-inputs`)
      .set(client.authorization)
      .send({ values: [{ inputKey: 'NumberOfEmployeesWhoLeftDuringTheReportingPeriod', valueNumeric: '3' }] })
      .expect(200);
    await http()
      .put(`/api/v1/reports/${reportId}/calculator/sources/${randomUUID()}`)
      .set(client.authorization)
      .send({ siteOrdinal: 0, sourceKey: 'natural_gas', description: 'Factura 1', quantity: '500', unitCode: 'm3' })
      .expect(200);
  };

  /** A statement in a request's own transaction, as `esg_app` acting for the client through the monitor. */
  const asOfficer = <T>(work: (run: (sql: string, parameters?: unknown[]) => Promise<T>) => Promise<T>): Promise<T> =>
    runInRequestContext(
      {
        correlationId: 'monitor-entry',
        locale: 'ro',
        organizationId: clientId,
        actorId: officer.accountId,
        reportScope: [namedReport],
      },
      async () => {
        await openTenantTransaction(application);
        try {
          const runner = requestContext()!.queryRunner!;
          return await work((sql, parameters) => runner.query(sql, parameters) as Promise<T>);
        } finally {
          await rollbackTenantTransaction();
        }
      },
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-monitor-entry-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-monitor-entry-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-monitor-entry-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    monitor = await signInFreshAccount({ server, worker, email: EMAILS.monitor });
    officer = await signInFreshAccount({ server, worker, email: EMAILS.officer });
    limited = await signInFreshAccount({ server, worker, email: EMAILS.limited });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });

    const founded = await http()
      .post('/api/v1/organizations')
      .set(monitor.authorization)
      .send({ name: MONITOR_NAME, countryCode: 'MD', type: 'monitor' })
      .expect(201);
    monitorId = objectOf<{ id: string }>(founded.body).id;
    organizations.push(monitorId);

    const opened = await openReport({ server, administrator: client, name: CLIENT_NAME, fiscalYear: 2026 });
    clientId = opened.organizationId;
    namedReport = opened.reportId;
    organizations.push(clientId);
    await files.removeOrganization(clientId);

    const [entity] = objectsOf<{ id: string }>((await http().get('/api/v1/entities').set(client.authorization).expect(200)).body);
    const earlier = await http()
      .post('/api/v1/periods')
      .set(client.authorization)
      .send({
        reportingEntityId: entity.id,
        fiscalYear: 2025,
        periodStart: { date: '2025-01-01', timezone: CHISINAU },
        periodEnd: { date: '2025-12-31', timezone: CHISINAU },
      })
      .expect(201);
    earlierReport = objectOf<{ id: string }>(
      (
        await http()
          .post('/api/v1/reports')
          .set(client.authorization)
          .send({ reportingPeriodId: objectOf<{ id: string }>(earlier.body).id })
          .expect(201)
      ).body,
    ).id;
    const second = await http()
      .post('/api/v1/entities')
      .set(client.authorization)
      .send({ name: 'Grădina Nordului', legalForm: 'srl', naceCodes: ['01.24'], sites: [{ name: 'Livada', locality: 'Soroca', countryCode: 'MD' }] })
      .expect(201);
    otherEntity = objectOf<{ id: string }>(second.body).id;

    await answer(namedReport, '840000');
    await answer(earlierReport, '777777');
    await work(namedReport);
    await work(earlierReport);
    namedExport = await exported(namedReport);
    earlierExport = await exported(earlierReport);

    await asOrganization(owner, monitorId, async (run) => {
      for (const account of [officer, limited]) {
        await run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          account.accountId,
          monitorId,
          MEMBERSHIP_ROLE.VIEWER,
        ]);
      }
      // Limited to no client at all, so outside every assignment.
      await run(`INSERT INTO core.monitor_officer_limit (organization_id, account_id, client_organization_ids) VALUES ($1, $2, '{}')`, [
        monitorId,
        limited.accountId,
      ]);
    });

    await http().post('/api/v1/monitor/clients').set(monitor.authorization).send({ name: CLIENT_NAME, email: EMAILS.client }).expect(201);
    const roster = objectsOf<{ id: string; clientName: string }>(
      (await http().get('/api/v1/monitor/clients').set(monitor.authorization).expect(200)).body,
    );
    relationshipId = roster.find((row) => row.clientName === CLIENT_NAME)!.id;
    await http().post(`/api/v1/monitoring-access/${relationshipId}/grant`).set(client.authorization).send({ expiresOn: null }).expect(200);
    const due = new Intl.DateTimeFormat('en-CA', { timeZone: CHISINAU }).format(new Date(Date.now() + 30 * 86_400_000));
    const asked = await http()
      .post('/api/v1/monitor/requests')
      .set(monitor.authorization)
      .send({ relationshipIds: [relationshipId], fiscalYear: 2026, scope: 'basic', dueDate: due })
      .expect(201);
    requestId = objectsOf<{ id: string }>(asked.body)[0].id;
  }, 240_000);

  afterAll(async () => {
    await deleteMonitorEventsOf({ owner, organizationIds: organizations });
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: organizations });
    await owner?.query(
      `DELETE FROM audit.outbox_event WHERE organization_id = ANY($1) AND event_type IN ('export.pdf.requested', 'platform.notification.raised')`,
      [organizations],
    );
    if (clientId) await files.removeOrganization(clientId);
    files.client.destroy();
    for (const id of organizations) {
      await asOrganization(owner, id, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [id]));
    }
    await cleanupSignedInAccounts({ owner });
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    await app?.close();
    for (const connection of [owner, worker, application]) {
      if (connection?.isInitialized) await connection.destroy();
    }
  });

  describe('before the client names a report', () => {
    it('refuses the officer’s entry as naming no report, and lists no client (AC-3; row (c))', async () => {
      const response = await enter(officer, clientId).expect(403);
      refused(response.body, 'no_report_named');
      expect((response.body as Problem).organizationName).toBe(CLIENT_NAME);
      expect((await memberships(officer)).map((row) => row.organizationId)).toEqual([monitorId]);
    });
  });

  describe('the named report, read whole and nothing written (FR-225, FR-226)', () => {
    beforeAll(async () => {
      await http()
        .put(`/api/v1/monitoring-access/requests/${requestId}/named-report`)
        .set(client.authorization)
        .send({ reportId: namedReport })
        .expect(200);
    });

    it('lists the client in the monitor role, naming the monitor (row (a))', async () => {
      const rows = await memberships(officer);
      expect(rows.find((row) => row.organizationId === clientId)).toMatchObject({
        role: 'monitor',
        active: false,
        firms: [{ organizationId: monitorId, organizationName: MONITOR_NAME }],
      });
    });

    it('refuses an officer outside the assignment, recording nothing (FR-214 beh. 5)', async () => {
      const response = await enter(limited, clientId).expect(403);
      refused(response.body, 'outside_assignment');
      expect(await openings()).toEqual([]);
    });

    it('enters the client, recording the opening before the session moves (row (2))', async () => {
      await enter(officer, clientId).expect(204);
      expect(await openings()).toEqual([expect.objectContaining({ reportId: namedReport, monitorName: MONITOR_NAME })]);
      // A session that keeps naming the client records nothing more.
      await http().get('/api/v1/reports').set(officer.authorization).expect(200);
      expect(await openings()).toHaveLength(1);
      expect((await memberships(officer)).find((row) => row.organizationId === clientId)?.active).toBe(true);
    });

    it('reads the named report alone — not its other year, entity or period (row (1))', async () => {
      const reports = objectsOf<{ id: string }>((await http().get('/api/v1/reports').set(officer.authorization).expect(200)).body);
      expect(reports.map((report) => report.id)).toEqual([namedReport]);
      await http().get(`/api/v1/reports/${namedReport}`).set(officer.authorization).expect(200);
      await http().get(`/api/v1/reports/${earlierReport}`).set(officer.authorization).expect(404);
      const periods = objectsOf<{ fiscalYear: number }>((await http().get('/api/v1/periods').set(officer.authorization).expect(200)).body);
      expect(periods.map((period) => period.fiscalYear)).toEqual([2026]);
      const entities = objectsOf<{ id: string }>((await http().get('/api/v1/entities').set(officer.authorization).expect(200)).body);
      expect(entities.map((entity) => entity.id)).not.toContain(otherEntity);
      expect(entities).toHaveLength(1);
      // Answered, and as though the other year had no report — which is all the officer may learn of it (task 270).
      const prior = await http().get(`/api/v1/reports/${namedReport}/prior-period`).set(officer.authorization).expect(200);
      expect(objectOf<{ availability: string }>(prior.body).availability).toBe('no_prior_report');
      expect(JSON.stringify(prior.body)).not.toContain('777777');
    });

    it('reads the steps, the validation and the calculator a viewer reads (row (3))', async () => {
      const step = await http().get(`/api/v1/reports/${namedReport}/modules/B1`).set(officer.authorization).expect(200);
      expect(JSON.stringify(step.body)).toContain('840000');
      await http().get(`/api/v1/reports/${namedReport}/modules`).set(officer.authorization).expect(200);
      await http().get(`/api/v1/reports/${namedReport}/validation`).set(officer.authorization).expect(200);
      await http().get(`/api/v1/reports/${namedReport}/calculator`).set(officer.authorization).expect(200);
    });

    it('reads the change trail of the report’s values and of its entity, and of nothing outside (row (3))', async () => {
      const history = await http().get(`/api/v1/reports/${namedReport}/values/Turnover/history`).set(officer.authorization).expect(200);
      expect(objectsOf(history.body).length).toBeGreaterThan(0);
      await http().get(`/api/v1/reports/${earlierReport}/values/Turnover/history`).set(officer.authorization).expect(404);
      const [entity] = objectsOf<{ id: string }>((await http().get('/api/v1/entities').set(officer.authorization).expect(200)).body);
      await http().get(`/api/v1/entities/${entity.id}/history`).set(officer.authorization).expect(200);
      await http().get(`/api/v1/entities/${otherEntity}/history`).set(officer.authorization).expect(404);
    });

    it('lists the named report’s exports and downloads one; the other year’s is not there (row (d))', async () => {
      const history = objectsOf<{ id: string }>(
        (await http().get(`/api/v1/reports/${namedReport}/exports`).set(officer.authorization).expect(200)).body,
      );
      expect(history.map((row) => row.id)).toEqual([namedExport]);
      await http().get(`/api/v1/reports/${namedReport}/exports/languages`).set(officer.authorization).expect(200);
      const download = await http()
        .get(`/api/v1/exports/${namedExport}/file`)
        .set(officer.authorization)
        .buffer(true)
        .parse((response, callback) => {
          const chunks: Buffer[] = [];
          response.on('data', (chunk: Buffer) => chunks.push(chunk));
          response.on('end', () => callback(null, Buffer.concat(chunks)));
        })
        .expect(200);
      expect(Buffer.compare(download.body as Buffer, FILE)).toBe(0);
      await http().get(`/api/v1/exports/${earlierExport}`).set(officer.authorization).expect(404);
      await http().get(`/api/v1/exports/${earlierExport}/file`).set(officer.authorization).expect(404);
    });

    it('refuses every write and every read that is not the report’s, by role (row (a))', async () => {
      const refusals = [
        () => http().put(`/api/v1/reports/${namedReport}/values`).set(officer.authorization).send({ values: [] }),
        () =>
          http()
            .post(`/api/v1/reports/${namedReport}/exports`)
            .set(officer.authorization)
            .send({ format: EXPORT_FORMAT.PDF, locale: 'ro' }),
        () => http().put(`/api/v1/reports/${namedReport}/filing`).set(officer.authorization).send({ filedOn: '2026-12-08' }),
        () => http().post(`/api/v1/reports/${namedReport}/validation/runs`).set(officer.authorization),
        () => http().get(`/api/v1/reports/${namedReport}/preview`).set(officer.authorization),
        () => http().get('/api/v1/notifications/unread-count').set(officer.authorization),
        () => http().get('/api/v1/monitoring-access').set(officer.authorization),
        () => http().get('/api/v1/organization').set(officer.authorization),
      ];
      for (const refusal of refusals) {
        const response = await refusal().expect(403);
        expect((response.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
      }
    });

    it('binds the report set in the database, and its transaction writes nothing (row (1), (2))', async () => {
      const visible = await asOfficer((run) => run(`SELECT id FROM core.report ORDER BY id`));
      expect((visible as { id: string }[]).map((row) => row.id)).toEqual([namedReport]);
      await expect(
        asOfficer((run) => run(`UPDATE core.report SET scope = scope WHERE id = $1`, [namedReport])),
      ).rejects.toMatchObject({ code: '25006' });
    });

    describe('the change trail, read directly (task 270; row (1))', () => {
      /** Each table whose records are a report's, and how a record says which report it is of. */
      const TABLES = [
        { table: 'core.report', of: 'r.id' },
        { table: 'core.reporting_period', of: '(SELECT p.id FROM core.report p WHERE p.reporting_period_id = r.id)' },
        { table: 'core.report_disclosure_value', of: 'r.report_id' },
        { table: 'core.report_derivation_input', of: 'r.report_id' },
        { table: 'core.calc_source', of: 'r.report_id' },
      ];
      const changed = `SELECT DISTINCT record_id AS id FROM core.field_change WHERE table_name = $1 ORDER BY record_id`;
      const ids = (rows: unknown) => (rows as { id: string }[]).map((row) => row.id);

      it.each(TABLES)('reads the named report’s own changes of $table, and no other year’s', async ({ table, of }) => {
        const recordsOf = (reportId: string) =>
          asOrganization(owner, clientId, (run) => run(`SELECT r.id FROM ${table} r WHERE ${of} = $1 ORDER BY r.id`, [reportId]));
        const named = ids(await recordsOf(namedReport));
        const earlier = ids(await recordsOf(earlierReport));
        // The client's own read holds both years', so an officer reading one is the policy's doing.
        const whole = ids(await asOrganization(application, clientId, (run) => run(changed, [table])));
        expect(named).not.toEqual([]);
        expect(earlier).not.toEqual([]);
        expect(whole).toEqual(expect.arrayContaining([...named, ...earlier]));

        expect(ids(await asOfficer((run) => run(changed, [table])))).toEqual(named);
      });
    });

    describe('the openings’ insert policy, below the route (row (2); each arm since task 270)', () => {
      interface Opening {
        readonly organizationId: string;
        readonly monitorId: string;
        readonly officerId: string;
        readonly reportId: string;
      }
      const mine = (): Opening => ({ organizationId: clientId, monitorId, officerId: officer.accountId, reportId: namedReport });
      /** The opening the entry records, as the officer it records — after whatever the case did first. */
      const open = async ({ bind, run }: SeveralSides, opening: Opening, boundTo = clientId) => {
        await bind({ organizationId: boundTo, accountId: officer.accountId });
        return run(
          `INSERT INTO audit.monitor_report_opening (organization_id, monitor_organization_id, monitor_name, officer_account_id, report_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [opening.organizationId, opening.monitorId, MONITOR_NAME, opening.officerId, opening.reportId],
        );
      };

      it('admits the officer’s opening of the named report — the statement every case below varies', async () => {
        await expect(rolledBack(application, (sides) => open(sides, mine()))).resolves.toEqual([]);
      });

      it.each<[string, (sides: SeveralSides) => Promise<unknown>]>([
        ['a report the client has not named', (sides) => open(sides, { ...mine(), reportId: earlierReport })],
        ['an opening under another officer’s name', (sides) => open(sides, { ...mine(), officerId: limited.accountId })],
        ['an opening under another monitor’s name', (sides) => open(sides, { ...mine(), monitorId: clientId })],
        // Bound to the monitor, which reads its own request: each of these two is refused by one arm and no other.
        ['the company’s opening written from the monitor’s own binding', (sides) => open(sides, mine(), monitorId)],
        ['an opening filed under the monitor itself', (sides) => open(sides, { ...mine(), organizationId: monitorId }, monitorId)],
        // Withdrawn as the monitor's act does it: the row may not keep the naming (task 282).
        [
          'a report whose request the monitor withdrew',
          async (sides) => {
            await sides.bind({ organizationId: monitorId });
            await sides.run(
              `UPDATE core.monitor_report_request
                  SET withdrawn_at = now(), named_report_id = NULL, named_scope = NULL, named_at = NULL
                WHERE id = $1`,
              [requestId],
            );
            return open(sides, mine());
          },
        ],
        [
          'a report over a relationship that is no longer active',
          async (sides) => {
            await sides.bind({ organizationId: clientId });
            await sides.run(`UPDATE core.org_relationship SET state = 'revoked', ${MOVED_NOW} WHERE id = $1`, [relationshipId]);
            return open(sides, mine());
          },
        ],
      ])('refuses %s', async (_what, statement) => {
        // The refusal names the table the statement wrote, never the year's partition.
        await expect(rolledBack(application, statement)).rejects.toMatchObject(refusedByPolicy('monitor_report_opening'));
      });
    });
  });

  describe('the client revoking under a session inside it (FR-219 beh. 3; row (c))', () => {
    it('refuses every request, naming the client, until the officer chooses again', async () => {
      await http().post(`/api/v1/monitoring-access/${relationshipId}/revoke`).set(client.authorization).expect(200);

      const response = await http().get('/api/v1/reports').set(officer.authorization).expect(403);
      refused(response.body, 'revoked');
      expect((response.body as Problem).organizationName).toBe(CLIENT_NAME);
      expect((await memberships(officer)).map((row) => [row.organizationId, row.active])).toEqual([[monitorId, false]]);

      await enter(officer, monitorId).expect(204);
      await http().get('/api/v1/monitor/clients').set(officer.authorization).expect(200);
      refused((await enter(officer, clientId).expect(403)).body, 'revoked');
    });
  });
});
