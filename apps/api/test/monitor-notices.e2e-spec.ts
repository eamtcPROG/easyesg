import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { MONITORING_NOTICE, MONITORING_NOTICE_SIDE } from '../src/contracts/monitoring-notice';
import { NOTIFICATION_CATEGORY } from '../src/contracts/notification.port';
import { monitorRequestDeadlineSubject } from '../src/contracts/report-notices';
import { FilingAnnouncementsRepository } from '../src/infrastructure/persistence/core/filing-announcements.repository';
import { monitoringChangedEvent } from '../src/infrastructure/persistence/core/monitoring-changed-event';
import { MonitoringNoticePartiesRepository } from '../src/infrastructure/persistence/core/monitoring-notice-parties.repository';
import { RelationshipExpiryDirectoryRepository } from '../src/infrastructure/persistence/core/relationship-expiry-directory.repository';
import { RequestDeadlineDirectoryRepository } from '../src/infrastructure/persistence/core/request-deadline-directory.repository';
import { NotificationOutboxRepository } from '../src/infrastructure/persistence/platform/notification-outbox.repository';
import { runInRequestContext } from '../src/infrastructure/persistence/request-context';
import { WorkerTenantWork } from '../src/infrastructure/persistence/worker-tenant-work';
import { configureHttpApp } from '../src/main.http';
import { MONITORING_CHANGED } from '../src/modules/core/monitor/constants/monitor.constants';
import { MonitoringChangedHandler } from '../src/modules/core/monitor/consumers/monitoring-changed.handler';
import { changeOfRelationship } from '../src/modules/core/monitor/domain/request-change';
import { NotifyMonitoringChange } from '../src/modules/core/monitor/use-cases/notify-monitoring-change.use-case';
import { SweepRequestDeadlines } from '../src/modules/core/monitor/use-cases/sweep-request-deadlines.use-case';
import { ORGANIZATION_TYPE } from '../src/modules/core/organization/models/organization.model';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { NOTIFICATION_CANCELLED, NOTIFICATION_RAISED } from '../src/modules/platform/notification/constants/notification.constants';
import {
  asOrganization,
  connectAs,
  deleteMonitorEventsOf,
  deleteNoticeWithdrawalsOf,
  grantedRelationship,
  MOVED_NOW,
  refusedByGrant,
  refusedByPolicy,
  rolledBack,
  type SeveralSides,
} from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 251 end to end. **251.1**: each act on a monitoring relationship or a report request writes its announcement on
 * its own transaction — the filing's included — and the worker tells the side FR-228 names, bound to itself: the
 * client's administrators, and the named report's editors for a reminder, or the monitor's Administrator and each officer
 * whose limit admits the client; and the day's sweep raises the deadline notice a request's due date owes and withdraws
 * it once the named report is filed. **251.2**: the Administrator's reminder to a late company, refused before the due
 * date passes, to an officer and inside 24 hours, and read back on S-47.
 *
 * The use cases' every branch is their specs'; what is here is what only the stack can say — that the outbox rows are
 * written where the acts commit, that the worker's reads cross each side's row security as each side, and that the
 * sweep's directory reads every organization's open requests unbound. **The sweep is run over this suite's request
 * alone** (the directory's answer filtered), since the real one would raise notices in other suites' organizations.
 */

const EMAILS = {
  monitor: 'monitor@monitor-notices.test',
  officer: 'officer@monitor-notices.test',
  limited: 'limited@monitor-notices.test',
  client: 'client@monitor-notices.test',
  editor: 'editor@monitor-notices.test',
};
const CHISINAU = 'Europe/Chisinau';
const MONITOR_NAME = 'Banca Notițelor SA';
const CLIENT_NAME = 'Livada Notițelor SRL';
const LEAD_TIMES = [14, 7, 1];

interface OutboxRow {
  organization_id: string | null;
  idempotency_key: string;
  payload: Record<string, unknown>;
}

describe('the monitoring domain’s notices and reminders (task 251)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  const people = {} as Record<keyof typeof EMAILS, SignedInAccount>;
  const organizations: string[] = [];
  let monitorId: string;
  let clientId: string;
  let reportId: string;
  let relationshipId: string;
  let requestId: string;

  const http = () => request(app.getHttpServer());
  const objectsOf = <T>(body: unknown) => (body as { objects: T[] }).objects;
  const problemOf = (body: unknown) => (body as { type?: string }).type;

  /** Today in Chișinău and days either side, as calendar dates. */
  const day = (offsetDays: number): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: CHISINAU }).format(new Date(Date.now() + offsetDays * 86_400_000));

  const cadences = { repeatIntervalDays: () => null, leadTimesDays: () => LEAD_TIMES };

  const changes = async (): Promise<OutboxRow[]> =>
    owner.query(
      `SELECT organization_id, idempotency_key, payload FROM audit.outbox_event
        WHERE event_type = $1 AND payload->>'relationshipId' = $2
        ORDER BY occurred_at, idempotency_key`,
      [MONITORING_CHANGED, relationshipId],
    );
  const changeOf = async (notice: string): Promise<OutboxRow> => {
    const rows = (await changes()).filter((row) => row.payload.notice === notice);
    expect(rows).toHaveLength(1);
    return rows[0];
  };

  const raised = async (categoryKey: string): Promise<OutboxRow[]> =>
    owner.query(
      `SELECT organization_id, idempotency_key, payload FROM audit.outbox_event
        WHERE event_type = $1 AND organization_id = ANY($2::uuid[]) AND payload->>'categoryKey' = $3
        ORDER BY occurred_at, idempotency_key`,
      [NOTIFICATION_RAISED, [monitorId, clientId], categoryKey],
    );
  const toldOf = async (notice: string): Promise<OutboxRow[]> =>
    (await raised(NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP)).filter(
      (row) => (row.payload.params as { notice?: string } | undefined)?.notice === notice,
    );
  const cancelled = async (): Promise<string[]> =>
    (
      await owner.query<{ subject: string }[]>(
        `SELECT payload->>'subjectRef' AS subject FROM audit.outbox_event
          WHERE event_type = $1 AND organization_id = $2 AND payload->>'categoryKey' = $3`,
        [NOTIFICATION_CANCELLED, clientId, NOTIFICATION_CATEGORY.REPORT_DEADLINE],
      )
    )
      .map((row) => row.subject)
      .sort();

  /** The worker's consumer over its own role, as the dispatcher would hand it one committed row. */
  const tell = async (row: OutboxRow): Promise<void> => {
    const handler = new MonitoringChangedHandler(
      new NotifyMonitoringChange(
        new WorkerTenantWork(worker),
        new MonitoringNoticePartiesRepository(),
        new NotificationOutboxRepository(),
        cadences,
      ),
    );
    await handler.handle(row.payload, { jobId: row.idempotency_key, jobName: MONITORING_CHANGED, attempt: 1, attempts: 1 });
  };

  /** The day's sweep over this suite's request alone, its directory read unbound as the worker reads it. */
  const sweep = () => {
    const directory = new RequestDeadlineDirectoryRepository(worker);
    return new SweepRequestDeadlines(
      { openRequests: async () => (await directory.openRequests()).filter((open) => open.requestId === requestId) },
      new WorkerTenantWork(worker),
      new MonitoringNoticePartiesRepository(),
      new NotificationOutboxRepository(),
      cadences,
    ).execute({ asOf: new Date() });
  };

  const remind = (actor: SignedInAccount, note?: string) =>
    http()
      .post('/api/v1/monitor/requests/reminders')
      .set(actor.authorization)
      .send({ requestIds: [requestId], ...(note === undefined ? {} : { note }) });

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-monitor-notices-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-monitor-notices-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-monitor-notices-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    for (const key of Object.keys(EMAILS) as (keyof typeof EMAILS)[]) {
      people[key] = await signInFreshAccount({ server, worker, email: EMAILS[key] });
    }

    const founded = await http()
      .post('/api/v1/organizations')
      .set(people.monitor.authorization)
      .send({ name: MONITOR_NAME, countryCode: 'MD', type: 'monitor' })
      .expect(201);
    monitorId = (founded.body as { object: { id: string } }).object.id;
    organizations.push(monitorId);

    const opened = await openReport({ server, administrator: people.client, name: CLIENT_NAME, fiscalYear: 2026 });
    clientId = opened.organizationId;
    reportId = opened.reportId;
    organizations.push(clientId);

    await asOrganization(owner, monitorId, async (run) => {
      for (const account of [people.officer, people.limited]) {
        await run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          account.accountId,
          monitorId,
          MEMBERSHIP_ROLE.VIEWER,
        ]);
      }
      // Limited to no client at all, so told of none of them.
      await run(`INSERT INTO core.monitor_officer_limit (organization_id, account_id, client_organization_ids) VALUES ($1, $2, '{}')`, [
        monitorId,
        people.limited.accountId,
      ]);
    });
    await asOrganization(owner, clientId, (run) =>
      run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
        people.editor.accountId,
        clientId,
        MEMBERSHIP_ROLE.EDITOR,
      ]),
    );

    await http()
      .post('/api/v1/monitor/clients')
      .set(people.monitor.authorization)
      .send({ name: CLIENT_NAME, email: EMAILS.client })
      .expect(201);
    relationshipId = objectsOf<{ id: string; clientName: string }>(
      (await http().get('/api/v1/monitor/clients').set(people.monitor.authorization).expect(200)).body,
    ).find((entry) => entry.clientName === CLIENT_NAME)!.id;
    await http()
      .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
      .set(people.client.authorization)
      .send({ expiresOn: null })
      .expect(200);
  }, 240_000);

  afterAll(async () => {
    await deleteMonitorEventsOf({ owner, organizationIds: organizations });
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: organizations });
    await owner?.query(`DELETE FROM audit.outbox_event WHERE event_type = $1 AND organization_id = ANY($2::uuid[])`, [
      NOTIFICATION_RAISED,
      organizations,
    ]);
    for (const id of organizations) {
      await asOrganization(owner, id, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [id]));
    }
    await cleanupSignedInAccounts({ owner });
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    await app?.close();
    for (const source of [owner, worker, application]) if (source?.isInitialized) await source.destroy();
  });

  describe('access, told to each side (251.1)', () => {
    it('announces the request and the grant on their acts’ own transactions, under the client', async () => {
      expect((await changes()).map((row) => [row.organization_id, row.payload.notice])).toEqual([
        [clientId, MONITORING_NOTICE.ACCESS_REQUESTED],
        [clientId, MONITORING_NOTICE.GRANTED],
      ]);
      expect((await changeOf(MONITORING_NOTICE.GRANTED)).payload).toMatchObject({
        monitorOrganizationId: monitorId,
        clientOrganizationId: clientId,
        request: null,
      });
    });

    it('tells the client’s administrator of the request, in the client’s centre, naming the monitor', async () => {
      await tell(await changeOf(MONITORING_NOTICE.ACCESS_REQUESTED));
      const told = await toldOf(MONITORING_NOTICE.ACCESS_REQUESTED);
      expect(told).toHaveLength(1);
      expect(told[0].organization_id).toBe(clientId);
      expect(told[0].payload).toMatchObject({
        recipientUserIds: [people.client.accountId],
        deepLink: `/organization/users/monitoring?panel=monitor-review&relationship=${relationshipId}`,
        params: { side: MONITORING_NOTICE_SIDE.CLIENT, monitorName: MONITOR_NAME, clientName: CLIENT_NAME },
      });
    });

    it('tells the monitor’s Administrator and the officer whose limit admits the client of the grant — not the limited one', async () => {
      await tell(await changeOf(MONITORING_NOTICE.GRANTED));
      const told = await toldOf(MONITORING_NOTICE.GRANTED);
      expect(told).toHaveLength(1);
      expect(told[0].organization_id).toBe(monitorId);
      expect(told[0].payload).toMatchObject({
        recipientUserIds: [people.monitor.accountId, people.officer.accountId].sort(),
        deepLink: '/monitor/clients',
        params: { side: MONITORING_NOTICE_SIDE.MONITOR },
      });
    });
  });

  describe('a report request, its due date and its answer (251.1)', () => {
    it('announces the ask and tells the client’s administrator, with the year, scope and due date', async () => {
      const asked = await http()
        .post('/api/v1/monitor/requests')
        .set(people.monitor.authorization)
        .send({ relationshipIds: [relationshipId], fiscalYear: 2026, scope: 'basic', dueDate: day(1) })
        .expect(201);
      requestId = objectsOf<{ id: string }>(asked.body)[0].id;

      const change = await changeOf(MONITORING_NOTICE.REPORT_REQUESTED);
      expect(change.payload.request).toMatchObject({ requestId, fiscalYear: 2026, namedReportId: null });
      await tell(change);
      expect((await toldOf(MONITORING_NOTICE.REPORT_REQUESTED)).map((row) => row.payload)).toEqual([
        expect.objectContaining({
          recipientUserIds: [people.client.accountId],
          deepLink: `/organization/users/monitoring/${relationshipId}`,
          params: expect.objectContaining({ fiscalYear: '2026', scope: 'basic', dueDate: { calendarDate: day(1) } }) as unknown,
        }),
      ]);
    });

    it('raises the due date’s notice at its lead time to the client’s administrator while no report is named', async () => {
      expect(await sweep()).toEqual({ raised: 1, withdrawn: 0 });
      const deadlines = await raised(NOTIFICATION_CATEGORY.REPORT_DEADLINE);
      expect(deadlines).toHaveLength(1);
      expect(deadlines[0].organization_id).toBe(clientId);
      expect(deadlines[0].payload).toMatchObject({
        recipientUserIds: [people.client.accountId],
        subjectRef: monitorRequestDeadlineSubject({ requestId, leadTimeDays: 1 }),
        deepLink: '/organization/users/monitoring',
        params: { source: 'monitor', monitorName: MONITOR_NAME, daysRemaining: 1, started: 'no' },
      });
    });

    it('tells the monitor of the naming, and then raises the deadline to the named report’s editors', async () => {
      await http()
        .put(`/api/v1/monitoring-access/requests/${requestId}/named-report`)
        .set(people.client.authorization)
        .send({ reportId })
        .expect(200);
      await tell(await changeOf(MONITORING_NOTICE.REPORT_NAMED));
      expect((await toldOf(MONITORING_NOTICE.REPORT_NAMED)).map((row) => [row.organization_id, row.payload.deepLink])).toEqual([
        [monitorId, '/monitor/progress'],
      ]);

      expect(await sweep()).toEqual({ raised: 1, withdrawn: 0 });
      const named = (await raised(NOTIFICATION_CATEGORY.REPORT_DEADLINE)).at(-1)!;
      expect(named.payload).toMatchObject({
        recipientUserIds: [people.client.accountId, people.editor.accountId].sort(),
        deepLink: `/reports/${reportId}`,
        params: { started: 'yes' },
      });
    });
  });

  describe('the reminder (251.2)', () => {
    it('refuses a request whose due date has not passed', async () => {
      const refused = await remind(people.monitor).expect(409);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/conflict`);
    });

    it('refuses an officer whose limit leaves the company out as a request not found (OQ-17)', async () => {
      const refused = await remind(people.limited).expect(404);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/not-found`);
    });

    it('reminds a late company once, with its note, to its administrator and the named report’s editors', async () => {
      // Overdue: the due date moved into the past below the routes, which refuse a past date.
      await asOrganization(owner, monitorId, (run) =>
        run(`UPDATE core.monitor_report_request SET due_date = $2 WHERE id = $1`, [requestId, day(-3)]),
      );
      await remind(people.monitor, '  Vă rugăm să trimiteți raportul.  ').expect(204);
      const change = await changeOf(MONITORING_NOTICE.REMINDER);
      expect(change.payload).toMatchObject({ note: 'Vă rugăm să trimiteți raportul.', actorAccountId: null });
      await tell(change);
      expect((await toldOf(MONITORING_NOTICE.REMINDER)).map((row) => row.payload)).toEqual([
        expect.objectContaining({
          recipientUserIds: [people.client.accountId, people.editor.accountId].sort(),
          deepLink: `/reports/${reportId}`,
          params: expect.objectContaining({ hasNote: 'yes', note: 'Vă rugăm să trimiteți raportul.' }) as unknown,
        }),
      ]);

      const refused = await remind(people.monitor).expect(429);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/rate-limited`);
      // An officer whose limit admits the company is let through to the same window, never refused by role (OQ-17).
      await remind(people.officer).expect(429);
    });

    it('reads back on S-47 when the company was reminded, and no longer offers it', async () => {
      const board = (await http().get('/api/v1/monitor/progress').set(people.monitor.authorization).expect(200)).body as {
        object: { entries: { request: { id: string }; state: string; remindedAt: number | null; remindable: boolean }[] };
      };
      const entry = board.object.entries.find((candidate) => candidate.request.id === requestId)!;
      expect(entry).toMatchObject({ state: 'overdue', remindable: false });
      expect(entry.remindedAt).toEqual(expect.any(Number));
    });
  });

  describe('the reminder’s record, below the use case (task 270; §12.5.6’s task-251 row)', () => {
    const REMINDER_TABLE = 'monitor_request_reminder';
    const record = (run: SeveralSides['run'], input: { organizationId: string; requestId: string }) =>
      run(`INSERT INTO core.monitor_request_reminder (organization_id, request_id) VALUES ($1, $2)`, [
        input.organizationId,
        input.requestId,
      ]);

    it.each([
      ['moved', `UPDATE core.monitor_request_reminder SET sent_at = sent_at - interval '2 days' WHERE request_id = $1`],
      ['removed', `DELETE FROM core.monitor_request_reminder WHERE request_id = $1`],
    ])('cannot be %s, so the 24 hours it starts cannot be shortened', async (_what, statement) => {
      await expect(
        rolledBack(application, async ({ bind, run }) => {
          await bind({ organizationId: monitorId });
          return run(statement, [requestId]);
        }),
      ).rejects.toMatchObject(refusedByGrant('table', REMINDER_TABLE));
    });

    it('is written by the monitor about its own request — the statement every case below varies', async () => {
      await expect(
        rolledBack(application, async ({ bind, run }) => {
          await bind({ organizationId: monitorId });
          return record(run, { organizationId: monitorId, requestId });
        }),
      ).resolves.toEqual([]);
    });

    it.each<[string, (sides: SeveralSides) => Promise<unknown>]>([
      [
        'about another monitor’s request',
        async (sides) => {
          const { bind, run } = sides;
          const rivalId = randomUUID();
          await bind({ organizationId: rivalId });
          await run(`INSERT INTO core.organization (id, name, country_code, type) VALUES ($1, 'Fondul Rival SA', 'MD', 'monitor')`, [
            rivalId,
          ]);
          const relationship = await grantedRelationship(sides, { ownerId: rivalId, clientId, organizationType: 'monitor' });
          const [theirs] = (await run(
            `INSERT INTO core.monitor_report_request (organization_id, relationship_id, client_organization_id, fiscal_year, scope, due_date, due_date_tz)
             VALUES ($1, $2, $3, 2026, 'basic', '2027-06-30', '${CHISINAU}') RETURNING id`,
            [rivalId, relationship, clientId],
          )) as { id: string }[];
          await bind({ organizationId: monitorId });
          return record(run, { organizationId: monitorId, requestId: theirs.id });
        },
      ],
      [
        'by the company, about the request it was asked',
        async ({ bind, run }) => {
          await bind({ organizationId: clientId });
          return record(run, { organizationId: clientId, requestId });
        },
      ],
      [
        'in another organization’s name',
        async ({ bind, run }) => {
          await bind({ organizationId: monitorId });
          return record(run, { organizationId: clientId, requestId });
        },
      ],
    ])('is refused %s', async (_what, statement) => {
      await expect(rolledBack(application, statement)).rejects.toMatchObject(refusedByPolicy(REMINDER_TABLE));
    });
  });

  describe('a filing and a revocation withdraw what the due date raised (251.1)', () => {
    it('tells the monitor of the first filing mark alone, and withdraws the request’s deadline notices', async () => {
      await asOrganization(owner, clientId, async (run) => {
        // The export's insert stamps its requester from the bound account, a bare uuid.
        await run(`SELECT set_config('app.current_user', $1, true)`, [people.client.accountId]);
        const [queued] = (await run(
          `INSERT INTO core.export_artifact (organization_id, report_id, format, locale) VALUES ($1, $2, 'pdf', 'ro') RETURNING id`,
          [clientId, reportId],
        )) as { id: string }[];
        // Completed as the worker would settle it, report-deletion's way: the file stored, its size and digest.
        await run(
          `UPDATE core.export_artifact
              SET status = 'completed', generated_at = now(), completed_at = now(), object_key = 'suite/' || id,
                  byte_size = 1, sha256 = repeat('0', 64)
            WHERE id = $1`,
          [queued.id],
        );
      });
      const mark = (filedOn: string) =>
        http().put(`/api/v1/reports/${reportId}/filing`).set(people.client.authorization).send({ filedOn }).expect(200);
      await mark('2027-01-10');
      await mark('2027-01-11');

      const filed = await changeOf(MONITORING_NOTICE.REPORT_FILED);
      expect(filed.payload.request).toMatchObject({ requestId, namedReportId: reportId });
      await tell(filed);
      expect((await toldOf(MONITORING_NOTICE.REPORT_FILED)).map((row) => row.organization_id)).toEqual([monitorId]);
      expect(await cancelled()).toEqual(
        LEAD_TIMES.map((leadTimeDays) => monitorRequestDeadlineSubject({ requestId, leadTimeDays })).sort(),
      );
    });

    /**
     * Who a filing is told to, over each state of the relationship and the request (task 270), through the repository
     * the mark calls: a second first mark would commit a second filing, so each case sets its state and files inside
     * one transaction rolled back — the owner's, since the request tier may write an outbox row and never read one.
     */
    it.each<[string, number, (sides: SeveralSides) => Promise<unknown>]>([
      ['one whose access is active', 1, () => Promise.resolve()],
      [
        'none whose access the company revoked',
        0,
        ({ run }) => run(`UPDATE core.org_relationship SET state = 'revoked', ${MOVED_NOW} WHERE id = $1`, [relationshipId]),
      ],
      [
        'none whose last day has passed, before the night expires it',
        0,
        ({ run }) =>
          run(`UPDATE core.org_relationship SET expires_on = $2, expires_on_tz = '${CHISINAU}' WHERE id = $1`, [relationshipId, day(-1)]),
      ],
      // Withdrawn as the monitor's act does it: the row may not keep the naming (task 282).
      [
        'none whose request was withdrawn',
        0,
        async ({ bind, run }) => {
          await bind({ organizationId: monitorId });
          await run(
            `UPDATE core.monitor_report_request
                SET withdrawn_at = now(), named_report_id = NULL, named_scope = NULL, named_at = NULL
              WHERE id = $1`,
            [requestId],
          );
          await bind({ organizationId: clientId });
        },
      ],
    ])('tells a filing to the monitor following the report: %s', async (_what, told, given) => {
      const announced = await rolledBack(owner, async (sides) => {
        await sides.bind({ organizationId: clientId });
        await given(sides);
        await runInRequestContext(
          { correlationId: 'monitor-notices', locale: 'ro', organizationId: clientId, queryRunner: sides.runner },
          () => new FilingAnnouncementsRepository().filed({ reportId }),
        );
        // `occurred_at` is the transaction's own instant, so this reads what the case wrote and no committed filing.
        return sides.run(
          `SELECT id FROM audit.outbox_event
            WHERE event_type = $1 AND payload->>'notice' = $2 AND payload->>'relationshipId' = $3 AND occurred_at = now()`,
          [MONITORING_CHANGED, MONITORING_NOTICE.REPORT_FILED, relationshipId],
        );
      });
      expect(announced).toHaveLength(told);
    });

    it('withdraws, at the day’s sweep, the notices of a request whose named report is filed', async () => {
      await asOrganization(owner, monitorId, (run) =>
        run(`UPDATE core.monitor_report_request SET due_date = $2 WHERE id = $1`, [requestId, day(7)]),
      );
      expect(await sweep()).toEqual({ raised: 0, withdrawn: 1 });
    });

    it('tells the monitor of a revocation, withdraws every request’s deadline notices, and sweeps it no more', async () => {
      const directory = new RequestDeadlineDirectoryRepository(worker);
      expect((await directory.openRequests()).map((open) => open.requestId)).toContain(requestId);
      const before = await cancelled();

      await http().post(`/api/v1/monitoring-access/${relationshipId}/revoke`).set(people.client.authorization).expect(200);
      await tell(await changeOf(MONITORING_NOTICE.REVOKED));
      expect((await toldOf(MONITORING_NOTICE.REVOKED)).map((row) => [row.organization_id, row.payload.deepLink])).toEqual([
        [monitorId, '/monitor/clients'],
      ]);
      // The relationship's requests, read through `requestsOf`: this one's three lead times withdrawn once more.
      const withdrawnNow = LEAD_TIMES.map((leadTimeDays) => monitorRequestDeadlineSubject({ requestId, leadTimeDays }));
      expect(await cancelled()).toEqual([...before, ...withdrawnNow].sort());
      // Access ended, so no day's sweep reads its request again.
      expect((await directory.openRequests()).map((open) => open.requestId)).not.toContain(requestId);
    });
  });

  describe('an ending and the last day of access, told to both sides (251.1; FR-217, FR-219)', () => {
    it('tells the client’s administrator and the monitor’s other people of an ending, never the one who ended it', async () => {
      // The ending's own act is S-44's, proven by its suite; this is its notice over the real parties, as written.
      const ended = monitoringChangedEvent(
        changeOfRelationship({
          notice: MONITORING_NOTICE.ENDED,
          relationshipId,
          monitorOrganizationId: monitorId,
          clientOrganizationId: clientId,
          actorAccountId: people.monitor.accountId,
        }),
      );
      await tell({ organization_id: clientId, idempotency_key: 'suite-ended', payload: ended.payload });
      expect(
        (await toldOf(MONITORING_NOTICE.ENDED)).map((row) => [
          row.organization_id,
          row.payload.recipientUserIds,
          (row.payload.params as { side: string }).side,
        ]),
      ).toEqual(
        expect.arrayContaining([
          [clientId, [people.client.accountId], 'client'],
          [monitorId, [people.officer.accountId], 'monitor'],
        ]),
      );
      expect(await toldOf(MONITORING_NOTICE.ENDED)).toHaveLength(2);
    });

    it('announces an expiring grant from the night’s directory and tells both sides the days left', async () => {
      const wrote = await new RelationshipExpiryDirectoryRepository(worker).announceExpiring([
        {
          relationship: {
            id: relationshipId,
            organizationType: ORGANIZATION_TYPE.MONITOR,
            firmOrganizationId: monitorId,
            clientOrganizationId: clientId,
            expiresOn: { date: day(14), timezone: CHISINAU },
          },
          daysRemaining: 14,
        },
      ]);
      expect(wrote).toBe(1);
      const expiring = await changeOf(MONITORING_NOTICE.EXPIRING);
      expect(expiring.payload).toMatchObject({ daysRemaining: 14, request: null });
      await tell(expiring);
      expect(
        (await toldOf(MONITORING_NOTICE.EXPIRING)).map((row) => [
          row.organization_id,
          (row.payload.params as { side: string; daysRemaining: number }).side,
          (row.payload.params as { daysRemaining: number }).daysRemaining,
        ]),
      ).toEqual(
        expect.arrayContaining([
          [clientId, 'client', 14],
          [monitorId, 'monitor', 14],
        ]),
      );
    });
  });
});
