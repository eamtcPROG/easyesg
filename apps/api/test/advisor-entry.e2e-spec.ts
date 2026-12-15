import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs, deleteRelationshipChangesOf } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 117 end to end: a firm's people entering a client through a relationship (117.1; FR-199, FR-191, FR-197) and the
 * grant's entities bounding what they reach there (117.3; FR-195) — through the routes, as `esg_app`, with the entity
 * dimension's policies in force. The judgement's every branch is `advisor-entry.spec.ts`'s; what is here is what only
 * the stack can say: the switch and the next request agree, the database withholds the entity the grant leaves out, a
 * closed relationship reaches the firm at its next request and every one after it until the person chooses again
 * (task 267 row (5)), and a change made inside a client names the advisor who made it.
 */

const EMAILS = {
  firm: 'firm@advisor-entry.test',
  staff: 'staff@advisor-entry.test',
  viewer: 'viewer@advisor-entry.test',
  outsider: 'outsider@advisor-entry.test',
  client: 'client@advisor-entry.test',
  other: 'other@advisor-entry.test',
};

const CHISINAU = 'Europe/Chisinau';

interface Problem {
  type?: string;
  standing?: string;
  organizationName?: string;
}

describe('entering a client through a relationship (task 117)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;

  let firm: SignedInAccount;
  let staff: SignedInAccount;
  let viewer: SignedInAccount;
  let outsider: SignedInAccount;
  let client: SignedInAccount;
  let other: SignedInAccount;
  const organizations: string[] = [];
  let firmId: string;
  let clientId: string;
  let otherId: string;
  let relationshipId: string;
  const entity = { granted: '', withheld: '' };
  const report = { granted: '', withheld: '' };

  const http = () => request(app.getHttpServer());
  const refused = (body: unknown, standing: string) =>
    expect(body as Problem).toMatchObject({ type: `${PROBLEM_BASE_URI}/advisor-access-refused`, standing });
  const activeOrganizationOf = async (actor: SignedInAccount): Promise<string | null> => {
    const rows = await owner.query<{ active_organization_id: string | null }[]>(
      `SELECT active_organization_id FROM identity.session WHERE account_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [actor.accountId],
    );
    return rows[0].active_organization_id;
  };
  const enter = (actor: SignedInAccount, organizationId: string) =>
    http().put('/api/v1/session/organization').set(actor.authorization).send({ organizationId });

  const found = async (actor: SignedInAccount, body: Record<string, unknown>): Promise<string> => {
    const created = await http().post('/api/v1/organizations').set(actor.authorization).send(body).expect(201);
    const id = (created.body as { object: { id: string } }).object.id;
    organizations.push(id);
    return id;
  };

  const openReportOn = async (entityId: string): Promise<string> => {
    const period = await http()
      .post('/api/v1/periods')
      .set(client.authorization)
      .send({
        reportingEntityId: entityId,
        fiscalYear: 2026,
        periodStart: { date: '2026-01-01', timezone: CHISINAU },
        periodEnd: { date: '2026-12-31', timezone: CHISINAU },
      })
      .expect(201);
    const periodId = (period.body as { object: { id: string } }).object.id;
    const created = await http()
      .post('/api/v1/reports')
      .set(client.authorization)
      .send({ reportingPeriodId: periodId })
      .expect(201);
    return (created.body as { object: { id: string } }).object.id;
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-advisor-entry-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-advisor-entry-worker');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    firm = await signInFreshAccount({ server, worker, email: EMAILS.firm });
    staff = await signInFreshAccount({ server, worker, email: EMAILS.staff });
    viewer = await signInFreshAccount({ server, worker, email: EMAILS.viewer });
    outsider = await signInFreshAccount({ server, worker, email: EMAILS.outsider });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });
    other = await signInFreshAccount({ server, worker, email: EMAILS.other });

    firmId = await found(firm, { name: 'Contabilitate Exactă SRL', countryCode: 'MD', type: 'advisor' });
    clientId = await found(client, { name: 'Livada Nordului SRL', countryCode: 'MD' });
    otherId = await found(other, { name: 'Moara de Sus SRL', countryCode: 'MD' });

    const entities = (await http().get('/api/v1/entities').set(client.authorization).expect(200)).body as {
      objects: { id: string }[];
    };
    entity.granted = entities.objects[0].id;
    const second = await http()
      .post('/api/v1/entities')
      .set(client.authorization)
      .send({
        name: 'Livada Sudului',
        legalForm: 'srl',
        naceCodes: ['01.24'],
        sites: [{ name: 'Livada', locality: 'Cahul', countryCode: 'MD' }],
      })
      .expect(201);
    entity.withheld = (second.body as { object: { id: string } }).object.id;
    report.granted = await openReportOn(entity.granted);
    report.withheld = await openReportOn(entity.withheld);

    for (const [person, role] of [
      [staff, MEMBERSHIP_ROLE.EDITOR],
      [viewer, MEMBERSHIP_ROLE.VIEWER],
      [outsider, MEMBERSHIP_ROLE.EDITOR],
    ] as const) {
      await asOrganization(owner, firmId, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          person.accountId,
          firmId,
          role,
        ]),
      );
    }

    await http().post('/api/v1/advisor/clients').set(firm.authorization).send({ email: EMAILS.client }).expect(202);
    await http().post('/api/v1/advisor/clients').set(firm.authorization).send({ email: EMAILS.other }).expect(202);
    const clients = (await http().get('/api/v1/advisor/clients').set(firm.authorization).expect(200)).body as {
      objects: { id: string; clientOrganizationId: string }[];
    };
    relationshipId = clients.objects.find((row) => row.clientOrganizationId === clientId)!.id;
    await http()
      .post(`/api/v1/advisor-access/${relationshipId}/grant`)
      .set(client.authorization)
      .send({ entityIds: [entity.granted], expiresOn: null })
      .expect(200);
    for (const person of [staff, viewer]) {
      await http()
        .put(`/api/v1/advisor/staff/${person.accountId}/clients`)
        .set(firm.authorization)
        .send({ clientOrganizationIds: [clientId] })
        .expect(200);
    }
  }, 240_000);

  afterAll(async () => {
    await deleteRelationshipChangesOf({ owner, organizationIds: organizations });
    for (const id of organizations) {
      await asOrganization(owner, id, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [id]));
    }
    await cleanupSignedInAccounts({ owner });
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    await app?.close();
    if (owner?.isInitialized) await owner.destroy();
    if (worker?.isInitialized) await worker.destroy();
  });

  describe('the firm’s administrator, bound by no staff scope (117.1)', () => {
    it('switches into the client, and the next request acts for it', async () => {
      await enter(firm, clientId).expect(204);
      expect(await activeOrganizationOf(firm)).toBe(clientId);
      const periods = (await http().get('/api/v1/periods').set(firm.authorization).expect(200)).body as {
        objects: { reportingEntityId: string }[];
      };
      expect(periods.objects.map((row) => row.reportingEntityId)).toEqual([entity.granted]);
    });

    it('reaches the granted entity and its report, and the database withholds the other (117.3)', async () => {
      const entities = (await http().get('/api/v1/entities').set(firm.authorization).expect(200)).body as {
        objects: { id: string }[];
      };
      expect(entities.objects.map((row) => row.id)).toEqual([entity.granted]);

      const reports = (await http().get('/api/v1/reports').set(firm.authorization).expect(200)).body as {
        objects: { id: string }[];
      };
      expect(reports.objects.map((row) => row.id)).toEqual([report.granted]);
      await http().get(`/api/v1/reports/${report.withheld}`).set(firm.authorization).expect(404);
      await http().get(`/api/v1/entities/${entity.withheld}`).set(firm.authorization).expect(404);
    });

    it('writes as an editor, the change named as theirs, filed under the entity and recorded with the firm', async () => {
      await http()
        .put(`/api/v1/reports/${report.granted}/values`)
        .set(firm.authorization)
        .send({ values: [{ elementKey: 'Turnover', valueNumeric: '840000', state: DISCLOSURE_STATE.OK }] })
        .expect(200);

      const trail = (await asOrganization(owner, clientId, (run) =>
        run(
          `SELECT DISTINCT actor_id, reporting_entity_id, acting_through FROM core.field_change
            WHERE organization_id = $1 AND table_name = 'core.report_disclosure_value'`,
          [clientId],
        ),
      )) as { actor_id: string; reporting_entity_id: string; acting_through: unknown }[];
      // Task 271: the firm the request entered through, by its name at the change.
      expect(trail).toEqual([
        {
          actor_id: firm.accountId,
          reporting_entity_id: entity.granted,
          acting_through: [{ organizationId: firmId, name: 'Contabilitate Exactă SRL' }],
        },
      ]);
    });

    it('refuses a write to the withheld entity’s report as though it were not there', async () => {
      await http()
        .put(`/api/v1/reports/${report.withheld}/values`)
        .set(firm.authorization)
        .send({ values: [{ elementKey: 'Turnover', valueNumeric: '1', state: DISCLOSURE_STATE.OK }] })
        .expect(404);
    });

    it('never holds the client’s administration (row (3))', async () => {
      const response = await http().get('/api/v1/members').set(firm.authorization).expect(403);
      expect((response.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
    });

    it('records no activity on a membership it does not hold', async () => {
      const rows = (await asOrganization(owner, firmId, (run) =>
        run(`SELECT last_active_at FROM identity.membership WHERE account_id = $1`, [firm.accountId]),
      )) as { last_active_at: Date | null }[];
      const before = rows[0].last_active_at;
      await http().get('/api/v1/reports').set(firm.authorization).expect(200);
      const after = (await asOrganization(owner, firmId, (run) =>
        run(`SELECT last_active_at FROM identity.membership WHERE account_id = $1`, [firm.accountId]),
      )) as { last_active_at: Date | null }[];
      expect(after[0].last_active_at).toEqual(before);
    });
  });

  describe('a staff member, as their scope and their role say (117.1; FR-191)', () => {
    it('enters a client their scope names, as the editor they are in the firm', async () => {
      await enter(staff, clientId).expect(204);
      await http()
        .put(`/api/v1/reports/${report.granted}/values`)
        .set(staff.authorization)
        .send({ values: [{ elementKey: 'Turnover', valueNumeric: '850000', state: DISCLOSURE_STATE.OK }] })
        .expect(200);
    });

    it('keeps a firm viewer a viewer inside the client', async () => {
      await enter(viewer, clientId).expect(204);
      await http().get(`/api/v1/reports/${report.granted}`).set(viewer.authorization).expect(200);
      const write = await http()
        .put(`/api/v1/reports/${report.granted}/values`)
        .set(viewer.authorization)
        .send({ values: [{ elementKey: 'Turnover', valueNumeric: '1', state: DISCLOSURE_STATE.OK }] })
        .expect(403);
      expect((write.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
    });

    it('refuses a member the scope does not name, and the session keeps the firm', async () => {
      const before = await activeOrganizationOf(outsider);
      const response = await enter(outsider, clientId).expect(403);
      refused(response.body, 'outside_staff_scope');
      expect(await activeOrganizationOf(outsider)).toBe(before);
      expect(before).not.toBe(clientId);
    });

    it('refuses a pending relationship, which confers nothing yet (FR-192)', async () => {
      const response = await enter(firm, otherId).expect(403);
      refused(response.body, 'pending');
    });

    it('answers a client no firm of theirs is related to as not found', async () => {
      await enter(staff, otherId).expect(403);
      await enter(client, firmId).expect(404);
    });
  });

  describe('a relationship closing under a session inside the client (117.1; FR-197, 182/143)', () => {
    it('refuses every request once the last day has passed, the session still naming the client', async () => {
      await enter(staff, clientId).expect(204);
      // Written as the client, since the firm's side may not move a last day (task 283).
      await asOrganization(owner, clientId, (run) =>
        run(`UPDATE core.org_relationship SET expires_on = '2020-01-01', expires_on_tz = $2 WHERE id = $1`, [
          relationshipId,
          CHISINAU,
        ]),
      );
      // Put back whatever the assertions say: the cases after this one enter the same client.
      try {
        const response = await http().get('/api/v1/reports').set(staff.authorization).expect(403);
        refused(response.body, 'expired');
        const again = await http().get('/api/v1/reports').set(staff.authorization).expect(403);
        refused(again.body, 'expired');
        expect(await activeOrganizationOf(staff)).toBe(clientId);
      } finally {
        await asOrganization(owner, clientId, (run) =>
          run(`UPDATE core.org_relationship SET expires_on = NULL, expires_on_tz = NULL WHERE id = $1`, [relationshipId]),
        );
      }
    });

    it('refuses the firm’s requests after the client revokes, naming the client, until the firm chooses again', async () => {
      await enter(firm, clientId).expect(204);
      await http().post(`/api/v1/advisor-access/${relationshipId}/revoke`).set(client.authorization).expect(200);

      const response = await http().get('/api/v1/reports').set(firm.authorization).expect(403);
      refused(response.body, 'revoked');
      expect((response.body as Problem).organizationName).toBe('Livada Nordului SRL');
      // A browser's poll spends nothing: the next request is told the same (task 267 row (5)).
      const again = await http().get('/api/v1/notifications/unread-count').set(firm.authorization).expect(403);
      refused(again.body, 'revoked');
      expect(await activeOrganizationOf(firm)).toBe(clientId);

      // S-37's list acts for no organization, so it answers — the client gone and nothing active.
      const memberships = await http().get('/api/v1/memberships').set(firm.authorization).expect(200);
      const rows = (memberships.body as { objects: { organizationId: string; active: boolean }[] }).objects;
      expect(rows.map((row) => [row.organizationId, row.active])).toEqual([[firmId, false]]);

      // Choosing the firm ends the refusal.
      await enter(firm, firmId).expect(204);
      await http().get('/api/v1/reports').set(firm.authorization).expect(200);
    });

    it('refuses a switch back in with the same standing', async () => {
      const response = await enter(firm, clientId).expect(403);
      refused(response.body, 'revoked');
    });

    it('names the firm on its people’s changes in the client’s history after the grant ends, never as removed (task 271)', async () => {
      await http()
        .put(`/api/v1/reports/${report.granted}/values`)
        .set(client.authorization)
        .send({ values: [{ elementKey: 'Turnover', valueNumeric: '860000', state: DISCLOSURE_STATE.OK }] })
        .expect(200);

      const history = await http()
        .get(`/api/v1/reports/${report.granted}/values/Turnover/history`)
        .set(client.authorization)
        .expect(200);
      const actors = (history.body as { objects: { actor: { accountId: string; removed: boolean; through: string[] } }[] })
        .objects.map(({ actor }) => [actor.accountId, actor.removed, actor.through]);
      expect(actors).toEqual([
        [client.accountId, false, []],
        [staff.accountId, false, ['Contabilitate Exactă SRL']],
        [firm.accountId, false, ['Contabilitate Exactă SRL']],
      ]);
    });
  });
});
