import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { secondsSinceRaise } from '../src/infrastructure/adapters/metrics/raise-to-dispatch';
import { NFR_111_THRESHOLD_SECONDS } from '../src/infrastructure/adapters/metrics/save-to-copy';
import { SharedCopyDirectoryRepository } from '../src/infrastructure/persistence/core/shared-copy-directory.repository';
import { SharedCopySourceRepository } from '../src/infrastructure/persistence/core/shared-copy-source.repository';
import { SharedCopyStoreRepository } from '../src/infrastructure/persistence/core/shared-copy-store.repository';
import { WorkerTenantWork } from '../src/infrastructure/persistence/worker-tenant-work';
import { configureHttpApp } from '../src/main.http';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { MONITOR_SHARED_COPY_STALE } from '../src/modules/core/monitor/constants/monitor.constants';
import { RecordingCopyMetrics } from '../src/modules/core/monitor/testing/shared-copy.fakes';
import { CheckSharedCopy } from '../src/modules/core/monitor/use-cases/check-shared-copy.use-case';
import { KeepSharedCopyInStep } from '../src/modules/core/monitor/use-cases/keep-shared-copy-in-step.use-case';
import { asOrganization, connectAs, deleteMonitorEventsOf, refusedByGrant, rolledBack } from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 249 end to end: the shared-figures copy (FR-229; D-18; `architecture.md` §12.5.6's task-249 row). The client
 * works through its own routes, as `esg_app`; the database writes `monitor.shared_copy_stale` under the monitor wherever
 * a change reaches a shared report, and this suite is the worker — an api e2e run has none — draining those rows into
 * `KeepSharedCopyInStep` over the real repositories as `esg_worker`, then asking the copy what it holds, bound to the
 * monitor. So what is proven is the path from each client act to the copy (249.1, 249.2) and the night's check over the
 * real tables (249.3); the dispatcher's one-second poll and the queue are the outbox suite's and NFR-111's production
 * reading's.
 */

const EMAILS = {
  monitor: 'monitor@shared-copy.test',
  client: 'client@shared-copy.test',
};

const CHISINAU = 'Europe/Chisinau';
const MONITOR_NAME = 'Fondul Verde SA';
const CLIENT_NAME = 'Pădurea Mare SRL';
const BASIC = 'basic';

interface CopyRow {
  request_id: string;
  report_id: string;
  report_state: string;
  completion_status: string;
  completion_percent: number | null;
  filed_on: string | null;
}

interface FigureRow {
  element_key: string;
  value: string;
  report_state: string;
}

describe('the shared-figures copy (task 249)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  let monitor: SignedInAccount;
  let client: SignedInAccount;
  const organizations: string[] = [];
  let monitorId: string;
  let clientId: string;
  let reportId: string;
  let relationshipId: string;
  let requestId: string;

  const metrics = new RecordingCopyMetrics();
  let keep: KeepSharedCopyInStep;

  const http = () => request(app.getHttpServer());
  const day = (offsetDays: number): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: CHISINAU }).format(new Date(Date.now() + offsetDays * 86_400_000));

  /** The stale events the database filed under the monitor and no worker has taken. */
  const pending = async (): Promise<{ relationshipId: string; occurredMicros: number }[]> =>
    (
      await owner.query<{ relationshipId: string; micros: string }[]>(
        `SELECT payload->>'relationshipId' AS "relationshipId",
                (extract(epoch FROM occurred_at) * 1000000)::bigint::text AS micros
           FROM audit.outbox_event
          WHERE event_type = $1 AND organization_id = $2 AND dispatched_at IS NULL
          ORDER BY occurred_at`,
        [MONITOR_SHARED_COPY_STALE, monitorId],
      )
    ).map((row) => ({ relationshipId: row.relationshipId, occurredMicros: Number(row.micros) }));

  /** The worker's part: every pending event taken, one job each, as the handler runs it. */
  const drain = async (): Promise<number> => {
    const events = await pending();
    await owner.query(`DELETE FROM audit.outbox_event WHERE event_type = $1 AND organization_id = $2`, [
      MONITOR_SHARED_COPY_STALE,
      monitorId,
    ]);
    for (const event of events) {
      await keep.execute({
        monitorOrganizationId: monitorId,
        relationshipId: event.relationshipId,
        staleSinceMicros: event.occurredMicros,
      });
    }
    return events.length;
  };

  /** What the monitor holds — read bound to it, where the copy's own policy is all that stands. */
  const copy = async (): Promise<{ reports: CopyRow[]; figures: FigureRow[] }> =>
    asOrganization(worker, monitorId, async (run) => ({
      reports: (await run(
        `SELECT request_id, report_id, report_state, completion_status, completion_percent, filed_on::text AS filed_on
           FROM core.monitor_shared_report ORDER BY request_id`,
      )) as CopyRow[],
      figures: (await run(
        `SELECT element_key, value_numeric::text AS value, report_state FROM core.monitor_shared_figure
          ORDER BY element_key, dimension_key, ordinal`,
      )) as FigureRow[],
    }));

  const save = (values: Record<string, unknown>[]) =>
    http().put(`/api/v1/reports/${reportId}/values`).set(client.authorization).send({ values }).expect(200);

  const numeric = (elementKey: string, valueNumeric: string) => ({ elementKey, valueNumeric, state: DISCLOSURE_STATE.OK });

  const askFor2026 = async (): Promise<string> =>
    (
      (
        await http()
          .post('/api/v1/monitor/requests')
          .set(monitor.authorization)
          .send({ relationshipIds: [relationshipId], fiscalYear: 2026, scope: BASIC, dueDate: day(30) })
          .expect(201)
      ).body as { objects: { id: string }[] }
    ).objects[0].id;

  const name = (id: string) =>
    http()
      .put(`/api/v1/monitoring-access/requests/${id}/named-report`)
      .set(client.authorization)
      .send({ reportId })
      .expect(200);

  /** The filed mark set or cleared as the client, below the route — which would first want a completed export. */
  const file = (filedOn: string | null) =>
    asOrganization(owner, clientId, async (run) => {
      await run(`SELECT set_config('app.current_user', $1, true)`, [client.accountId]);
      await run(`UPDATE core.report SET filed_on = $1::date, filed_on_tz = $2 WHERE id = $3`, [
        filedOn,
        filedOn === null ? null : CHISINAU,
        reportId,
      ]);
    });

  /** The night's check, over the real tables, asked of this suite's monitor alone — other suites' run beside it. */
  const night = (recorded: RecordingCopyMetrics) => {
    const directory = new SharedCopyDirectoryRepository(worker);
    return new CheckSharedCopy(
      new WorkerTenantWork(worker),
      { monitors: () => Promise.resolve([monitorId]), staleSince: (input) => directory.staleSince(input) },
      new SharedCopyStoreRepository(),
      new SharedCopySourceRepository(),
      recorded,
      () => new Date(),
    ).execute();
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-shared-copy-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-shared-copy-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-shared-copy-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    keep = new KeepSharedCopyInStep(
      new WorkerTenantWork(worker),
      new SharedCopyStoreRepository(),
      new SharedCopySourceRepository(),
      metrics,
    );

    const server = app.getHttpServer();
    monitor = await signInFreshAccount({ server, worker, email: EMAILS.monitor });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });

    const founded = await http()
      .post('/api/v1/organizations')
      .set(monitor.authorization)
      .send({ name: MONITOR_NAME, countryCode: 'MD', type: 'monitor' })
      .expect(201);
    monitorId = (founded.body as { object: { id: string } }).object.id;
    organizations.push(monitorId);

    const opened = await openReport({ server, administrator: client, name: CLIENT_NAME, fiscalYear: 2026 });
    clientId = opened.organizationId;
    reportId = opened.reportId;
    organizations.push(clientId);

    await http().post('/api/v1/monitor/clients').set(monitor.authorization).send({ name: CLIENT_NAME, email: EMAILS.client }).expect(201);
    const roster = ((await http().get('/api/v1/monitor/clients').set(monitor.authorization).expect(200)).body as {
      objects: { id: string }[];
    }).objects;
    relationshipId = roster[0].id;
    await http()
      .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
      .set(client.authorization)
      .send({ expiresOn: null })
      .expect(200);
    requestId = await askFor2026();
  }, 180_000);

  afterAll(async () => {
    await deleteMonitorEventsOf({ owner, organizationIds: organizations });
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

  describe('fill (249.1, 249.2)', () => {
    it('copies nothing of a report no request names, however the client works on it', async () => {
      await drain(); // the grant itself made the relationship stale, with nothing yet to share
      await save([numeric('Turnover', '840000')]);
      expect(await pending()).toEqual([]);
      expect(await copy()).toEqual({ reports: [], figures: [] });
    });

    it('fills the copy when the client names the report: its progress row and its numeric figures (AC-1, AC-2)', async () => {
      await name(requestId);
      expect((await pending()).map((event) => event.relationshipId)).toEqual([relationshipId]);
      await drain();
      expect(await copy()).toEqual({
        reports: [
          {
            request_id: requestId,
            report_id: reportId,
            report_state: 'draft',
            completion_status: 'not_started',
            completion_percent: null,
            filed_on: null,
          },
        ],
        figures: [{ element_key: 'Turnover', value: '840000', report_state: 'draft' }],
      });
    });

    it('rewrites the copy from a save, inside NFR-111’s ten seconds, and copies a text answer nowhere (row (3))', async () => {
      metrics.copies.length = 0;
      await save([numeric('Turnover', '850000.50'), { elementKey: 'CityOfSite', ordinal: 1, valueText: 'Cahul', state: DISCLOSURE_STATE.OK }]);
      // One transaction, one event, however many values it wrote.
      expect(await pending()).toHaveLength(1);
      await drain();
      expect((await copy()).figures).toEqual([{ element_key: 'Turnover', value: '850000.50', report_state: 'draft' }]);
      expect(metrics.copies).toHaveLength(1);
      expect(secondsSinceRaise({ raisedAtMicros: metrics.copies[0], now: new Date() })).toBeLessThanOrEqual(NFR_111_THRESHOLD_SECONDS);
    });

    it('drops a figure the client marks not available, the reason staying with the client', async () => {
      await save([numeric('NumberOfEmployees', '12')]);
      await drain();
      expect((await copy()).figures.map((figure) => figure.element_key)).toEqual(['NumberOfEmployees', 'Turnover']);
      await save([{ elementKey: 'NumberOfEmployees', state: DISCLOSURE_STATE.NOT_AVAILABLE, notAvailableReason: 'Registrul se reface.' }]);
      await drain();
      expect((await copy()).figures.map((figure) => figure.element_key)).toEqual(['Turnover']);
    });

    it('drops a figure whose answer is deleted, the delete alone marking the copy stale (task 270)', async () => {
      await save([numeric('NumberOfEmployees', '14')]);
      await drain();
      expect((await copy()).figures.map((figure) => figure.element_key)).toEqual(['NumberOfEmployees', 'Turnover']);
      // Below the route, which clears an answer and never removes its row; the request tier holds the grant to.
      await asOrganization(application, clientId, (run) =>
        run(`DELETE FROM core.report_disclosure_value WHERE report_id = $1 AND element_key = 'NumberOfEmployees'`, [reportId]),
      );
      expect((await pending()).map((event) => event.relationshipId)).toEqual([relationshipId]);
      await drain();
      expect((await copy()).figures.map((figure) => figure.element_key)).toEqual(['Turnover']);
    });

    it('carries a validation run’s completion into the progress row', async () => {
      await http().post(`/api/v1/reports/${reportId}/validation/runs`).set(client.authorization).expect(201);
      expect(await pending()).toHaveLength(1);
      await drain();
      const [row] = (await copy()).reports;
      expect(row.completion_status).not.toBe('not_started');
      expect(row.completion_percent).toEqual(expect.any(Number));
    });

    it('moves the copy to filed with the filed mark, figures and all, and back to draft when the mark goes (AC-2)', async () => {
      await file('2027-03-31');
      await drain();
      expect(await copy()).toMatchObject({
        reports: [{ report_state: 'filed', filed_on: '2027-03-31' }],
        figures: [{ element_key: 'Turnover', report_state: 'filed' }],
      });
      await file(null);
      await drain();
      expect(await copy()).toMatchObject({
        reports: [{ report_state: 'draft', filed_on: null }],
        figures: [{ report_state: 'draft' }],
      });
    });
  });

  /**
   * The two functions run as their owner and write under whatever monitor they find, so a role able to call one could
   * mark any relationship's copy stale. The triggers call them, and neither runtime role may.
   */
  describe('the helpers that mark a copy stale are the triggers’ alone (task 270; §12.5.6’s task-249 row)', () => {
    const CALLS = [
      { name: 'monitor_copy_stale_for_reports', call: '(ARRAY[$1]::uuid[])', of: () => [reportId] },
      { name: 'monitor_copy_stale_for_relationship', call: '($1, $2)', of: () => [relationshipId, monitorId] },
    ];
    const ROLES = [
      { role: 'the request tier', connection: () => application },
      { role: 'the worker', connection: () => worker },
    ];

    it.each(ROLES.flatMap((caller) => CALLS.map((helper) => ({ ...caller, ...helper }))))(
      'refuses $role calling $name',
      async ({ connection, name: helper, call, of }) => {
        // Rolled back, so a call that got through leaves no stale mark for the suites that need the outbox quiet.
        await expect(
          rolledBack(connection(), async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            return run(`SELECT core.${helper}${call}`, of());
          }),
        ).rejects.toMatchObject(refusedByGrant('function', helper));
      },
    );
  });

  describe('the night’s check (249.3; FR-229 behaviour 5)', () => {
    it('finds the copy in agreement, and reports the zero', async () => {
      const recorded = new RecordingCopyMetrics();
      expect(await night(recorded)).toEqual({ checked: 1, disagreeing: 0 });
      expect(recorded.nights).toEqual([0]);
    });

    it('reports a seeded disagreement, and leaves the copy as it found it (AC-5)', async () => {
      await asOrganization(owner, monitorId, (run) =>
        run(`UPDATE core.monitor_shared_figure SET value_numeric = 1 WHERE request_id = $1`, [requestId]),
      );
      const recorded = new RecordingCopyMetrics();
      expect(await night(recorded)).toEqual({ checked: 1, disagreeing: 1 });
      expect(recorded.nights).toEqual([1]);
      expect((await copy()).figures).toMatchObject([{ value: '1' }]);
    });

    it('counts a copy behind a change made within the last minute as on its way (NFR-111)', async () => {
      await save([numeric('Turnover', '860000')]);
      expect(await pending()).toHaveLength(1);
      expect(await night(new RecordingCopyMetrics())).toEqual({ checked: 1, disagreeing: 0 });
      await drain();
      expect((await copy()).figures).toMatchObject([{ value: '860000' }]);
      expect(await night(new RecordingCopyMetrics())).toEqual({ checked: 1, disagreeing: 0 });
    });
  });

  describe('removal (249.2)', () => {
    it('removes the copy when the client un-names the report, and fills it again on a new naming', async () => {
      await http().delete(`/api/v1/monitoring-access/requests/${requestId}/named-report`).set(client.authorization).expect(200);
      await drain();
      expect(await copy()).toEqual({ reports: [], figures: [] });
      await name(requestId);
      await drain();
      expect((await copy()).reports).toHaveLength(1);
    });

    it('removes the copy when the monitor withdraws its request (AC-3)', async () => {
      await http().post(`/api/v1/monitor/requests/${requestId}/withdraw`).set(monitor.authorization).expect(200);
      await drain();
      expect(await copy()).toEqual({ reports: [], figures: [] });
    });

    it('removes the copy when the client revokes the monitor’s access (AC-3)', async () => {
      requestId = await askFor2026();
      await name(requestId);
      await drain();
      expect((await copy()).reports).toHaveLength(1);
      await http().post(`/api/v1/monitoring-access/${relationshipId}/revoke`).set(client.authorization).expect(200);
      await drain();
      expect(await copy()).toEqual({ reports: [], figures: [] });
      // The relationship gone, a save of the report reaches no monitor.
      await save([numeric('Turnover', '870000')]);
      expect(await pending()).toEqual([]);
    });
  });
});
