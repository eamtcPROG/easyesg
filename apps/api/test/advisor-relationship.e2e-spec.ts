import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { RelationshipExpiryDirectoryRepository } from '../src/infrastructure/persistence/core/relationship-expiry-directory.repository';
import { ExpireRelationships } from '../src/modules/core/advisor/use-cases/expire-relationships.use-case';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import {
  asOrganization,
  connectAs,
  deleteRelationshipChangesOf,
  ENDING,
  MOVED_NOW,
  refusedByPolicy,
  rolledBack,
  type SeveralSides,
} from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 116 end to end: the advisor organization (116.1, 116.4), the relationship's request, grant, decline, revocation
 * and ending (116.2, 116.3, 116.7, 116.8), a staff member's client scope (116.6) and the night's expiry (116.3) —
 * through the routes, as `esg_app`, with each table's row security in force. The firm and the client read **one row**
 * (§12.5.6's task-116 row (1)), so every act below is judged by the side the bound organization is.
 */

const EMAILS = {
  firm: 'firm@advisor-relationship.test',
  colleague: 'colleague@advisor-relationship.test',
  client: 'client@advisor-relationship.test',
  second: 'second@advisor-relationship.test',
};

interface Problem {
  type?: string;
  limit?: number;
}

interface Relationship {
  id: string;
  clientOrganizationId: string;
  clientName: string | null;
  state: string;
  entityScope: string[];
  expiresOn: { date: string; timezone: string } | null;
  declineReason: string | null;
}

describe('the advisor relationship (task 116)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  let firm: SignedInAccount;
  let colleague: SignedInAccount;
  let client: SignedInAccount;
  let second: SignedInAccount;
  const organizations: string[] = [];
  let firmId: string;
  let clientId: string;
  let secondId: string;
  let clientEntityId: string;

  const http = () => request(app.getHttpServer());

  const found = async (actor: SignedInAccount, body: Record<string, unknown>): Promise<string> => {
    const created = await http().post('/api/v1/organizations').set(actor.authorization).send(body).expect(201);
    const id = (created.body as { object: { id: string } }).object.id;
    organizations.push(id);
    return id;
  };

  const relationshipsOf = (organizationId: string) =>
    asOrganization(owner, organizationId, (run) =>
      run(
        `SELECT id, state, client_name, requested_by FROM core.org_relationship
          WHERE organization_id = $1 ORDER BY created_at`,
        [organizationId],
      ),
    ) as Promise<{ id: string; state: string; client_name: string | null; requested_by: string | null }[]>;

  const listClients = async (): Promise<Relationship[]> =>
    ((await http().get('/api/v1/advisor/clients').set(firm.authorization).expect(200)).body as {
      objects: Relationship[];
    }).objects;

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-advisor-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-advisor-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-advisor-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    firm = await signInFreshAccount({ server, worker, email: EMAILS.firm });
    colleague = await signInFreshAccount({ server, worker, email: EMAILS.colleague });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });
    second = await signInFreshAccount({ server, worker, email: EMAILS.second });
  }, 180_000);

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
    if (application?.isInitialized) await application.destroy();
  });

  describe('the organization records its type (116.4, 116.1)', () => {
    it('founds an advisor firm with no reporting entity, its founder its administrator', async () => {
      firmId = await found(firm, { name: 'Consultanță Verde SRL', countryCode: 'MD', type: 'advisor' });
      const read = await http().get('/api/v1/organization').set(firm.authorization).expect(200);
      expect((read.body as { object: { type: string } }).object.type).toBe('advisor');

      const entities = await asOrganization(owner, firmId, (run) =>
        run(`SELECT id FROM core.reporting_entity WHERE organization_id = $1`, [firmId]),
      );
      expect(entities).toEqual([]);
    });

    it('stores an omitted type as a direct SME, founded with its first entity', async () => {
      clientId = await found(client, { name: 'Brutăria Lina SRL', countryCode: 'MD' });
      const read = await http().get('/api/v1/organization').set(client.authorization).expect(200);
      expect((read.body as { object: { type: string } }).object.type).toBe('direct_sme');

      const entities = (await http().get('/api/v1/entities').set(client.authorization).expect(200)).body as {
        objects: { id: string }[];
      };
      expect(entities.objects).toHaveLength(1);
      clientEntityId = entities.objects[0].id;
    });

    it('refuses a type the vocabulary does not register', async () => {
      const refused = await http()
        .post('/api/v1/organizations')
        .set(colleague.authorization)
        .send({ name: 'Licențiat SRL', countryCode: 'MD', type: 'licensee' })
        .expect(400);
      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/validation-failed`);
    });

    it('refuses a null type rather than reading it as the default', async () => {
      const refused = await http()
        .post('/api/v1/organizations')
        .set(colleague.authorization)
        .send({ name: 'Tipul Nul SRL', countryCode: 'MD', type: null })
        .expect(400);
      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/validation-failed`);
    });

    it('refuses the firm a reporting entity and a period of its own', async () => {
      const entity = await http()
        .post('/api/v1/entities')
        .set(firm.authorization)
        .send({
          name: 'Consultanță Verde',
          legalForm: 'srl',
          naceCodes: ['69.20'],
          sites: [{ name: 'Birou', locality: 'Chișinău', countryCode: 'MD' }],
        })
        .expect(409);
      expect((entity.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/organization-holds-no-reports`);

      const period = await http()
        .post('/api/v1/periods')
        .set(firm.authorization)
        .send({
          reportingEntityId: clientEntityId,
          fiscalYear: 2026,
          periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinau' },
          periodEnd: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
        })
        .expect(409);
      expect((period.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/organization-holds-no-reports`);
    });
  });

  describe('a request, by the client’s administrator’s address (116.7)', () => {
    it('creates a pending relationship naming the client, requested by the firm’s administrator', async () => {
      await http().post('/api/v1/advisor/clients').set(firm.authorization).send({ email: EMAILS.client }).expect(202);

      expect(await relationshipsOf(firmId)).toEqual([
        { id: expect.any(String) as string, state: 'pending', client_name: 'Brutăria Lina SRL', requested_by: firm.accountId },
      ]);
      expect(await listClients()).toEqual([
        expect.objectContaining({ clientOrganizationId: clientId, clientName: 'Brutăria Lina SRL', state: 'pending' }),
      ]);
    });

    it('answers an address that names nothing exactly as one that matched, and creates nothing', async () => {
      const response = await http()
        .post('/api/v1/advisor/clients')
        .set(firm.authorization)
        .send({ email: 'nobody@advisor-relationship.test' })
        .expect(202);
      expect(response.body).toEqual({});
      expect(await relationshipsOf(firmId)).toHaveLength(1);
    });

    it('refuses a second request while the first is open', async () => {
      const refused = await http()
        .post('/api/v1/advisor/clients')
        .set(firm.authorization)
        .send({ email: EMAILS.client })
        .expect(409);
      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/conflict`);
    });

    it('refuses an organization that is not an advisor, as the wrong actor', async () => {
      await http().post('/api/v1/advisor/clients').set(client.authorization).send({ email: EMAILS.firm }).expect(403);
      await http().get('/api/v1/advisor/clients').set(client.authorization).expect(403);
    });

    it('lets the client see nothing of the firm’s other rows, and the firm nothing of the client’s record', async () => {
      // A pending relationship confers no read (FR-192 behaviour 3): the client's record is still not the firm's.
      const rows = await asOrganization(owner, firmId, (run) =>
        run(`SELECT id FROM core.organization WHERE id = $1`, [clientId]),
      );
      expect(rows).toEqual([]);
    });
  });

  describe('the client’s answer (116.3)', () => {
    let relationshipId: string;

    beforeAll(async () => {
      relationshipId = (await listClients())[0].id;
    });

    it('refuses the firm answering its own request', async () => {
      await http()
        .post(`/api/v1/advisor-access/${relationshipId}/grant`)
        .set(firm.authorization)
        .send({ entityIds: [], expiresOn: null })
        .expect(403);
    });

    it('refuses a last day before today, and an entity the client does not hold', async () => {
      const early = await http()
        .post(`/api/v1/advisor-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ entityIds: [], expiresOn: { date: '2020-01-01', timezone: 'Europe/Chisinau' } })
        .expect(400);
      expect((early.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/validation-failed`);

      await http()
        .post(`/api/v1/advisor-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ entityIds: ['00000000-0000-0000-0000-0000000000ff'], expiresOn: null })
        .expect(400);
    });

    it('refuses a grant that leaves the last day out, granting nothing — no end is said with null (task 285)', async () => {
      const refused = await http()
        .post(`/api/v1/advisor-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ entityIds: [clientEntityId] })
        .expect(400);
      expect((refused.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/validation-failed`);
      expect((await listClients()).find((entry) => entry.id === relationshipId)?.state).toBe('pending');
    });

    it('grants over the chosen entity and last day', async () => {
      const granted = await http()
        .post(`/api/v1/advisor-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ entityIds: [clientEntityId], expiresOn: { date: '2099-12-31', timezone: 'Europe/Chisinau' } })
        .expect(200);
      expect((granted.body as { object: Relationship }).object).toMatchObject({
        state: 'active',
        entityScope: [clientEntityId],
        expiresOn: { date: '2099-12-31', timezone: 'Europe/Chisinau' },
        clientName: 'Brutăria Lina SRL',
      });
    });

    it('refuses a second answer to a request already granted', async () => {
      await http()
        .post(`/api/v1/advisor-access/${relationshipId}/decline`)
        .set(client.authorization)
        .send({ reason: 'Too late.' })
        .expect(409);
    });

    /** One statement over the granted relationship, as `esg_app` bound to a side. */
    const move = (organizationId: string, assignment: string) =>
      rolledBack(application, async ({ bind, run }) => {
        await bind({ organizationId });
        return run(`UPDATE core.org_relationship SET ${assignment} WHERE id = $1`, [relationshipId]);
      });

    /** The firm asks the client again, its engagement ended first so the open-relationship key has nothing to say. */
    const askAgain = async (
      { bind, run }: SeveralSides,
      written: Record<string, string> = {},
    ): Promise<string> => {
      await bind({ organizationId: firmId });
      await run(`UPDATE core.org_relationship SET ${ENDING} WHERE id = $1`, [relationshipId]);
      const columns = ['organization_id', 'related_organization_id', 'kind', 'organization_type', ...Object.keys(written)];
      const values = ['$1', '$2', `'peer'`, `'advisor'`, ...Object.values(written)];
      const [asked] = (await run(
        `INSERT INTO core.org_relationship (${columns.join(', ')}) VALUES (${values.join(', ')}) RETURNING id`,
        [firmId, clientId],
      )) as { id: string }[];
      return asked.id;
    };

    describe('what the database lets the client’s side change (task 282)', () => {
      it('admits every column its grant, its change of one, its decline and its revocation write', async () => {
        await expect(
          move(
            clientId,
            `state = 'revoked', state_changed_at = now(), updated_at = now(), entity_scope = '{}', client_name = 'Lina',
             expires_on = '2098-12-31', expires_on_tz = 'Europe/Bucharest', decline_reason = 'Nu mai lucrăm împreună.'`,
          ),
        ).resolves.toEqual([[], 1]);
      });

      // Each is a row every other check of the table admits, so what refuses it is the guard.
      it.each([
        ['which side it is on', `organization_id = related_organization_id, related_organization_id = organization_id`],
        ['its kind', `kind = 'parent'`],
        ['the type it is of', `organization_type = 'monitor'`],
        ['when it was asked', `created_at = created_at - interval '2 days'`],
        ['who asked', `requested_by = NULL`],
        ['its identity', `id = gen_random_uuid()`],
        ['an address it was never sent to', `invited_email = 'nimeni@advisor-relationship.test', invited_name_key = 'nimeni'`],
      ])('refuses the client changing %s', async (_what, assignment) => {
        await expect(move(clientId, assignment)).rejects.toMatchObject({
          code: '42501',
          message: 'the client of a relationship changes its own answer alone',
        });
      });
    });

    describe('what the database lets the firm’s side write (task 283)', () => {
      const refusedByGuard = {
        code: '42501',
        message: 'the owner of a relationship ends it and changes nothing else of it',
      };

      it('admits its ending of an active engagement', async () => {
        await expect(move(firmId, ENDING)).resolves.toEqual([[], 1]);
      });

      // Each is a row every other check of the table admits, so what refuses it is the guard.
      it.each([
        ['widening what it was granted', `entity_scope = entity_scope || gen_random_uuid()`],
        ['putting its last day back', `expires_on = expires_on + 365`],
        ['lifting its last day', `expires_on = NULL, expires_on_tz = NULL`],
        ['the name the client answered by', `client_name = 'Alt Nume SRL'`],
        ['when it asked', `created_at = created_at - interval '2 days'`],
        ['who asked', `requested_by = NULL`],
        ['its kind', `kind = 'parent'`],
        ['the type it is of', `organization_type = 'monitor'`],
      ])('refuses the firm writing %s, alone and as it ends', async (_what, assignment) => {
        await expect(move(firmId, assignment)).rejects.toMatchObject(refusedByGuard);
        await expect(move(firmId, `${ENDING}, ${assignment}`)).rejects.toMatchObject(refusedByGuard);
      });

      it.each([
        ['a revocation, which is the client’s', `state = 'revoked', ${MOVED_NOW}`],
        ['an expiry, which is the night’s', `state = 'expired', ${MOVED_NOW}`],
      ])('refuses the firm writing %s', async (_what, assignment) => {
        await expect(move(firmId, assignment)).rejects.toMatchObject(refusedByGuard);
      });

      it('refuses the firm pointing its grant at another company', async () => {
        await expect(
          rolledBack(application, async ({ bind, run }) => {
            const elsewhere = randomUUID();
            await bind({ organizationId: elsewhere });
            await run(`INSERT INTO core.organization (id, name, country_code, type) VALUES ($1, 'Moara SRL', 'MD', 'direct_sme')`, [
              elsewhere,
            ]);
            await bind({ organizationId: firmId });
            return run(`UPDATE core.org_relationship SET related_organization_id = $2 WHERE id = $1`, [
              relationshipId,
              elsewhere,
            ]);
          }),
        ).rejects.toMatchObject(refusedByGuard);
      });

      it('admits its request, and the request’s withdrawal', async () => {
        await expect(
          rolledBack(application, async (sides) => {
            const asked = await askAgain(sides);
            return sides.run(`UPDATE core.org_relationship SET ${ENDING} WHERE id = $1`, [asked]);
          }),
        ).resolves.toEqual([[], 1]);
      });

      it.each([
        ['granting its own request', `state = 'active', ${MOVED_NOW}`],
        ['declining its own request', `state = 'declined', ${MOVED_NOW}`],
        ['choosing entities before the client answers', `entity_scope = ARRAY[gen_random_uuid()]`],
      ])('refuses the firm %s', async (_what, assignment) => {
        await expect(
          rolledBack(application, async (sides) => {
            const asked = await askAgain(sides);
            return sides.run(`UPDATE core.org_relationship SET ${assignment} WHERE id = $1`, [asked]);
          }),
        ).rejects.toMatchObject(refusedByGuard);
      });

      it('refuses the firm ending what is closed already, so a decline stays a decline', async () => {
        await expect(
          rolledBack(application, async (sides) => {
            const asked = await askAgain(sides);
            await sides.bind({ organizationId: clientId });
            await sides.run(`UPDATE core.org_relationship SET state = 'declined', ${MOVED_NOW} WHERE id = $1`, [asked]);
            await sides.bind({ organizationId: firmId });
            return sides.run(`UPDATE core.org_relationship SET ${ENDING} WHERE id = $1`, [asked]);
          }),
        ).rejects.toMatchObject(refusedByGuard);
      });

      it.each<[string, Record<string, string>]>([
        ['already granted', { state: `'active'` }],
        ['already closed', { state: `'ended'` }],
        ['with entities chosen', { entity_scope: 'ARRAY[gen_random_uuid()]' }],
        ['with a last day', { expires_on: `'2098-12-31'`, expires_on_tz: `'Europe/Chisinau'` }],
        ['with a decline’s reason', { decline_reason: `'Nu.'` }],
      ])('refuses a relationship the firm writes %s', async (_what, written) => {
        await expect(rolledBack(application, (sides) => askAgain(sides, written))).rejects.toMatchObject(
          refusedByPolicy('org_relationship'),
        );
      });
    });

    describe('when the database lets either side say a state moved (task 284)', () => {
      const refusedByDate = {
        code: '42501',
        message: 'the state of a relationship is dated when it moves, and only then',
      };
      const ANOTHER_DAY = `state_changed_at = now() - interval '2 days', updated_at = now()`;
      /** The client's answer to the firm's request, asked in the same transaction. */
      const answer = (assignment: string) =>
        rolledBack(application, async (sides) => {
          const asked = await askAgain(sides);
          await sides.bind({ organizationId: clientId });
          return sides.run(`UPDATE core.org_relationship SET ${assignment} WHERE id = $1`, [asked]);
        });

      it('admits the client’s change of its grant, which keeps the date it was granted', async () => {
        await expect(move(clientId, `entity_scope = '{}', updated_at = now()`)).resolves.toEqual([[], 1]);
      });

      it.each([
        ['grant', `state = 'active', ${MOVED_NOW}`],
        ['decline', `state = 'declined', ${MOVED_NOW}`],
      ])('admits the client’s %s, dated as it is made', async (_what, assignment) => {
        await expect(answer(assignment)).resolves.toEqual([[], 1]);
      });

      // What each side may write, but for the date.
      it.each<[string, () => string, string]>([
        ['an ending that keeps the date of the grant', () => firmId, `state = 'ended', updated_at = now()`],
        ['an ending dated another day', () => firmId, `state = 'ended', ${ANOTHER_DAY}`],
        ['a revocation that keeps the date of the grant', () => clientId, `state = 'revoked', updated_at = now()`],
        ['a revocation dated another day', () => clientId, `state = 'revoked', ${ANOTHER_DAY}`],
        ['a change of the grant that dates it again', () => clientId, `entity_scope = '{}', ${MOVED_NOW}`],
        ['a change of the grant that dates it another day', () => clientId, `entity_scope = '{}', ${ANOTHER_DAY}`],
      ])('refuses %s', async (_what, side, assignment) => {
        await expect(move(side(), assignment)).rejects.toMatchObject(refusedByDate);
      });

      it.each([
        ['a grant', `state = 'active', ${ANOTHER_DAY}`],
        ['a decline', `state = 'declined', ${ANOTHER_DAY}`],
      ])('refuses %s dated another day', async (_what, assignment) => {
        await expect(answer(assignment)).rejects.toMatchObject(refusedByDate);
      });
    });
  });

  describe('a staff member’s client scope (116.6)', () => {
    beforeAll(async () => {
      await asOrganization(owner, firmId, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          colleague.accountId,
          firmId,
          MEMBERSHIP_ROLE.EDITOR,
        ]),
      );
    });

    it('names no client until the administrator sets one', async () => {
      const read = await http().get(`/api/v1/advisor/staff/${colleague.accountId}/clients`).set(firm.authorization).expect(200);
      expect((read.body as { object: { clientOrganizationIds: string[] } }).object.clientOrganizationIds).toEqual([]);
    });

    it('sets an open client, attributed in the change trail, and is read back as set', async () => {
      await http()
        .put(`/api/v1/advisor/staff/${colleague.accountId}/clients`)
        .set(firm.authorization)
        .send({ clientOrganizationIds: [clientId] })
        .expect(200);
      const read = await http().get(`/api/v1/advisor/staff/${colleague.accountId}/clients`).set(firm.authorization).expect(200);
      expect((read.body as { object: { clientOrganizationIds: string[] } }).object.clientOrganizationIds).toEqual([clientId]);
      const all = await http().get('/api/v1/advisor/staff').set(firm.authorization).expect(200);
      expect((all.body as { objects: unknown[] }).objects).toEqual([
        { accountId: colleague.accountId, clientOrganizationIds: [clientId] },
      ]);

      const trail = await asOrganization(owner, firmId, (run) =>
        run(
          `SELECT DISTINCT actor_id FROM core.field_change WHERE table_name = 'core.advisor_staff_scope' AND organization_id = $1`,
          [firmId],
        ),
      );
      expect(trail).toEqual([{ actor_id: firm.accountId }]);
    });

    it('refuses a client with no open relationship, and a scope on the administrator', async () => {
      await http()
        .put(`/api/v1/advisor/staff/${colleague.accountId}/clients`)
        .set(firm.authorization)
        .send({ clientOrganizationIds: ['00000000-0000-0000-0000-0000000000fe'] })
        .expect(400);
      await http()
        .put(`/api/v1/advisor/staff/${firm.accountId}/clients`)
        .set(firm.authorization)
        .send({ clientOrganizationIds: [] })
        .expect(409);
    });
  });

  describe('revocation, the throttle and the ending (116.3, 116.7, 116.8)', () => {
    it('lets the client revoke, after which a new request is throttled for the day', async () => {
      const [{ id }] = await listClients();
      await http().post(`/api/v1/advisor-access/${id}/revoke`).set(client.authorization).expect(200);
      expect(await listClients()).toEqual([]);

      const throttled = await http()
        .post('/api/v1/advisor/clients')
        .set(firm.authorization)
        .send({ email: EMAILS.client })
        .expect(429);
      expect((throttled.body as Problem).type).toBe(`${PROBLEM_BASE_URI}/rate-limited`);
    });

    it('lets the firm withdraw a pending request, and never the client end it', async () => {
      secondId = await found(second, { name: 'Moara Veche SRL', countryCode: 'MD' });
      await http().post('/api/v1/advisor/clients').set(firm.authorization).send({ email: EMAILS.second }).expect(202);
      const [pending] = await listClients();
      expect(pending.clientOrganizationId).toBe(secondId);

      await http().post(`/api/v1/advisor/clients/${pending.id}/end`).set(second.authorization).expect(403);
      const ended = await http().post(`/api/v1/advisor/clients/${pending.id}/end`).set(firm.authorization).expect(200);
      expect((ended.body as { object: Relationship }).object.state).toBe('ended');
    });

    it('keeps every closed relationship as a record', async () => {
      expect((await relationshipsOf(firmId)).map((row) => row.state)).toEqual(['revoked', 'ended']);
    });
  });

  describe('the night’s expiry, on the worker (116.3)', () => {
    it('expires an active grant past its last day, unbound, and nothing else', async () => {
      const [revoked, ended] = await relationshipsOf(firmId);
      // Backdated as each client, since the state and the last day are the client's to write: a grant long past its day,
      // and one closed already.
      await asOrganization(owner, clientId, (run) =>
        run(
          `UPDATE core.org_relationship SET state = 'active', ${MOVED_NOW}, expires_on = '2020-01-01', expires_on_tz = 'Europe/Chisinau'
            WHERE id = $1`,
          [revoked.id],
        ),
      );
      await asOrganization(owner, secondId, (run) =>
        run(`UPDATE core.org_relationship SET expires_on = '2020-01-01', expires_on_tz = 'Europe/Chisinau' WHERE id = $1`, [
          ended.id,
        ]),
      );

      const expire = new ExpireRelationships(new RelationshipExpiryDirectoryRepository(worker), {
        repeatIntervalDays: () => null,
        leadTimesDays: () => [14, 1],
      });
      const night = await expire.execute({ asOf: new Date() });
      expect(night.expired).toBeGreaterThanOrEqual(1);
      expect((await relationshipsOf(firmId)).map((row) => row.state)).toEqual(['expired', 'ended']);
    });

    it('is refused by the database any move but active to expired', async () => {
      const [, ended] = await relationshipsOf(firmId);
      const moved = await new RelationshipExpiryDirectoryRepository(worker).expire([
        {
          id: ended.id,
          organizationType: 'advisor',
          firmOrganizationId: firmId,
          clientOrganizationId: firmId,
          expiresOn: { date: '2020-01-01', timezone: 'Europe/Chisinau' },
        },
      ]);
      expect(moved).toBe(0);
      await expect(
        worker.query(`UPDATE core.org_relationship SET state = 'active' WHERE id = $1`, [ended.id]),
      ).resolves.toEqual([[], 0]);
    });
  });
});
