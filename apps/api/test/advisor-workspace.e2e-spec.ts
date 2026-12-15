import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { readPart } from '@easyesg/xlsx-patch';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs, deleteRelationshipChangesOf, MOVED_NOW } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 118 end to end: the firm's workspace — S-40's roster (118.1), the clients a person may enter listed beside their
 * memberships (118.2), S-42's board (118.3) and its workbook (118.4) — through the routes, as `esg_app`, each client
 * read in its own scoped query under the entity dimension's policies. The use cases' every branch is their specs'; what
 * is here is what only the stack can say: the database withholds the entity a grant leaves out from the roster, the
 * board and the file alike, and no disclosure value reaches the workbook.
 */

const EMAILS = {
  firm: 'firm@advisor-workspace.test',
  staff: 'staff@advisor-workspace.test',
  client: 'client@advisor-workspace.test',
  quiet: 'quiet@advisor-workspace.test',
  waiting: 'waiting@advisor-workspace.test',
};

const CHISINAU = 'Europe/Chisinau';
/** A figure written into the granted entity's report — the value the workbook must never carry. */
const DISCLOSED_TURNOVER = '9876543';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const WORKBOOK_PARTS = [
  '[Content_Types].xml',
  '_rels/.rels',
  'xl/workbook.xml',
  'xl/_rels/workbook.xml.rels',
  'xl/worksheets/sheet1.xml',
];

interface RosterEntry {
  clientOrganizationId: string;
  state: string;
  entities: { id: string; name: string }[] | null;
  entityCount: number;
  plan: string | null;
}
interface BoardClient {
  clientOrganizationId: string;
  outcome: string;
  rows: { entityId: string; entityName: string; dueDate: unknown; daysRemaining: number | null; completionPercent: number | null; validation: string }[];
}
interface Membership {
  organizationId: string;
  organizationType: string | null;
  role: string;
  active: boolean;
  firms: { organizationId: string; organizationName: string }[];
}

/** A binary body, collected whole — supertest buffers only the types it knows as text. */
const binary = (response: request.Response, callback: (error: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  response.on('data', (chunk: Buffer) => chunks.push(chunk));
  response.on('end', () => callback(null, Buffer.concat(chunks)));
};

describe('the advisor workspace (task 118)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;

  let firm: SignedInAccount;
  let staff: SignedInAccount;
  let client: SignedInAccount;
  let quiet: SignedInAccount;
  let waiting: SignedInAccount;
  const organizations: string[] = [];
  let firmId: string;
  let clientId: string;
  let quietId: string;
  let waitingId: string;
  const entity = { granted: '', withheld: '' };
  let grantedReport: string;

  const http = () => request(app.getHttpServer());
  const objectsOf = <T>(body: unknown) => (body as { objects: T[] }).objects;
  const objectOf = <T>(body: unknown) => (body as { object: T }).object;

  const found = async (actor: SignedInAccount, body: Record<string, unknown>): Promise<string> => {
    const created = await http().post('/api/v1/organizations').set(actor.authorization).send(body).expect(201);
    const id = objectOf<{ id: string }>(created.body).id;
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
        dueDate: { date: '2027-04-30', timezone: CHISINAU },
      })
      .expect(201);
    const created = await http()
      .post('/api/v1/reports')
      .set(client.authorization)
      .send({ reportingPeriodId: objectOf<{ id: string }>(period.body).id })
      .expect(201);
    return objectOf<{ id: string }>(created.body).id;
  };

  const requestAndGrant = async (email: string, organizationId: string, entityIds: string[]): Promise<void> => {
    await http().post('/api/v1/advisor/clients').set(firm.authorization).send({ email }).expect(202);
    const clients = objectsOf<{ id: string; clientOrganizationId: string }>(
      (await http().get('/api/v1/advisor/clients').set(firm.authorization).expect(200)).body,
    );
    const relationshipId = clients.find((row) => row.clientOrganizationId === organizationId)!.id;
    const granter = email === EMAILS.client ? client : quiet;
    await http()
      .post(`/api/v1/advisor-access/${relationshipId}/grant`)
      .set(granter.authorization)
      .send({ entityIds, expiresOn: null })
      .expect(200);
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-advisor-workspace-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-advisor-workspace-worker');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    firm = await signInFreshAccount({ server, worker, email: EMAILS.firm });
    staff = await signInFreshAccount({ server, worker, email: EMAILS.staff });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });
    quiet = await signInFreshAccount({ server, worker, email: EMAILS.quiet });
    waiting = await signInFreshAccount({ server, worker, email: EMAILS.waiting });

    firmId = await found(firm, { name: 'Consult Workspace SRL', countryCode: 'MD', type: 'advisor' });
    clientId = await found(client, { name: 'Brutăria Workspace SRL', countryCode: 'MD' });
    quietId = await found(quiet, { name: 'Atelierul Liniștit SRL', countryCode: 'MD' });
    waitingId = await found(waiting, { name: 'Moara Așteptării SRL', countryCode: 'MD' });

    entity.granted = objectsOf<{ id: string }>((await http().get('/api/v1/entities').set(client.authorization).expect(200)).body)[0].id;
    const second = await http()
      .post('/api/v1/entities')
      .set(client.authorization)
      .send({
        name: 'Filiala Ascunsă',
        legalForm: 'srl',
        naceCodes: ['10.71'],
        sites: [{ name: 'Brutăria', locality: 'Bălți', countryCode: 'MD' }],
      })
      .expect(201);
    entity.withheld = objectOf<{ id: string }>(second.body).id;

    grantedReport = await openReportOn(entity.granted);
    await openReportOn(entity.withheld);
    await http()
      .put(`/api/v1/reports/${grantedReport}/values`)
      .set(client.authorization)
      .send({ values: [{ elementKey: 'Turnover', valueNumeric: DISCLOSED_TURNOVER, state: DISCLOSURE_STATE.OK }] })
      .expect(200);
    await http().post(`/api/v1/reports/${grantedReport}/validation/runs`).set(client.authorization).expect(201);

    await asOrganization(owner, firmId, (run) =>
      run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
        staff.accountId,
        firmId,
        MEMBERSHIP_ROLE.EDITOR,
      ]),
    );

    await requestAndGrant(EMAILS.client, clientId, [entity.granted]);
    await requestAndGrant(EMAILS.quiet, quietId, []);
    await http().post('/api/v1/advisor/clients').set(firm.authorization).send({ email: EMAILS.waiting }).expect(202);
    await http()
      .put(`/api/v1/advisor/staff/${staff.accountId}/clients`)
      .set(firm.authorization)
      .send({ clientOrganizationIds: [clientId] })
      .expect(200);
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

  describe('the roster (118.1)', () => {
    it('lists every relationship, naming the granted entities of an active one alone', async () => {
      const roster = objectOf<{ entries: RosterEntry[]; quota: { used: number; allowance?: number } }>(
        (await http().get('/api/v1/advisor/roster').set(firm.authorization).expect(200)).body,
      );
      const byClient = new Map(roster.entries.map((entry) => [entry.clientOrganizationId, entry]));

      expect(byClient.get(clientId)).toMatchObject({
        state: 'active',
        entities: [{ id: entity.granted }],
        entityCount: 1,
        plan: null,
      });
      expect(byClient.get(quietId)).toMatchObject({ state: 'active', entities: [], entityCount: 0 });
      expect(byClient.get(waitingId)).toMatchObject({ state: 'pending', entities: null, plan: null });
      expect(roster.quota).toEqual({ used: 3 });
    });

    it('names a revoked client’s scope by its count alone', async () => {
      const relationship = (await asOrganization(owner, firmId, (run) =>
        run(`SELECT id FROM core.org_relationship WHERE related_organization_id = $1`, [quietId]),
      )) as { id: string }[];
      // Written as the client: a revocation is the client's, and the firm's side is refused one (task 283).
      await asOrganization(owner, quietId, (run) =>
        run(`UPDATE core.org_relationship SET state = 'revoked', ${MOVED_NOW} WHERE id = $1`, [relationship[0].id]),
      );
      try {
        const roster = objectOf<{ entries: RosterEntry[] }>(
          (await http().get('/api/v1/advisor/roster').set(firm.authorization).expect(200)).body,
        );
        expect(roster.entries.find((entry) => entry.clientOrganizationId === quietId)).toMatchObject({
          state: 'revoked',
          entities: null,
        });
      } finally {
        await asOrganization(owner, quietId, (run) =>
          run(`UPDATE core.org_relationship SET state = 'active', ${MOVED_NOW} WHERE id = $1`, [relationship[0].id]),
        );
      }
    });

    it('is the Advisor Administrator’s alone', async () => {
      for (const path of ['/api/v1/advisor/roster', '/api/v1/advisor/board', '/api/v1/advisor/board/export']) {
        const response = await http().get(path).set(staff.authorization).expect(403);
        expect((response.body as { type?: string }).type).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
      }
    });

    it('refuses a company that is no firm', async () => {
      const response = await http().get('/api/v1/advisor/roster').set(client.authorization).expect(403);
      expect((response.body as { type?: string }).type).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
    });
  });

  describe('the clients beside the memberships (118.2)', () => {
    it('lists the firm’s administrator every client they may enter, through the firm', async () => {
      const memberships = objectsOf<Membership>((await http().get('/api/v1/memberships').set(firm.authorization).expect(200)).body);
      expect(memberships.map((row) => [row.organizationId, row.organizationType, row.role])).toEqual([
        [firmId, 'advisor', MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
        [quietId, null, MEMBERSHIP_ROLE.EDITOR],
        [clientId, null, MEMBERSHIP_ROLE.EDITOR],
      ]);
      expect(memberships[1].firms).toEqual([{ organizationId: firmId, organizationName: 'Consult Workspace SRL' }]);
    });

    it('cuts a staff member’s list to their scope, and marks the client they are inside', async () => {
      await http().put('/api/v1/session/organization').set(staff.authorization).send({ organizationId: clientId }).expect(204);
      const memberships = objectsOf<Membership>((await http().get('/api/v1/memberships').set(staff.authorization).expect(200)).body);
      expect(memberships.map((row) => [row.organizationId, row.role, row.active])).toEqual([
        [firmId, MEMBERSHIP_ROLE.EDITOR, false],
        [clientId, MEMBERSHIP_ROLE.EDITOR, true],
      ]);
      await http().put('/api/v1/session/organization').set(staff.authorization).send({ organizationId: firmId }).expect(204);
    });

    it('lists a company’s own people their memberships alone', async () => {
      const memberships = objectsOf<Membership>((await http().get('/api/v1/memberships').set(client.authorization).expect(200)).body);
      expect(memberships.map((row) => [row.organizationId, row.firms])).toEqual([[clientId, []]]);
    });
  });

  describe('the board (118.3)', () => {
    it('reads each active client’s open periods of its granted entities only', async () => {
      const board = objectsOf<BoardClient>((await http().get('/api/v1/advisor/board').set(firm.authorization).expect(200)).body);
      expect(board.map((row) => row.clientOrganizationId).sort()).toEqual([clientId, quietId].sort());

      const granted = board.find((row) => row.clientOrganizationId === clientId)!;
      expect(granted.outcome).toBe('read');
      expect(granted.rows.map((row) => row.entityId)).toEqual([entity.granted]);
      expect(granted.rows[0]).toMatchObject({ dueDate: { date: '2027-04-30', timezone: CHISINAU } });
      expect(granted.rows[0].completionPercent).toEqual(expect.any(Number));
      expect(granted.rows[0].daysRemaining).toEqual(expect.any(Number));
    });

    it('lists an active client whose grant covers nothing with no rows', async () => {
      const board = objectsOf<BoardClient>((await http().get('/api/v1/advisor/board').set(firm.authorization).expect(200)).body);
      expect(board.find((row) => row.clientOrganizationId === quietId)).toMatchObject({ outcome: 'read', rows: [] });
    });

    it('reads one client alone for a retry, and nothing of a client still waiting', async () => {
      const one = objectsOf<BoardClient>(
        (await http().get(`/api/v1/advisor/board?client=${clientId}`).set(firm.authorization).expect(200)).body,
      );
      expect(one.map((row) => row.clientOrganizationId)).toEqual([clientId]);
      const none = objectsOf<BoardClient>(
        (await http().get(`/api/v1/advisor/board?client=${waitingId}`).set(firm.authorization).expect(200)).body,
      );
      expect(none).toEqual([]);
    });
  });

  describe('the board’s workbook (118.4)', () => {
    let workbook: Uint8Array;

    beforeAll(async () => {
      const response = await http()
        .get('/api/v1/advisor/board/export')
        .set(firm.authorization)
        .set('Accept-Language', 'en')
        .buffer(true)
        .parse(binary)
        .expect(200);
      expect(response.headers['content-type']).toBe(XLSX);
      expect(response.headers['content-disposition']).toMatch(/^attachment;/u);
      workbook = new Uint8Array(response.body as Buffer);
    });

    it('holds the board’s seven columns and a row per board row', () => {
      const sheet = readPart(workbook, 'xl/worksheets/sheet1.xml') ?? '';
      const rows = [...sheet.matchAll(/<row[^>]*>(.*?)<\/row>/gsu)].map(([, body]) => [...body.matchAll(/<c /gu)].length);
      expect(rows).toEqual([7, 7]);
      expect(sheet).toContain('Reporting entity');
      expect(sheet).toContain('Brutăria Workspace SRL');
    });

    it('carries no disclosure value and nothing of the entity the grant leaves out', async () => {
      // The value is there to leak: held by the granted entity's report, which the workbook has a row for.
      const stored = (await asOrganization(owner, clientId, (run) =>
        run(
          `SELECT value_numeric::text AS value FROM core.report_disclosure_value
            WHERE report_id = $1 AND element_key = 'Turnover'`,
          [grantedReport],
        ),
      )) as { value: string }[];
      expect(Number(stored[0].value)).toBe(Number(DISCLOSED_TURNOVER));

      const everything = WORKBOOK_PARTS.map((part) => readPart(workbook, part) ?? '').join('\n');
      expect(everything).not.toContain(DISCLOSED_TURNOVER);
      expect(everything).not.toContain('Filiala Ascunsă');
      expect(everything).not.toContain(entity.withheld);
    });
  });
});
