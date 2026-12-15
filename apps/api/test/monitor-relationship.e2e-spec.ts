import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import {
  asOrganization,
  connectAs,
  deleteMonitorEventsOf,
  ENDING,
  MOVED_NOW,
  refusedByPolicy,
  rolledBack,
} from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 245 end to end: the monitoring organization (245.1; FR-213), adding a client by its name and an administrator's
 * address with the request waiting where nothing matched (FR-215), the roster (FR-216), the ending (FR-217) and an
 * officer's limit (245.2; FR-214) — through the routes, as `esg_app`, with each table's row security in force. **The
 * binding is the row policy's** (§12.5.6's task-245 row (10)), so the company's founding and renaming are what bind a
 * waiting request here, not a fixture.
 */

const EMAILS = {
  monitor: 'monitor@monitor-relationship.test',
  officer: 'officer@monitor-relationship.test',
  client: 'client@monitor-relationship.test',
  waiting: 'waiting@monitor-relationship.test',
  renamed: 'renamed@monitor-relationship.test',
  baker: 'baker@monitor-relationship.test',
  colleague: 'colleague@monitor-relationship.test',
};

interface Problem {
  type?: string;
}

interface Relationship {
  id: string;
  clientOrganizationId: string | null;
  clientName: string;
  invitedEmail: string | null;
  state: string;
}

describe('the monitoring organization and its relationships (task 245)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  let monitor: SignedInAccount;
  let officer: SignedInAccount;
  let client: SignedInAccount;
  let waiting: SignedInAccount;
  let renamed: SignedInAccount;
  let baker: SignedInAccount;
  let colleague: SignedInAccount;
  const organizations: string[] = [];
  let monitorId: string;
  let clientId: string;

  const http = () => request(app.getHttpServer());

  const found = async (actor: SignedInAccount, body: Record<string, unknown>): Promise<string> => {
    const created = await http().post('/api/v1/organizations').set(actor.authorization).send(body).expect(201);
    const id = (created.body as { object: { id: string } }).object.id;
    organizations.push(id);
    return id;
  };

  /** The access requests announced to a company (task 251.1): each `monitor.monitoring_changed` row filed under it. */
  const announcedTo = async (organizationId: string): Promise<unknown[]> =>
    (
      await owner.query<{ payload: Record<string, unknown> }[]>(
        `SELECT payload FROM audit.outbox_event WHERE event_type = 'monitor.monitoring_changed' AND organization_id = $1`,
        [organizationId],
      )
    ).map((row) => row.payload);

  const roster = async (actor: SignedInAccount = monitor): Promise<Relationship[]> =>
    ((await http().get('/api/v1/monitor/clients').set(actor.authorization).expect(200)).body as {
      objects: Relationship[];
    }).objects;

  const add = (body: { name: string; email: string }) =>
    http().post('/api/v1/monitor/clients').set(monitor.authorization).set('Accept-Language', 'en').send(body);

  const problemOf = (body: unknown) => (body as Problem).type;

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-monitor-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-monitor-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-monitor-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    monitor = await signInFreshAccount({ server, worker, email: EMAILS.monitor });
    officer = await signInFreshAccount({ server, worker, email: EMAILS.officer });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });
    waiting = await signInFreshAccount({ server, worker, email: EMAILS.waiting });
    renamed = await signInFreshAccount({ server, worker, email: EMAILS.renamed });
    baker = await signInFreshAccount({ server, worker, email: EMAILS.baker });
    colleague = await signInFreshAccount({ server, worker, email: EMAILS.colleague });
  }, 180_000);

  afterAll(async () => {
    await deleteMonitorEventsOf({ owner, organizationIds: organizations });
    for (const id of organizations) {
      await asOrganization(owner, id, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [id]));
    }
    await cleanupSignedInAccounts({ owner });
    await owner?.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);
    await app?.close();
    if (owner?.isInitialized) await owner.destroy();
    if (worker?.isInitialized) await worker.destroy();
    if (application?.isInitialized) await application.destroy();
  });

  describe('the monitoring organization (245.1; FR-213)', () => {
    it('is founded with no reporting entity, its founder its administrator', async () => {
      monitorId = await found(monitor, { name: 'Banca Verde SA', countryCode: 'MD', type: 'monitor' });
      const read = await http().get('/api/v1/organization').set(monitor.authorization).expect(200);
      expect((read.body as { object: { type: string } }).object.type).toBe('monitor');

      const memberships = await asOrganization(owner, monitorId, (run) =>
        run(`SELECT account_id, role FROM identity.membership WHERE organization_id = $1`, [monitorId]),
      );
      expect(memberships).toEqual([{ account_id: monitor.accountId, role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR }]);
      const entities = await asOrganization(owner, monitorId, (run) =>
        run(`SELECT id FROM core.reporting_entity WHERE organization_id = $1`, [monitorId]),
      );
      expect(entities).toEqual([]);
    });

    it('holds no reporting entity of its own (409)', async () => {
      const refused = await http()
        .post('/api/v1/entities')
        .set(monitor.authorization)
        .send({ name: 'Banca Verde', legalForm: 'sa', naceCodes: ['64.19'], sites: [{ name: 'Sediu', locality: 'Chișinău', countryCode: 'MD' }] })
        .expect(409);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/organization-holds-no-reports`);
    });

    it('is no advisor firm — the advisor’s routes refuse it', async () => {
      await http().get('/api/v1/advisor/clients').set(monitor.authorization).expect(403);
    });
  });

  describe('adding a client (245.1; FR-215)', () => {
    beforeAll(async () => {
      clientId = await found(client, { name: 'Fabrica de Cașcaval SRL', countryCode: 'MD' });
    });

    it('reaches the company whose name, folded, and administrator’s address both match', async () => {
      const added = await add({ name: '  fabrica de  CASCAVAL srl ', email: EMAILS.client.toUpperCase() }).expect(201);
      expect((added.body as { object: { outcome: string } }).object.outcome).toBe('requested');

      expect(await roster()).toEqual([
        expect.objectContaining({
          clientOrganizationId: clientId,
          clientName: 'Fabrica de Cașcaval SRL',
          invitedEmail: null,
          state: 'pending',
        }),
      ]);
    });

    it('refuses a second request while the first is open (409)', async () => {
      const refused = await add({ name: 'Fabrica de Cașcaval SRL', email: EMAILS.client }).expect(409);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/conflict`);
    });

    it('confers nothing while pending — the monitor cannot enter the company', async () => {
      // Since task 248 the pending relationship is a path the entry judges, and refuses as pending (§12.5.6's task-248
      // row (c)); the read-only entry a granted relationship and a named report admit is `monitor-entry.e2e-spec.ts`'s.
      const refused = await http()
        .put('/api/v1/session/organization')
        .set(monitor.authorization)
        .send({ organizationId: clientId })
        .expect(403);
      expect(refused.body).toMatchObject({ type: `${PROBLEM_BASE_URI}/monitoring-access-refused`, standing: 'pending' });
    });

    it('leaves the company’s advisor region as it was — a monitor is no advisor firm', async () => {
      const access = await http().get('/api/v1/advisor-access').set(client.authorization).expect(200);
      expect((access.body as { objects: unknown[] }).objects).toEqual([]);
    });

    it('waits where nothing matches, inviting the address in the request’s language', async () => {
      const added = await add({ name: 'Lactate Ștefănești', email: EMAILS.waiting }).expect(201);
      expect((added.body as { object: { outcome: string } }).object.outcome).toBe('invited');

      const entry = (await roster()).find((relationship) => relationship.clientName === 'Lactate Ștefănești');
      expect(entry).toMatchObject({ clientOrganizationId: null, invitedEmail: EMAILS.waiting, state: 'pending' });

      const events = await owner.query<{ payload: Record<string, unknown> }[]>(
        `SELECT payload FROM audit.outbox_event WHERE event_type = 'monitor.client_invited' AND organization_id = $1`,
        [monitorId],
      );
      expect(events.map((event) => event.payload)).toEqual([
        expect.objectContaining({
          relationshipId: entry?.id,
          monitorName: 'Banca Verde SA',
          clientName: 'Lactate Ștefănești',
          email: EMAILS.waiting,
          locale: 'en',
        }),
      ]);
    });

    it('refuses a second waiting request to the same address, in any case (409)', async () => {
      await add({ name: 'Lactate Ștefănești', email: EMAILS.waiting.toUpperCase() }).expect(409);
    });

    it('binds the waiting request when the invited administrator founds the company under that name', async () => {
      const lactateId = await found(waiting, { name: 'LACTATE  Stefanesti', countryCode: 'MD' });

      const entry = (await roster()).find((relationship) => relationship.clientOrganizationId === lactateId);
      expect(entry).toMatchObject({ clientName: 'LACTATE  Stefanesti', invitedEmail: null, state: 'pending' });
      expect((await roster()).filter((relationship) => relationship.clientOrganizationId === null)).toEqual([]);
      // Told to the founder as an access request, on the founding's own transaction (task 251.1; FR-215 AC-3).
      expect(await announcedTo(lactateId)).toEqual([
        expect.objectContaining({ notice: 'access', relationshipId: entry?.id, monitorOrganizationId: monitorId }),
      ]);
    });

    it('binds a waiting request when a company the address administers is renamed to its name', async () => {
      const moaraId = await found(renamed, { name: 'Moara Veche SRL', countryCode: 'MD' });
      const added = await add({ name: 'Moara Nouă SRL', email: EMAILS.renamed }).expect(201);
      expect((added.body as { object: { outcome: string } }).object.outcome).toBe('invited');

      await http().patch('/api/v1/organization').set(renamed.authorization).send({ name: 'Moara Noua SRL' }).expect(200);

      const entry = (await roster()).find((relationship) => relationship.clientOrganizationId === moaraId);
      expect(entry).toMatchObject({ clientName: 'Moara Noua SRL', state: 'pending' });
      expect(await announcedTo(moaraId)).toEqual([
        expect.objectContaining({ notice: 'access', relationshipId: entry?.id, monitorOrganizationId: monitorId }),
      ]);
    });

    describe('what a waiting request does not bind to (task 270; §12.5.6’s task-245 row (2), (10))', () => {
      let bakeryId: string;

      /** The request still waiting as it was asked, and the company told nothing of it. */
      const stillWaits = async (clientName: string, email: string) => {
        expect((await roster()).find((relationship) => relationship.clientName === clientName)).toMatchObject({
          clientOrganizationId: null,
          invitedEmail: email,
          state: 'pending',
        });
        expect(await announcedTo(bakeryId)).toEqual([]);
      };
      const rename = (name: string) =>
        http().patch('/api/v1/organization').set(baker.authorization).send({ name }).expect(200);
      /** The colleague's standing in the bakery, as its administrator's acts would leave it. */
      const standing = (assignment: string) =>
        asOrganization(owner, bakeryId, (run) =>
          run(`UPDATE identity.membership SET ${assignment} WHERE account_id = $1 AND organization_id = $2`, [
            colleague.accountId,
            bakeryId,
          ]),
        );

      it('waits while the invited administrator’s company goes by another name, at its founding and a rename', async () => {
        await add({ name: 'Brutăria Nordică SRL', email: EMAILS.baker }).expect(201);

        bakeryId = await found(baker, { name: 'Brutăria Sudică SRL', countryCode: 'MD' });
        await stillWaits('Brutăria Nordică SRL', EMAILS.baker);

        await rename('Brutăria Estică SRL');
        await stillWaits('Brutăria Nordică SRL', EMAILS.baker);
      });

      it('waits while the invited address is no active administrator of the company of that name', async () => {
        await asOrganization(owner, bakeryId, (run) =>
          run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
            colleague.accountId,
            bakeryId,
            MEMBERSHIP_ROLE.EDITOR,
          ]),
        );
        await add({ name: 'Brutăria de Aur SRL', email: EMAILS.colleague }).expect(201);

        // An editor of the company that takes the name the request waits for.
        await rename('Brutaria de Aur SRL');
        await stillWaits('Brutăria de Aur SRL', EMAILS.colleague);

        // One who administered it and was removed. Each rename below folds to the same name.
        await standing(`role = '${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}', status = 'removed', removed_at = now()`);
        await rename('BRUTARIA de Aur SRL');
        await stillWaits('Brutăria de Aur SRL', EMAILS.colleague);

        // The same request binds once the address administers the company, so what held it back was the address.
        await standing(`status = 'active', removed_at = NULL`);
        await rename('Brutăria De Aur SRL');
        expect((await roster()).find((relationship) => relationship.clientOrganizationId === bakeryId)).toMatchObject({
          clientName: 'Brutăria De Aur SRL',
          invitedEmail: null,
          state: 'pending',
        });
      });

      /**
       * The binding's own statement, below the use case (task 282): the bakery is addressed by the request still
       * waiting for *Brutăria Nordică*, so the policy lets its transaction reach the row whatever its name is.
       */
      describe('what the database lets the binding change', () => {
        const bindWith = (assignment: string) =>
          rolledBack(application, async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            // What the monitor holds open with a company would refuse a second by its key, not by the guard or the policy.
            await run(
              `UPDATE core.org_relationship SET ${ENDING}
                WHERE related_organization_id IS NOT NULL AND state IN ('pending', 'active')`,
            );
            await bind({ organizationId: bakeryId });
            return run(
              `UPDATE core.org_relationship SET ${assignment} WHERE related_organization_id IS NULL AND invited_email = $1`,
              [EMAILS.baker],
            );
          });
        const binding = () =>
          `related_organization_id = '${bakeryId}', client_name = 'Brutăria de Aur', updated_at = now()`;

        it('admits the company written as the client, with its name', async () => {
          await expect(bindWith(binding())).resolves.toEqual([[], 1]);
        });

        it.each<[string, () => string]>([
          ['the company taking the request as its own', () => `organization_id = '${bakeryId}'`],
          ['the request handed to another organization', () => `${binding()}, organization_id = '${clientId}'`],
          ['a grant written as it binds', () => `${binding()}, state = 'active'`],
          ['a change of when it was asked', () => `${binding()}, created_at = created_at - interval '2 days'`],
          ['a change of the type it is of', () => `${binding()}, organization_type = 'advisor'`],
          ['a change of the address it was sent to', () => `${binding()}, invited_email = 'nimeni@monitor-relationship.test'`],
          ['a change of the name it waits for', () => `${binding()}, invited_name_key = 'nimeni'`],
          ['a change of who asked', () => `${binding()}, requested_by = NULL`],
          ['an expiry written as it binds', () => `${binding()}, expires_on = '2098-12-31', expires_on_tz = 'Europe/Chisinau'`],
        ])('refuses %s', async (_what, assignment) => {
          await expect(bindWith(assignment())).rejects.toMatchObject({
            code: '42501',
            message: 'a waiting request is bound to its company and nothing else of it changes',
          });
        });

        // The guard admits the column, so whom it names is the binding policy's to refuse: the bound company alone.
        it('refuses the request bound to a company other than the one binding it', async () => {
          await expect(
            bindWith(`related_organization_id = '${clientId}', client_name = 'Brutăria de Aur', updated_at = now()`),
          ).rejects.toMatchObject(refusedByPolicy('org_relationship'));
        });
      });

      /** The monitor's side of the same waiting row: withdrawing it is its one write (task 283). */
      describe('what the database lets the monitor change of a request still waiting', () => {
        const change = (assignment: string) =>
          rolledBack(application, async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            // What it already holds with a company would refuse a second by its key, not by the guard.
            await run(`UPDATE core.org_relationship SET ${ENDING} WHERE related_organization_id = $1 AND state IN ('pending', 'active')`, [
              clientId,
            ]);
            return run(
              `UPDATE core.org_relationship SET ${assignment} WHERE related_organization_id IS NULL AND invited_email = $1`,
              [EMAILS.baker],
            );
          });

        it('admits its withdrawal', async () => {
          await expect(change(ENDING)).resolves.toEqual([[], 1]);
        });

        it('refuses its withdrawal dated another day (task 284)', async () => {
          await expect(
            change(`state = 'ended', state_changed_at = now() - interval '2 days', updated_at = now()`),
          ).rejects.toMatchObject({ code: '42501', message: 'the state of a relationship is dated when it moves, and only then' });
        });

        it.each<[string, () => string]>([
          ['naming the company itself', () => `related_organization_id = '${clientId}', client_name = 'Brutăria de Aur'`],
          ['granting it', () => `state = 'active', ${MOVED_NOW}`],
          ['sending it to another address', () => `invited_email = 'nimeni@monitor-relationship.test'`],
          ['waiting for another name', () => `invited_name_key = 'nimeni'`],
        ])('refuses the monitor %s', async (_what, assignment) => {
          await expect(change(assignment())).rejects.toMatchObject({
            code: '42501',
            message: 'the owner of a relationship ends it and changes nothing else of it',
          });
        });
      });
    });

    it('refuses an organization that is not a monitor (403)', async () => {
      await http()
        .post('/api/v1/monitor/clients')
        .set(client.authorization)
        .send({ name: 'Banca Verde SA', email: EMAILS.monitor })
        .expect(403);
    });
  });

  describe('an officer and their limit (245.2; FR-214)', () => {
    beforeAll(async () => {
      await asOrganization(owner, monitorId, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          officer.accountId,
          monitorId,
          MEMBERSHIP_ROLE.VIEWER,
        ]),
      );
    });

    it('reads every client while no limit is set', async () => {
      expect((await roster(officer)).map((relationship) => relationship.id).sort()).toEqual(
        (await roster()).map((relationship) => relationship.id).sort(),
      );
    });

    it('adds no client and ends none — those are the Administrator’s (403)', async () => {
      await http()
        .post('/api/v1/monitor/clients')
        .set(officer.authorization)
        .send({ name: 'Fabrica de Cașcaval SRL', email: EMAILS.client })
        .expect(403);
      const [first] = await roster();
      await http().post(`/api/v1/monitor/clients/${first.id}/end`).set(officer.authorization).expect(403);
    });

    it('reads only the assigned clients once limited, as the Administrator reads it back', async () => {
      await http()
        .put(`/api/v1/monitor/officers/${officer.accountId}/clients`)
        .set(monitor.authorization)
        .send({ clientOrganizationIds: [clientId] })
        .expect(200);

      expect((await roster(officer)).map((relationship) => relationship.clientOrganizationId)).toEqual([clientId]);
      const limits = (await http().get('/api/v1/monitor/officers').set(monitor.authorization).expect(200)).body as {
        objects: { accountId: string; clientOrganizationIds: string[] | null }[];
      };
      expect(limits.objects).toEqual([{ accountId: officer.accountId, clientOrganizationIds: [clientId] }]);

      const trail = await asOrganization(owner, monitorId, (run) =>
        run(
          `SELECT DISTINCT actor_id FROM core.field_change WHERE table_name = 'core.monitor_officer_limit' AND organization_id = $1`,
          [monitorId],
        ),
      );
      expect(trail).toEqual([{ actor_id: monitor.accountId }]);
    });

    it('reads nothing with an empty limit, and everything again once it is lifted', async () => {
      const put = (clientOrganizationIds: string[] | null) =>
        http()
          .put(`/api/v1/monitor/officers/${officer.accountId}/clients`)
          .set(monitor.authorization)
          .send({ clientOrganizationIds })
          .expect(200);

      await put([]);
      expect(await roster(officer)).toEqual([]);

      await put(null);
      expect(await roster(officer)).toHaveLength((await roster()).length);
      const limits = (await http().get('/api/v1/monitor/officers').set(monitor.authorization).expect(200)).body as {
        objects: unknown[];
      };
      expect(limits.objects).toEqual([]);
    });

    it('refuses a limit on the Administrator (409), a client not open (400) and a stranger (404)', async () => {
      await http()
        .put(`/api/v1/monitor/officers/${monitor.accountId}/clients`)
        .set(monitor.authorization)
        .send({ clientOrganizationIds: [] })
        .expect(409);
      await http()
        .put(`/api/v1/monitor/officers/${officer.accountId}/clients`)
        .set(monitor.authorization)
        .send({ clientOrganizationIds: [monitorId] })
        .expect(400);
      await http()
        .put(`/api/v1/monitor/officers/${client.accountId}/clients`)
        .set(monitor.authorization)
        .send({ clientOrganizationIds: null })
        .expect(404);
    });
  });

  describe('ending a relationship (245.1; FR-217)', () => {
    it('ends an open relationship with no action by the company, and refuses to end it twice', async () => {
      const entry = (await roster()).find((relationship) => relationship.clientOrganizationId === clientId);
      const ended = await http().post(`/api/v1/monitor/clients/${entry?.id}/end`).set(monitor.authorization).expect(200);
      expect((ended.body as { object: { state: string } }).object.state).toBe('ended');

      await http().post(`/api/v1/monitor/clients/${entry?.id}/end`).set(monitor.authorization).expect(409);
    });

    it('throttles a new request to the same company within the window, whatever became of the last (429)', async () => {
      const refused = await add({ name: 'Fabrica de Cașcaval SRL', email: EMAILS.client }).expect(429);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/rate-limited`);
    });

    it('withdraws a waiting request', async () => {
      await add({ name: 'Livada Mare', email: 'orchard@monitor-relationship.test' }).expect(201);
      const entry = (await roster()).find((relationship) => relationship.clientName === 'Livada Mare');
      const ended = await http().post(`/api/v1/monitor/clients/${entry?.id}/end`).set(monitor.authorization).expect(200);
      expect((ended.body as { object: { state: string } }).object).toMatchObject({ state: 'ended', clientOrganizationId: null });
    });

    it('answers 404 for a relationship that is not the monitor’s', async () => {
      await http().post(`/api/v1/monitor/clients/${clientId}/end`).set(monitor.authorization).expect(404);
    });
  });

  describe('the day’s invitation cap (245.1; §12.5.6’s task-245 row (4))', () => {
    it('refuses an invitation past the day’s cap (429), creating nothing', async () => {
      const sent = await owner.query<{ sent: number }[]>(
        `SELECT count(*)::int AS sent FROM audit.outbox_event WHERE event_type = 'monitor.client_invited' AND organization_id = $1`,
        [monitorId],
      );
      await asOrganization(owner, monitorId, (run) =>
        run(
          `INSERT INTO core.org_relationship (organization_id, kind, organization_type, client_name, invited_email, invited_name_key)
           SELECT $1, 'peer', 'monitor', 'Cap ' || n, 'cap' || n || '@monitor-relationship.test', 'cap ' || n
             FROM generate_series(1, $2::int) AS n`,
          [monitorId, 20 - sent[0].sent],
        ),
      );

      const refused = await add({ name: 'Ultima SRL', email: 'last@monitor-relationship.test' }).expect(429);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/rate-limited`);
      expect((await roster()).some((relationship) => relationship.clientName === 'Ultima SRL')).toBe(false);
    });
  });
});
