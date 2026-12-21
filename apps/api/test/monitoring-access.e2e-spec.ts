import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { RelationshipExpiryDirectoryRepository } from '../src/infrastructure/persistence/core/relationship-expiry-directory.repository';
import { configureHttpApp } from '../src/main.http';
import { ExpireRelationships } from '../src/modules/core/advisor/use-cases/expire-relationships.use-case';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { MONITORING_NOTICE } from '../src/contracts/monitoring-notice';
import { MONITORING_CHANGED, MONITOR_SHARED_COPY_STALE } from '../src/modules/core/monitor/constants/monitor.constants';
import { asOrganization, connectAs, deleteMonitorEventsOf } from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 246.1 end to end: the client's half of a monitoring relationship — the grant read-only with a last day, the
 * decline with its reason, the revocation and the night's expiry (FR-218, FR-219) — the region's read with the monitor's
 * side read inside the monitor (FR-220 behaviour 1, 2), and the record of openings (behaviour 3). Through the routes, as
 * `esg_app`, with each table's row security in force.
 *
 * **The record of openings is written by task 248's entry**, and no runtime role may insert into it yet, so the cases
 * here write it as the owner with `FORCE` lifted inside the writing transaction — DDL, which is one reason this suite
 * runs alone. Its rows cannot be deleted, by the owner either (append-only); they name organizations this suite
 * creates and deletes, so no other run reads them.
 */

const EMAILS = {
  monitor: 'monitor@monitoring-access.test',
  officer: 'officer@monitoring-access.test',
  limited: 'limited@monitoring-access.test',
  second: 'second@monitoring-access.test',
  client: 'client@monitoring-access.test',
  editor: 'editor@monitoring-access.test',
  stranger: 'stranger@monitoring-access.test',
};

const CHISINAU = 'Europe/Chisinau';
const CLIENT_NAME = 'Livada de Aur SRL';

interface Problem {
  type?: string;
}

interface Person {
  displayName: string;
  email: string;
}

interface Entry {
  id: string;
  monitorOrganizationId: string;
  state: string;
  expiresOn: { date: string; timezone: string } | null;
  declineReason: string | null;
  monitorName: string;
  requester: Person | null;
  openers: Person[];
}

interface Opening {
  id: string;
  openedAt: number;
  monitorName: string;
  officer: Person | null;
  reportId: string;
  report: { entityName: string; fiscalYear: number } | null;
}

describe('the client’s half of a monitoring relationship (task 246.1)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;

  let monitor: SignedInAccount;
  let officer: SignedInAccount;
  let limited: SignedInAccount;
  let second: SignedInAccount;
  let client: SignedInAccount;
  let editor: SignedInAccount;
  let stranger: SignedInAccount;
  const organizations: string[] = [];
  let monitorId: string;
  let secondId: string;
  let clientId: string;
  let reportId: string;
  let strangerId: string;

  const http = () => request(app.getHttpServer());
  const problemOf = (body: unknown) => (body as Problem).type;

  const found = async (actor: SignedInAccount, body: Record<string, unknown>): Promise<string> => {
    const created = await http().post('/api/v1/organizations').set(actor.authorization).send(body).expect(201);
    const id = (created.body as { object: { id: string } }).object.id;
    organizations.push(id);
    return id;
  };

  const region = async (): Promise<Entry[]> =>
    ((await http().get('/api/v1/monitoring-access').set(client.authorization).expect(200)).body as { objects: Entry[] })
      .objects;

  const ask = async (actor: SignedInAccount): Promise<string> => {
    await http()
      .post('/api/v1/monitor/clients')
      .set(actor.authorization)
      .send({ name: CLIENT_NAME, email: EMAILS.client })
      .expect(201);
    const entries = await region();
    const asked = entries.find((entry) => entry.state === 'pending' && entry.monitorOrganizationId === (actor === monitor ? monitorId : secondId));
    if (asked === undefined) throw new Error('the request did not reach the client');
    return asked.id;
  };

  /** Today in Chișinău, and a day either side, as calendar dates. */
  const day = (offsetDays: number): string => {
    const date = new Date(Date.now() + offsetDays * 86_400_000);
    return new Intl.DateTimeFormat('en-CA', { timeZone: CHISINAU }).format(date);
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-monitoring-access-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-monitoring-access-worker');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    monitor = await signInFreshAccount({ server, worker, email: EMAILS.monitor });
    officer = await signInFreshAccount({ server, worker, email: EMAILS.officer });
    limited = await signInFreshAccount({ server, worker, email: EMAILS.limited });
    second = await signInFreshAccount({ server, worker, email: EMAILS.second });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    stranger = await signInFreshAccount({ server, worker, email: EMAILS.stranger });

    monitorId = await found(monitor, { name: 'Banca Verde SA', countryCode: 'MD', type: 'monitor' });
    secondId = await found(second, { name: 'Agro Credit SA', countryCode: 'MD', type: 'monitor' });
    const opened = await openReport({ server, administrator: client, name: CLIENT_NAME, fiscalYear: 2026 });
    clientId = opened.organizationId;
    reportId = opened.reportId;
    organizations.push(clientId);
    strangerId = await found(stranger, { name: 'Moara Veche SRL', countryCode: 'MD' });

    await asOrganization(owner, monitorId, async (run) => {
      for (const account of [officer, limited]) {
        await run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          account.accountId,
          monitorId,
          MEMBERSHIP_ROLE.VIEWER,
        ]);
      }
      // Limited to no client at all, so never among those able to open this one.
      await run(`INSERT INTO core.monitor_officer_limit (organization_id, account_id, client_organization_ids) VALUES ($1, $2, '{}')`, [
        monitorId,
        limited.accountId,
      ]);
    });
    await asOrganization(owner, clientId, (run) =>
      run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
        editor.accountId,
        clientId,
        MEMBERSHIP_ROLE.EDITOR,
      ]),
    );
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
  });

  describe('a request and its grant (FR-218)', () => {
    let relationshipId: string;

    beforeAll(async () => {
      relationshipId = await ask(monitor);
    });

    it('lists the waiting request with the monitor’s name and who asked, and nobody able to open yet', async () => {
      const [entry] = await region();
      expect(entry).toMatchObject({
        id: relationshipId,
        state: 'pending',
        monitorName: 'Banca Verde SA',
        requester: { email: EMAILS.monitor },
        openers: [],
        expiresOn: null,
      });
    });

    it('is the Organization Administrator’s alone (AC-5)', async () => {
      await http().get('/api/v1/monitoring-access').set(editor.authorization).expect(403);
      await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(editor.authorization)
        .send({ expiresOn: null })
        .expect(403);
    });

    it('refuses the monitor granting its own request (D-17)', async () => {
      const refused = await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(monitor.authorization)
        .send({ expiresOn: null })
        .expect(403);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
    });

    it('is unknown to an organization that is no side of it', async () => {
      await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(stranger.authorization)
        .send({ expiresOn: null })
        .expect(404);
    });

    it('refuses a last day before today, granting nothing', async () => {
      const refused = await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ expiresOn: { date: day(-2), timezone: CHISINAU } })
        .expect(400);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/validation-failed`);
      expect((await region())[0].state).toBe('pending');
    });

    it('refuses a grant that leaves the last day out, granting nothing — no end is said with null (task 285)', async () => {
      const refused = await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({})
        .expect(400);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/validation-failed`);
      expect((await region())[0].state).toBe('pending');
    });

    it('grants read-only access with its last day and no entity (AC-1, AC-2)', async () => {
      const lastDay = { date: day(30), timezone: CHISINAU };
      const granted = await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ expiresOn: lastDay })
        .expect(200);
      expect((granted.body as { object: Entry }).object).toMatchObject({ state: 'active', expiresOn: lastDay });

      const [row] = await asOrganization(owner, clientId, (run) =>
        run(`SELECT entity_scope, client_name FROM core.org_relationship WHERE id = $1`, [relationshipId]),
      ) as { entity_scope: string[]; client_name: string }[];
      expect(row).toEqual({ entity_scope: [], client_name: CLIENT_NAME });

      const roster = (await http().get('/api/v1/monitor/clients').set(monitor.authorization).expect(200)).body as {
        objects: { id: string; state: string; expiresOn: unknown }[];
      };
      expect(roster.objects.find((entry) => entry.id === relationshipId)).toMatchObject({ state: 'active', expiresOn: lastDay });
    });

    it('names the officers able to open: the administrator and an officer with no limit, not one limited elsewhere', async () => {
      const [entry] = await region();
      expect(entry.openers.map((person) => person.email).sort()).toEqual([EMAILS.monitor, EMAILS.officer].sort());
    });

    it('refuses a second grant of the same request (409)', async () => {
      const refused = await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ expiresOn: null })
        .expect(409);
      expect(problemOf(refused.body)).toBe(`${PROBLEM_BASE_URI}/conflict`);
    });
  });

  describe('a decline (FR-218 behaviour 7)', () => {
    it('records the decline with its reason, kept and listed (AC-3)', async () => {
      const relationshipId = await ask(second);
      await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/decline`)
        .set(client.authorization)
        .send({ reason: '  We bank elsewhere.  ' })
        .expect(200);
      const declined = (await region()).find((entry) => entry.id === relationshipId);
      expect(declined).toMatchObject({ state: 'declined', declineReason: 'We bank elsewhere.', monitorName: 'Agro Credit SA' });
    });

    it('lists pending, then active, then declined', async () => {
      expect((await region()).map((entry) => entry.state)).toEqual(['active', 'declined']);
    });
  });

  describe('the revocation (FR-219)', () => {
    it('revokes active access, which leaves the region and reads revoked to the monitor (AC-1; FR-220 AC-3)', async () => {
      const [active] = await region();
      await http().post(`/api/v1/monitoring-access/${active.id}/revoke`).set(client.authorization).expect(200);
      expect((await region()).map((entry) => entry.state)).toEqual(['declined']);
      const roster = (await http().get('/api/v1/monitor/clients').set(monitor.authorization).expect(200)).body as {
        objects: { id: string; state: string }[];
      };
      expect(roster.objects.find((entry) => entry.id === active.id)?.state).toBe('revoked');
    });

    it('refuses revoking what is no longer active (409)', async () => {
      const [row] = await asOrganization(owner, clientId, (run) =>
        run(`SELECT id FROM core.org_relationship WHERE related_organization_id = $1 AND state = 'revoked'`, [clientId]),
      ) as { id: string }[];
      await http().post(`/api/v1/monitoring-access/${row.id}/revoke`).set(client.authorization).expect(409);
    });
  });

  describe('the expiry (FR-219 behaviour 5)', () => {
    /** As the owner, with `FORCE` lifted inside the transaction that writes — an unbound write meets no policy. */
    const rewindRequests = async (): Promise<void> => {
      await owner.transaction(async (manager) => {
        await manager.query(`ALTER TABLE core.org_relationship NO FORCE ROW LEVEL SECURITY`);
        await manager.query(
          `UPDATE core.org_relationship SET created_at = created_at - interval '48 hours' WHERE organization_id = $1`,
          [monitorId],
        );
        await manager.query(`ALTER TABLE core.org_relationship FORCE ROW LEVEL SECURITY`);
      });
    };

    it('is the night’s, with no human act, and announced as FR-228’s notice (AC-4; task 251.1)', async () => {
      // The monitor may ask again: the throttle's day is measured from its latest request, so start it a day back. When a
      // request was made is neither side's to move (tasks 282, 283), so the owner writes it bound to nobody.
      await rewindRequests();
      const relationshipId = await ask(monitor);
      await http()
        .post(`/api/v1/monitoring-access/${relationshipId}/grant`)
        .set(client.authorization)
        .send({ expiresOn: { date: day(0), timezone: CHISINAU } })
        .expect(200);
      // Its last day moved into the past as the owner, which no route allows.
      await asOrganization(owner, clientId, (run) =>
        run(`UPDATE core.org_relationship SET expires_on = $2::date WHERE id = $1`, [relationshipId, day(-3)]),
      );
      expect((await region()).find((entry) => entry.id === relationshipId)).toBeUndefined();

      await new ExpireRelationships(new RelationshipExpiryDirectoryRepository(worker), {
        repeatIntervalDays: () => null,
        leadTimesDays: () => [14, 1],
      }).execute({ asOf: new Date() });

      const [row] = await asOrganization(owner, clientId, (run) =>
        run(`SELECT state FROM core.org_relationship WHERE id = $1`, [relationshipId]),
      ) as { state: string }[];
      expect(row.state).toBe('expired');
      // FR-228's events (task 251.1): the request, the grant and the expiry, each on its own transaction beside the shared
      // copy's stale mark, which removes what the expiry ended (task 249). No expiring notice is written: a last day already
      // past is told by the expiry alone, the lead times before it (FR-219 behaviour 6) being `ExpireRelationships`' spec's.
      const written = await owner.query<{ event_type: string; notice: string | null }[]>(
        `SELECT event_type, payload->>'notice' AS notice FROM audit.outbox_event
          WHERE payload::text LIKE '%' || $1 || '%' ORDER BY event_type, payload->>'notice'`,
        [relationshipId],
      );
      expect(written).toEqual([
        { event_type: MONITORING_CHANGED, notice: MONITORING_NOTICE.ACCESS_REQUESTED },
        { event_type: MONITORING_CHANGED, notice: MONITORING_NOTICE.EXPIRED },
        { event_type: MONITORING_CHANGED, notice: MONITORING_NOTICE.GRANTED },
        { event_type: MONITOR_SHARED_COPY_STALE, notice: null },
        { event_type: MONITOR_SHARED_COPY_STALE, notice: null },
      ]);
    });
  });

  describe('the record of openings (FR-220 behaviour 3)', () => {
    /** As the owner, with `FORCE` lifted on the parent inside the transaction that writes — no insert policy exists. */
    const insertOpening = async (input: {
      organizationId: string;
      officerAccountId: string;
      reportId: string;
      at: string;
      monitorName: string;
      /** The one this suite's client granted, unless another is named. */
      monitorOrganizationId?: string;
    }): Promise<void> => {
      const runner = owner.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      try {
        await runner.query(`ALTER TABLE audit.monitor_report_opening NO FORCE ROW LEVEL SECURITY`);
        await runner.query(
          `INSERT INTO audit.monitor_report_opening
             (occurred_at, organization_id, monitor_organization_id, monitor_name, officer_account_id, report_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [input.at, input.organizationId, input.monitorOrganizationId ?? monitorId, input.monitorName, input.officerAccountId, input.reportId],
        );
        await runner.query(`ALTER TABLE audit.monitor_report_opening FORCE ROW LEVEL SECURITY`);
        await runner.commitTransaction();
      } catch (error) {
        await runner.rollbackTransaction();
        throw error;
      } finally {
        await runner.release();
      }
    };

    beforeAll(async () => {
      await insertOpening({ organizationId: clientId, officerAccountId: officer.accountId, reportId, at: '2026-11-02T09:00:00Z', monitorName: 'Banca Verde SA' });
      await insertOpening({
        organizationId: clientId,
        officerAccountId: '00000000-0000-0000-0000-00000000dead',
        reportId: '00000000-0000-0000-0000-00000000beef',
        at: '2026-11-03T09:00:00Z',
        monitorName: 'Banca Verde SA',
      });
      await insertOpening({ organizationId: strangerId, officerAccountId: officer.accountId, reportId, at: '2026-11-04T09:00:00Z', monitorName: 'Banca Verde SA' });
    });

    it('lists the client’s openings alone, newest first, each officer and report named (AC-2)', async () => {
      const page = (await http().get('/api/v1/monitoring-access/openings').set(client.authorization).expect(200)).body as {
        objects: Opening[];
        total: number;
      };
      expect(page.total).toBe(2);
      expect(page.objects.map((opening) => [opening.monitorName, opening.officer?.email ?? null, opening.report])).toEqual([
        ['Banca Verde SA', null, null],
        ['Banca Verde SA', EMAILS.officer, { entityName: CLIENT_NAME, fiscalYear: 2026 }],
      ]);
      expect(page.objects[1].openedAt).toBe(Date.parse('2026-11-02T09:00:00Z'));
    });

    it('reads a page at a time', async () => {
      const page = (await http()
        .get('/api/v1/monitoring-access/openings?page=2&onpage=1')
        .set(client.authorization)
        .expect(200)).body as { objects: Opening[]; total: number; totalpages: number };
      expect(page).toMatchObject({ total: 2, totalpages: 2 });
      expect(page.objects.map((opening) => opening.reportId)).toEqual([reportId]);
    });

    it('reads one monitoring organization’s openings alone, counted as well as listed (task 289)', async () => {
      const another = '00000000-0000-4000-8000-00000000c0de';
      await insertOpening({
        organizationId: clientId,
        officerAccountId: officer.accountId,
        reportId,
        at: '2026-11-05T09:00:00Z',
        monitorName: 'Magazinele Unite SA',
        monitorOrganizationId: another,
      });
      const openingsOf = async (query: string) =>
        (await http().get(`/api/v1/monitoring-access/openings${query}`).set(client.authorization).expect(200)).body as {
          objects: Opening[];
          total: number;
        };

      expect((await openingsOf('')).total).toBe(3);
      const its = await openingsOf(`?monitorOrganizationId=${another}`);
      expect(its.total).toBe(1);
      expect(its.objects.map((opening) => opening.monitorName)).toEqual(['Magazinele Unite SA']);
      expect((await openingsOf(`?monitorOrganizationId=${monitorId}`)).total).toBe(2);
      // Another organization's id reads nothing rather than somebody else's record.
      expect((await openingsOf(`?monitorOrganizationId=${strangerId}`)).total).toBe(0);
      await http()
        .get('/api/v1/monitoring-access/openings?monitorOrganizationId=nope')
        .set(client.authorization)
        .expect(400);
    });

    it('is the Organization Administrator’s alone', async () => {
      await http().get('/api/v1/monitoring-access/openings').set(editor.authorization).expect(403);
    });

    it('cannot be altered or erased by the application, and is written only as its policy admits', async () => {
      const [privileges] = await owner.query<{ insert: boolean; update: boolean; delete: boolean }[]>(
        `SELECT has_table_privilege('esg_app', 'audit.monitor_report_opening', 'INSERT') AS insert,
                has_table_privilege('esg_app', 'audit.monitor_report_opening', 'UPDATE') AS update,
                has_table_privilege('esg_app', 'audit.monitor_report_opening', 'DELETE') AS delete`,
      );
      // Since task 248 the entry inserts — its policy admits only the bound client's named report, the bound officer and
      // an active relationship, which `monitor-entry.e2e-spec.ts` proves; nothing may change or remove a row.
      expect(privileges).toEqual({ insert: true, update: false, delete: false });
      // Under FORCE the owner meets no DELETE policy and removes nothing quietly; lifted, the trigger is what refuses.
      const runner = owner.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      try {
        await runner.query(`ALTER TABLE audit.monitor_report_opening NO FORCE ROW LEVEL SECURITY`);
        await expect(
          runner.query(`DELETE FROM audit.monitor_report_opening WHERE organization_id = $1`, [clientId]),
        ).rejects.toThrow(/append-only/iu);
      } finally {
        await runner.rollbackTransaction();
        await runner.release();
      }
    });
  });
});
