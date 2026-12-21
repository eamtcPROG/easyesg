import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { RELATIONSHIP_NOTICE, RELATIONSHIP_NOTICE_SIDE } from '../src/contracts/advisor-relationship-notice';
import { NOTIFICATION_CATEGORY } from '../src/contracts/notification.port';
import { calendarDateIn } from '../src/contracts/types/time';
import { NoticePeriodsRepository } from '../src/infrastructure/persistence/core/notice-periods.repository';
import { RelationshipExpiryDirectoryRepository } from '../src/infrastructure/persistence/core/relationship-expiry-directory.repository';
import { RelationshipNoticePartiesRepository } from '../src/infrastructure/persistence/core/relationship-notice-parties.repository';
import { ReportUpdateAudienceRepository } from '../src/infrastructure/persistence/core/report-update-audience.repository';
import { NotificationOutboxRepository } from '../src/infrastructure/persistence/platform/notification-outbox.repository';
import { WorkerTenantWork } from '../src/infrastructure/persistence/worker-tenant-work';
import { configureHttpApp } from '../src/main.http';
import { RELATIONSHIP_CHANGED } from '../src/modules/core/advisor/constants/advisor.constants';
import { RelationshipChangedHandler } from '../src/modules/core/advisor/consumers/relationship-changed.handler';
import { ExpireRelationships } from '../src/modules/core/advisor/use-cases/expire-relationships.use-case';
import { NotifyRelationshipChange } from '../src/modules/core/advisor/use-cases/notify-relationship-change.use-case';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { NOTIFICATION_RAISED } from '../src/modules/platform/notification/constants/notification.constants';
import { asOrganization, connectAs, deleteRelationshipChangesOf } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 121 end to end. **121.1**: each act on a relationship writes its announcement on its own transaction, and the
 * worker tells each side bound to itself — the firm's administrator in the firm's centre, the client's in the client's
 * — and the night announces an expiring grant at its lead time, once however often it runs. **121.2**: the deadline and
 * outstanding-report notices of a client's period reach the firm's people holding edit access to its entity through
 * the relationship, read by the worker bound to the client — and nobody the entry judge would refuse.
 *
 * The use cases' every branch is their specs'; what is here is what only the stack can say: that the worker, bound to
 * the client, reads the firm's people through the unbound read and the policies migration `1795910400000` adds, and
 * that those policies admit nothing to a bound worker or to the request tier.
 */

const EMAILS = {
  firm: 'firm@advisor-notices.test',
  editor: 'editor@advisor-notices.test',
  viewer: 'viewer@advisor-notices.test',
  outside: 'outside@advisor-notices.test',
  client: 'client@advisor-notices.test',
};
const CHISINAU = 'Europe/Chisinau';

interface OutboxRow {
  organization_id: string | null;
  idempotency_key: string;
  payload: Record<string, unknown>;
}

/** The calendar day a number of days after a `YYYY-MM-DD`, counted on the calendar. */
const calendarDaysAfter = (input: { readonly date: string; readonly days: number }): string => {
  const [year, month, day] = input.date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + input.days)).toISOString().slice(0, 10);
};

describe('the advisor domain’s notices (task 121)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  const people = {} as Record<keyof typeof EMAILS, SignedInAccount>;
  const organizations: string[] = [];
  let firmId: string;
  let clientId: string;
  const entity = { granted: '', withheld: '' };
  const report = { granted: '', withheld: '' };
  let relationshipId: string;
  let lastDay: string;

  const http = () => request(app.getHttpServer());
  const objectsOf = <T>(body: unknown) => (body as { objects: T[] }).objects;
  const objectOf = <T>(body: unknown) => (body as { object: T }).object;

  const found = async (actor: SignedInAccount, body: Record<string, unknown>): Promise<string> => {
    const created = await http().post('/api/v1/organizations').set(actor.authorization).send(body).expect(201);
    const id = objectOf<{ id: string }>(created.body).id;
    organizations.push(id);
    return id;
  };

  const changes = async (): Promise<OutboxRow[]> =>
    owner.query(
      `SELECT organization_id, idempotency_key, payload FROM audit.outbox_event
        WHERE event_type = $1 AND payload->>'relationshipId' = $2
        ORDER BY occurred_at, idempotency_key`,
      [RELATIONSHIP_CHANGED, relationshipId],
    );
  const changeOf = async (notice: string): Promise<OutboxRow> => {
    const rows = (await changes()).filter((row) => row.payload.notice === notice);
    expect(rows).toHaveLength(1);
    return rows[0];
  };

  const raised = async (): Promise<OutboxRow[]> =>
    owner.query(
      `SELECT organization_id, idempotency_key, payload FROM audit.outbox_event
        WHERE event_type = $1 AND organization_id = ANY($2::uuid[]) AND payload->>'categoryKey' = $3
        ORDER BY occurred_at, idempotency_key`,
      [NOTIFICATION_RAISED, [firmId, clientId], NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP],
    );

  const raisedFor = async (notice: string): Promise<OutboxRow[]> =>
    (await raised()).filter((row) => (row.payload.params as { notice?: string } | undefined)?.notice === notice);

  /** The worker's consumer over its own role, as the dispatcher would hand it one committed row. */
  const tell = async (row: OutboxRow): Promise<void> => {
    const handler = new RelationshipChangedHandler(
      new NotifyRelationshipChange(
        new WorkerTenantWork(worker),
        new RelationshipNoticePartiesRepository(),
        new NotificationOutboxRepository(),
      ),
    );
    await handler.handle(row.payload, {
      jobId: row.idempotency_key,
      jobName: RELATIONSHIP_CHANGED,
      attempt: 1,
      attempts: 1,
    });
  };

  const night = () =>
    new ExpireRelationships(new RelationshipExpiryDirectoryRepository(worker), {
      repeatIntervalDays: () => null,
      leadTimesDays: () => [14, 1],
    });

  const openReportOn = async (entityId: string): Promise<string> => {
    const period = await http()
      .post('/api/v1/periods')
      .set(people.client.authorization)
      .send({
        reportingEntityId: entityId,
        fiscalYear: 2026,
        periodStart: { date: '2026-01-01', timezone: CHISINAU },
        periodEnd: { date: '2026-12-31', timezone: CHISINAU },
        dueDate: { date: '2027-04-30', timezone: CHISINAU },
      })
      .expect(201);
    const created = await http()
      .post('/api/v1/reports')
      .set(people.client.authorization)
      .send({ reportingPeriodId: objectOf<{ id: string }>(period.body).id })
      .expect(201);
    return objectOf<{ id: string }>(created.body).id;
  };

  /** Who the client's deadline and outstanding-report notices reach for an entity, read as the worker's check reads it. */
  const editorsOf = (entityId: string): Promise<readonly string[]> =>
    new WorkerTenantWork(worker).inOrganization({ organizationId: clientId }, () =>
      new NoticePeriodsRepository().editors({ entityId }),
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-advisor-notices-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-advisor-notices-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-advisor-notices-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    for (const key of Object.keys(EMAILS) as (keyof typeof EMAILS)[]) {
      people[key] = await signInFreshAccount({ server, worker, email: EMAILS[key] });
    }

    firmId = await found(people.firm, { name: 'Consult Notițe SRL', countryCode: 'MD', type: 'advisor' });
    clientId = await found(people.client, { name: 'Brutăria Notițe Avizate SRL', countryCode: 'MD' });
    for (const [person, role] of [
      [people.editor, MEMBERSHIP_ROLE.EDITOR],
      [people.viewer, MEMBERSHIP_ROLE.VIEWER],
      [people.outside, MEMBERSHIP_ROLE.EDITOR],
    ] as const) {
      await asOrganization(owner, firmId, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          person.accountId,
          firmId,
          role,
        ]),
      );
    }

    entity.granted = objectsOf<{ id: string }>(
      (await http().get('/api/v1/entities').set(people.client.authorization).expect(200)).body,
    )[0].id;
    entity.withheld = objectOf<{ id: string }>(
      (
        await http()
          .post('/api/v1/entities')
          .set(people.client.authorization)
          .send({
            name: 'Filiala Neacordată',
            legalForm: 'srl',
            naceCodes: ['10.71'],
            sites: [{ name: 'Brutăria', locality: 'Bălți', countryCode: 'MD' }],
          })
          .expect(201)
      ).body,
    ).id;

    report.granted = await openReportOn(entity.granted);
    report.withheld = await openReportOn(entity.withheld);

    // The grant's last day falls at the category's first lead time, counted on Chișinău's calendar as the night counts.
    lastDay = calendarDaysAfter({ date: calendarDateIn({ instant: new Date(), timezone: CHISINAU }), days: 14 });
    await http().post('/api/v1/advisor/clients').set(people.firm.authorization).send({ email: EMAILS.client }).expect(202);
    relationshipId = objectsOf<{ id: string; clientOrganizationId: string }>(
      (await http().get('/api/v1/advisor/clients').set(people.firm.authorization).expect(200)).body,
    ).find((row) => row.clientOrganizationId === clientId)!.id;
    await http()
      .post(`/api/v1/advisor-access/${relationshipId}/grant`)
      .set(people.client.authorization)
      .send({ entityIds: [entity.granted], expiresOn: { date: lastDay, timezone: CHISINAU } })
      .expect(200);
    for (const person of [people.editor, people.viewer]) {
      await http()
        .put(`/api/v1/advisor/staff/${person.accountId}/clients`)
        .set(people.firm.authorization)
        .send({ clientOrganizationIds: [clientId] })
        .expect(200);
    }
  }, 240_000);

  afterAll(async () => {
    await deleteRelationshipChangesOf({ owner, organizationIds: organizations });
    await owner?.query(
      `DELETE FROM audit.outbox_event WHERE event_type = $1 AND organization_id = ANY($2::uuid[])`,
      [NOTIFICATION_RAISED, organizations],
    );
    for (const id of organizations) {
      await asOrganization(owner, id, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [id]));
    }
    await cleanupSignedInAccounts({ owner });
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    await app?.close();
    for (const source of [owner, worker, application]) if (source?.isInitialized) await source.destroy();
  });

  describe('a relationship’s changes, told to each side (121.1)', () => {
    it('announces the request and the grant, each on its act’s own transaction, under the client', async () => {
      expect((await changes()).map((row) => [row.organization_id, row.payload.notice])).toEqual([
        [clientId, RELATIONSHIP_NOTICE.REQUESTED],
        [clientId, RELATIONSHIP_NOTICE.GRANTED],
      ]);
      expect((await changeOf(RELATIONSHIP_NOTICE.GRANTED)).payload).toMatchObject({
        firmOrganizationId: firmId,
        clientOrganizationId: clientId,
        expiresOn: { date: lastDay, timezone: CHISINAU },
        daysRemaining: 0,
      });
    });

    it('tells the client’s administrators of the request, in the client’s centre, naming the firm', async () => {
      await tell(await changeOf(RELATIONSHIP_NOTICE.REQUESTED));
      const requested = await raisedFor(RELATIONSHIP_NOTICE.REQUESTED);
      expect(requested).toHaveLength(1);
      const [notice] = requested;
      expect(notice.organization_id).toBe(clientId);
      expect(notice.payload).toMatchObject({
        recipientUserIds: [people.client.accountId],
        deepLink: `/organization/users/advisors?panel=review&relationship=${relationshipId}`,
        params: {
          side: RELATIONSHIP_NOTICE_SIDE.CLIENT,
          firmName: 'Consult Notițe SRL',
          clientName: 'Brutăria Notițe Avizate SRL',
        },
      });
    });

    it('tells the firm’s administrator alone of the grant, in the firm’s centre, with its last day', async () => {
      await tell(await changeOf(RELATIONSHIP_NOTICE.GRANTED));
      const notices = await raisedFor(RELATIONSHIP_NOTICE.GRANTED);
      expect(notices).toHaveLength(1);
      expect(notices[0].organization_id).toBe(firmId);
      expect(notices[0].payload).toMatchObject({
        recipientUserIds: [people.firm.accountId],
        deepLink: '/clients',
        params: { side: RELATIONSHIP_NOTICE_SIDE.FIRM, hasLastDay: 'yes', lastDay: { calendarDate: lastDay } },
      });
    });

    it('raises a redelivered job under the subject it raised before, so FR-167 folds it into the notice it opened', async () => {
      await tell(await changeOf(RELATIONSHIP_NOTICE.GRANTED));
      const notices = await raisedFor(RELATIONSHIP_NOTICE.GRANTED);
      expect(notices).toHaveLength(2);
      expect(new Set(notices.map((row) => row.payload.subjectRef))).toEqual(
        new Set([`advisor-relationship/${relationshipId}/granted/${(await changeOf(RELATIONSHIP_NOTICE.GRANTED)).idempotency_key}`]),
      );
    });

    it('announces a grant at its lead time once, however often the night runs, and tells both sides', async () => {
      await night().execute({ asOf: new Date() });
      await night().execute({ asOf: new Date() });

      const expiring = await changeOf(RELATIONSHIP_NOTICE.EXPIRING);
      expect(expiring.idempotency_key).toBe(`${RELATIONSHIP_CHANGED}/${relationshipId}/expiring/${lastDay}/14`);
      expect(expiring.payload).toMatchObject({ daysRemaining: 14 });

      await tell(expiring);
      const told = await raisedFor(RELATIONSHIP_NOTICE.EXPIRING);
      expect(told.map((row) => [row.organization_id, row.payload.recipientUserIds]).sort()).toEqual(
        [
          [clientId, [people.client.accountId]],
          [firmId, [people.firm.accountId]],
        ].sort(),
      );
      expect(told.every((row) => (row.payload.params as { daysRemaining: number }).daysRemaining === 14)).toBe(true);
    });

    it('announces an expiry with its move, once however often the night runs, and tells both sides', async () => {
      // Backdated as the client, since the firm's side may not move a last day (task 283): the grant's long past. Put
      // back afterwards for 121.2.
      const setLastDay = (state: string, date: string) =>
        asOrganization(owner, clientId, (run) =>
          run(
            `UPDATE core.org_relationship
                SET state = $2, state_changed_at = CASE WHEN state = $2 THEN state_changed_at ELSE now() END, expires_on = $3
              WHERE id = $1`,
            [relationshipId, state, date],
          ),
        );
      await setLastDay('active', '2020-01-01');
      try {
        // The night reads every organization's grants, so its counts are not this suite's; the outbox row is.
        await night().execute({ asOf: new Date() });
        await night().execute({ asOf: new Date() });

        const expired = await changeOf(RELATIONSHIP_NOTICE.EXPIRED);
        expect(expired.idempotency_key).toBe(`${RELATIONSHIP_CHANGED}/${relationshipId}/expired`);
        await tell(expired);
        expect((await raisedFor(RELATIONSHIP_NOTICE.EXPIRED)).map((row) => row.organization_id).sort()).toEqual(
          [clientId, firmId].sort(),
        );
      } finally {
        await setLastDay('active', lastDay);
      }
    });
  });

  describe('a client’s report notices reach the firm’s people with edit access (121.2)', () => {
    it('reaches the client’s administrator, the firm’s administrator and its editor in scope, for a granted entity', async () => {
      expect(await editorsOf(entity.granted)).toEqual(
        [people.client.accountId, people.firm.accountId, people.editor.accountId].sort(),
      );
    });

    it('reaches none of the firm’s people for an entity the grant leaves out', async () => {
      expect(await editorsOf(entity.withheld)).toEqual([people.client.accountId]);
    });

    it('reaches the same people with a report-update notice, judged by the entities of the reports it names', async () => {
      const reportEditors = (reportIds: string[]) =>
        new WorkerTenantWork(worker).inOrganization({ organizationId: clientId }, () =>
          new ReportUpdateAudienceRepository().editors({ reportIds }),
        );
      expect(await reportEditors([report.granted])).toEqual(
        [people.client.accountId, people.firm.accountId, people.editor.accountId].sort(),
      );
      expect(await reportEditors([report.withheld])).toEqual([people.client.accountId]);
    });

    /**
     * The two policies' three states, as task 51.2's directory policies are asserted: the worker reads the firm's
     * memberships and staff scope across tenants only while nothing is bound; bound to the client it reads none of the
     * firm's; and the request tier's role gains nothing.
     */
    it('admits the firm’s people and scope to the worker only while no organization is bound', async () => {
      const count = (rows: unknown) => (rows as { count: number }[])[0].count;
      for (const table of ['identity.membership', 'core.advisor_staff_scope']) {
        const theirs = `SELECT count(*)::int AS count FROM ${table} WHERE organization_id = $1`;
        expect(count(await worker.query(theirs, [firmId]))).toBe(table === 'identity.membership' ? 4 : 2);
        expect(count(await asOrganization(worker, clientId, (run) => run(theirs, [firmId])))).toBe(0);
        expect(count(await application.query(theirs, [firmId]))).toBe(0);
      }
      // A firm's staff, never a company's own: the client relates to no firm as its firm.
      expect(
        count(await worker.query(`SELECT count(*)::int AS count FROM identity.membership WHERE organization_id = $1`, [clientId])),
      ).toBe(0);
    });

    /**
     * The night's policy admits no other move. Bound to an organization the worker acts as that tenant, under the
     * tenant's own update policy, which is `TENANT_WORK`'s ordinary shape and not this policy's to refuse.
     */
    it('lets the unbound worker move a relationship to expired and nowhere else', async () => {
      await expect(
        worker.query(`UPDATE core.org_relationship SET state = 'revoked' WHERE id = $1`, [relationshipId]),
      ).rejects.toThrow(/row-level security/);
    });

    it('reaches nobody through a relationship the client has revoked', async () => {
      await http().post(`/api/v1/advisor-access/${relationshipId}/revoke`).set(people.client.authorization).expect(200);
      expect(await editorsOf(entity.granted)).toEqual([people.client.accountId]);
    });
  });
});
