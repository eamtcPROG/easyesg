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
  deleteNoticeWithdrawalsOf,
  grantedRelationship,
  refusedByPolicy,
  rolledBack,
  type SeveralSides,
} from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * Task 247.1 end to end: a monitor's report requests — the ask over several companies, the change and the withdrawal,
 * each bounded by an officer's assigned clients (FR-221) — and the company's answer, naming the one report that answers
 * a request, which S-07 then says is visible (FR-222). Through the routes, as `esg_app`, with the table's row security
 * and its two triggers in force; and below the routes, as `esg_app` bound to each side, that a naming the use case did
 * not judge is refused by the policy and a change of the wrong side's columns by the guard (`architecture.md` §12.5.6's
 * task-247 row (2), (a)). The report's and the period's own changes un-naming it are the client's own routes.
 *
 * **Each arm of the insert policy, the client's policy and the guard has a case of its own** (task 270), refused in the
 * policy's or the guard's own words beside a control the same statement passes — so a case fails when its arm is gone,
 * rather than being refused by a neighbour.
 */

const EMAILS = {
  monitor: 'monitor@report-requests.test',
  officer: 'officer@report-requests.test',
  limited: 'limited@report-requests.test',
  client: 'client@report-requests.test',
  editor: 'editor@report-requests.test',
  other: 'other@report-requests.test',
  stranger: 'stranger@report-requests.test',
};

const CHISINAU = 'Europe/Chisinau';
const MONITOR_NAME = 'Banca Verde SA';
const CLIENT_NAME = 'Livada de Aur SRL';
const OTHER_NAME = 'Câmpul Larg SRL';
const BASIC = 'basic';
const COMPREHENSIVE = 'basic_and_comprehensive';

interface Problem {
  type?: string;
}

interface Asked {
  id: string;
  relationshipId: string;
  clientOrganizationId: string;
  clientName: string;
  fiscalYear: number;
  scope: string;
  dueDate: { date: string; timezone: string };
  requestedAt: number;
  namedAt: number | null;
}

interface ClientReport {
  reportId: string;
  fiscalYear: number;
  scope: string;
}

interface ClientRequest {
  id: string;
  fiscalYear: number;
  scope: string;
  namedReportId: string | null;
  namedReport: ClientReport | null;
  answering: ClientReport[];
}

interface Entry {
  id: string;
  monitorOrganizationId: string;
  state: string;
  requests: ClientRequest[];
}

describe('report requests and the report named in answer (task 247.1)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  let monitor: SignedInAccount;
  let officer: SignedInAccount;
  let limited: SignedInAccount;
  let client: SignedInAccount;
  let editor: SignedInAccount;
  let other: SignedInAccount;
  let stranger: SignedInAccount;
  const organizations: string[] = [];
  let monitorId: string;
  let clientId: string;
  let strangerId: string;
  let periodId: string;
  let basicReport: string;
  let widerReport: string;
  let relationshipId: string;
  let otherRelationshipId: string;

  const http = () => request(app.getHttpServer());
  const problemOf = (body: unknown) => (body as Problem).type;
  const problem = (slug: string) => `${PROBLEM_BASE_URI}/${slug}`;

  /** Today in Chișinău, and days either side, as calendar dates. */
  const day = (offsetDays: number): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: CHISINAU }).format(new Date(Date.now() + offsetDays * 86_400_000));

  const listed = async (actor: SignedInAccount): Promise<Asked[]> =>
    ((await http().get('/api/v1/monitor/requests').set(actor.authorization).expect(200)).body as { objects: Asked[] })
      .objects;

  const region = async (): Promise<ClientRequest[]> => {
    const entries = ((await http().get('/api/v1/monitoring-access').set(client.authorization).expect(200)).body as {
      objects: Entry[];
    }).objects;
    return entries.find((entry) => entry.monitorOrganizationId === monitorId)?.requests ?? [];
  };

  const askFor = (relationshipIds: string[], fiscalYear: number, scope = BASIC, dueDate = day(30)) =>
    http()
      .post('/api/v1/monitor/requests')
      .set(monitor.authorization)
      .send({ relationshipIds, fiscalYear, scope, dueDate });

  const change = (actor: SignedInAccount, requestId: string, terms: { fiscalYear: number; scope: string; dueDate: string }) =>
    http().post(`/api/v1/monitor/requests/${requestId}/change`).set(actor.authorization).send(terms);

  const name = (requestId: string, reportId: string) =>
    http()
      .put(`/api/v1/monitoring-access/requests/${requestId}/named-report`)
      .set(client.authorization)
      .send({ reportId });

  const watchers = async (actor: SignedInAccount, reportId: string): Promise<string[]> =>
    ((await http().get(`/api/v1/reports/${reportId}/monitoring`).set(actor.authorization).expect(200)).body as {
      objects: { name: string }[];
    }).objects.map((watcher) => watcher.name);

  /** The monitor adds a company by its name and administrator, and the company grants it, with no last day. */
  const follow = async (clientName: string, email: string, administrator: SignedInAccount): Promise<string> => {
    await http().post('/api/v1/monitor/clients').set(monitor.authorization).send({ name: clientName, email }).expect(201);
    const roster = ((await http().get('/api/v1/monitor/clients').set(monitor.authorization).expect(200)).body as {
      objects: { id: string; clientName: string }[];
    }).objects;
    const relationship = roster.find((entry) => entry.clientName === clientName);
    if (relationship === undefined) throw new Error(`the request to ${clientName} was not recorded`);
    await http()
      .post(`/api/v1/monitoring-access/${relationship.id}/grant`)
      .set(administrator.authorization)
      .send({ expiresOn: null })
      .expect(200);
    return relationship.id;
  };

  /** A statement as `esg_app` bound to one organization — below the routes, where only the policy and the guard stand. */
  const asApplication = (organizationId: string, sql: string, parameters: unknown[]) =>
    asOrganization(application, organizationId, (run) => run(sql, parameters));

  /** The request's row as the company reads it — the table's security is forced, on its owner too. */
  const row = async (requestId: string) =>
    (
      (await asOrganization(owner, clientId, (run) =>
        run(`SELECT named_report_id, named_scope, withdrawn_at FROM core.monitor_report_request WHERE id = $1`, [requestId]),
      )) as { named_report_id: string | null; named_scope: string | null; withdrawn_at: Date | null }[]
    )[0];

  beforeAll(async () => {
    await initialiseCatalogue();
    @Module({ imports: [AppModule] })
    class TestAppModule {}
    app = await NestFactory.create<NestExpressApplication>(TestAppModule, { logger: false });
    configureHttpApp(app);
    await app.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-report-requests-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-report-requests-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-report-requests-app');
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1)`, [Object.values(EMAILS)]);

    const server = app.getHttpServer();
    monitor = await signInFreshAccount({ server, worker, email: EMAILS.monitor });
    officer = await signInFreshAccount({ server, worker, email: EMAILS.officer });
    limited = await signInFreshAccount({ server, worker, email: EMAILS.limited });
    client = await signInFreshAccount({ server, worker, email: EMAILS.client });
    editor = await signInFreshAccount({ server, worker, email: EMAILS.editor });
    other = await signInFreshAccount({ server, worker, email: EMAILS.other });
    stranger = await signInFreshAccount({ server, worker, email: EMAILS.stranger });

    const founded = await http()
      .post('/api/v1/organizations')
      .set(monitor.authorization)
      .send({ name: MONITOR_NAME, countryCode: 'MD', type: 'monitor' })
      .expect(201);
    monitorId = (founded.body as { object: { id: string } }).object.id;
    organizations.push(monitorId);

    const opened = await openReport({ server, administrator: client, name: CLIENT_NAME, fiscalYear: 2026 });
    clientId = opened.organizationId;
    periodId = opened.periodId;
    basicReport = opened.reportId;
    organizations.push(clientId);
    const entities = ((await http().get('/api/v1/entities').set(client.authorization).expect(200)).body as {
      objects: { id: string }[];
    }).objects;
    const earlier = await http()
      .post('/api/v1/periods')
      .set(client.authorization)
      .send({
        reportingEntityId: entities[0].id,
        fiscalYear: 2025,
        periodStart: { date: '2025-01-01', timezone: CHISINAU },
        periodEnd: { date: '2025-12-31', timezone: CHISINAU },
      })
      .expect(201);
    const wider = await http()
      .post('/api/v1/reports')
      .set(client.authorization)
      .send({ reportingPeriodId: (earlier.body as { object: { id: string } }).object.id, scope: COMPREHENSIVE })
      .expect(201);
    widerReport = (wider.body as { object: { id: string } }).object.id;

    const otherOpened = await openReport({ server, administrator: other, name: OTHER_NAME, fiscalYear: 2026 });
    organizations.push(otherOpened.organizationId);

    const strangerFounded = await http()
      .post('/api/v1/organizations')
      .set(stranger.authorization)
      .send({ name: 'Moara Veche SRL', countryCode: 'MD' })
      .expect(201);
    strangerId = (strangerFounded.body as { object: { id: string } }).object.id;
    organizations.push(strangerId);

    await asOrganization(owner, monitorId, async (run) => {
      for (const account of [officer, limited]) {
        await run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1, $2, $3)`, [
          account.accountId,
          monitorId,
          MEMBERSHIP_ROLE.VIEWER,
        ]);
      }
      // Limited to no client at all, so outside every request.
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

    relationshipId = await follow(CLIENT_NAME, EMAILS.client, client);
    otherRelationshipId = await follow(OTHER_NAME, EMAILS.other, other);
  }, 180_000);

  afterAll(async () => {
    await deleteMonitorEventsOf({ owner, organizationIds: organizations });
    // The client's report deleted through its route withdraws its notices — outbox rows no worker drains here.
    await deleteNoticeWithdrawalsOf({ owner, organizationIds: organizations });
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

  describe('the ask (FR-221)', () => {
    it('refuses an organization that is not a monitor', async () => {
      const refused = await http().get('/api/v1/monitor/requests').set(stranger.authorization).expect(403);
      expect(problemOf(refused.body)).toBe(problem('insufficient-role'));
    });

    it('refuses a due date before today in Chișinău, recording nothing', async () => {
      const refused = await askFor([relationshipId], 2026, BASIC, day(-2)).expect(400);
      expect(problemOf(refused.body)).toBe(problem('validation-failed'));
      expect(await listed(monitor)).toEqual([]);
    });

    it('asks several companies at once, one request each, the due date a day in Chișinău (AC-1)', async () => {
      const asked = ((await askFor([relationshipId, otherRelationshipId], 2026).expect(201)).body as { objects: Asked[] })
        .objects;
      expect(asked).toHaveLength(2);
      expect(asked.map((entry) => entry.clientName).sort()).toEqual([OTHER_NAME, CLIENT_NAME].sort());
      for (const entry of asked) {
        expect(entry).toMatchObject({ fiscalYear: 2026, scope: BASIC, dueDate: { date: day(30), timezone: CHISINAU }, namedAt: null });
      }
    });

    it('refuses the whole ask where any company already has an open request for the year (row (b))', async () => {
      const refused = await askFor([relationshipId, otherRelationshipId], 2026).expect(409);
      expect(problemOf(refused.body)).toBe(problem('conflict'));
      expect(await listed(monitor)).toHaveLength(2);
    });

    it('lets an officer with no limit read every request, and one limited elsewhere none (row (d))', async () => {
      expect(await listed(officer)).toHaveLength(2);
      expect(await listed(limited)).toEqual([]);
      const refused = await http()
        .post('/api/v1/monitor/requests')
        .set(limited.authorization)
        .send({ relationshipIds: [relationshipId], fiscalYear: 2027, scope: BASIC, dueDate: day(30) })
        .expect(404);
      expect(problemOf(refused.body)).toBe(problem('not-found'));
      const [mine] = (await listed(monitor)).filter((entry) => entry.relationshipId === relationshipId);
      await change(limited, mine.id, { fiscalYear: 2026, scope: BASIC, dueDate: day(40) }).expect(404);
    });
  });

  describe('what the database refuses below the use case (task 270; §12.5.6’s task-247 row (2), (a))', () => {
    const REQUEST_TABLE = 'monitor_report_request';
    let requestId: string;

    beforeAll(async () => {
      [{ id: requestId }] = (await listed(monitor)).filter((entry) => entry.relationshipId === relationshipId);
    });

    /** One statement over the open request, as `esg_app` bound to a side. */
    const move = (organizationId: string, assignment: string, parameters: unknown[] = []) =>
      rolledBack(application, async ({ bind, run }) => {
        await bind({ organizationId });
        return run(`UPDATE core.monitor_report_request SET ${assignment} WHERE id = $1`, [requestId, ...parameters]);
      });

    describe('the guard, over who may change what', () => {
      const refusedByGuard = (message: string) => ({ code: '42501', message });

      it.each([
        ['the due date', `due_date = due_date + 1`],
        ['the scope', `scope = '${COMPREHENSIVE}'`],
        ['the year', `fiscal_year = fiscal_year + 1`],
        ['the withdrawal', `withdrawn_at = now()`],
      ])('refuses the company moving %s, which is the monitor’s', async (_what, assignment) => {
        await expect(move(clientId, assignment)).rejects.toMatchObject(
          refusedByGuard('only the monitor changes what it asked'),
        );
        await expect(move(monitorId, assignment)).resolves.toEqual([[], 1]);
      });

      it.each([
        ['the monitor re-pointing it at another company', () => monitorId, 'client_organization_id', () => strangerId],
        ['the monitor re-pointing it at another relationship', () => monitorId, 'relationship_id', () => otherRelationshipId],
        ['the company handing it to another organization', () => clientId, 'organization_id', () => strangerId],
      ])('refuses %s', async (_what, side, column, target) => {
        await expect(move(side(), `${column} = $2`, [target()])).rejects.toMatchObject(
          refusedByGuard("a report request's parties are fixed"),
        );
      });

      it('refuses the monitor naming the report itself', async () => {
        await expect(
          move(monitorId, `named_report_id = $2, named_scope = '${BASIC}', named_at = now()`, [basicReport]),
        ).rejects.toMatchObject(refusedByGuard('only the client names a report'));
      });

      it('refuses the monitor taking a withdrawal back', async () => {
        await expect(
          rolledBack(application, async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            await run(`UPDATE core.monitor_report_request SET withdrawn_at = now() WHERE id = $1`, [requestId]);
            return run(`UPDATE core.monitor_report_request SET withdrawn_at = NULL WHERE id = $1`, [requestId]);
          }),
        ).rejects.toMatchObject(refusedByGuard('a withdrawn report request stays withdrawn'));
      });
    });

    describe('the withdrawal, which takes the naming with it (task 282)', () => {
      /** The company names its report, and the monitor then withdraws with the assignment given. */
      const withdraw = (assignment: string) =>
        rolledBack(application, async ({ bind, run }) => {
          await bind({ organizationId: clientId });
          await run(
            `UPDATE core.monitor_report_request SET named_report_id = $2, named_scope = '${BASIC}', named_at = now() WHERE id = $1`,
            [requestId, basicReport],
          );
          await bind({ organizationId: monitorId });
          return run(`UPDATE core.monitor_report_request SET ${assignment} WHERE id = $1`, [requestId]);
        });

      it('admits a withdrawal that clears the naming, the one the monitor’s act writes', async () => {
        await expect(
          withdraw(`withdrawn_at = now(), named_report_id = NULL, named_scope = NULL, named_at = NULL`),
        ).resolves.toEqual([[], 1]);
      });

      it('refuses one that keeps it, which the company could then never clear', async () => {
        await expect(withdraw(`withdrawn_at = now()`)).rejects.toMatchObject({
          code: '23514',
          constraint: 'monitor_report_request_withdrawn_unnamed',
        });
      });
    });

    describe('the insert policy, over who may ask whom', () => {
      interface Ask {
        readonly organizationId: string;
        readonly relationshipId: string;
        readonly clientId: string;
      }
      const ask = (run: SeveralSides['run'], { organizationId, relationshipId: over, clientId: asked }: Ask) =>
        // A year no other case asks for, so the one-open-request key never answers in the policy's place.
        run(
          `INSERT INTO core.monitor_report_request (organization_id, relationship_id, client_organization_id, fiscal_year, scope, due_date, due_date_tz)
           VALUES ($1, $2, $3, 2031, '${BASIC}', '2032-06-30', '${CHISINAU}')`,
          [organizationId, over, asked],
        );
      const mine = (): Ask => ({ organizationId: monitorId, relationshipId, clientId });

      it('admits the monitor’s ask over its own active relationship — the statement every case below varies', async () => {
        await expect(
          rolledBack(application, async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            return ask(run, mine());
          }),
        ).resolves.toEqual([]);
      });

      it.each<[string, (sides: SeveralSides) => Promise<unknown>]>([
        [
          'an ask in another organization’s name',
          async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            return ask(run, { ...mine(), organizationId: strangerId });
          },
        ],
        [
          'an ask of a company the relationship does not name',
          async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            return ask(run, { ...mine(), clientId: strangerId });
          },
        ],
        [
          'an ask over a relationship that has ended',
          async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            await run(`UPDATE core.org_relationship SET state = 'ended' WHERE id = $1`, [relationshipId]);
            return ask(run, mine());
          },
        ],
        [
          'an ask over the ended relationship while a later one with the company is active',
          async (sides) => {
            await sides.bind({ organizationId: monitorId });
            await sides.run(`UPDATE core.org_relationship SET state = 'ended' WHERE id = $1`, [relationshipId]);
            await grantedRelationship(sides, { ownerId: monitorId, clientId, organizationType: 'monitor' });
            return ask(sides.run, mine());
          },
        ],
        [
          'an ask over a relationship that is an advisor’s',
          async (sides) => {
            const theirs = { ownerId: monitorId, clientId: strangerId, organizationType: 'advisor' };
            return ask(sides.run, {
              ...mine(),
              relationshipId: await grantedRelationship(sides, theirs),
              clientId: strangerId,
            });
          },
        ],
        [
          // The control's ask with a naming beside it, which is the client's to write (task 283).
          'an ask that names a report already',
          async ({ bind, run }) => {
            await bind({ organizationId: monitorId });
            return run(
              `INSERT INTO core.monitor_report_request
                 (organization_id, relationship_id, client_organization_id, fiscal_year, scope, due_date, due_date_tz,
                  named_report_id, named_scope, named_at)
               VALUES ($1, $2, $3, 2031, '${BASIC}', '2032-06-30', '${CHISINAU}', $4, '${BASIC}', now())`,
              [monitorId, relationshipId, clientId, basicReport],
            );
          },
        ],
        [
          'the company asking itself over the relationship it granted',
          async ({ bind, run }) => {
            await bind({ organizationId: clientId });
            return ask(run, { ...mine(), organizationId: clientId });
          },
        ],
      ])('refuses %s', async (_what, statement) => {
        await expect(rolledBack(application, statement)).rejects.toMatchObject(refusedByPolicy(REQUEST_TABLE));
      });
    });

    describe('the company’s policy, over which report answers', () => {
      /** The company naming a report in answer, the monitor first asking for the scope given. */
      const answer = (input: { asked: string; named: string }) =>
        rolledBack(application, async ({ bind, run }) => {
          await bind({ organizationId: monitorId });
          await run(`UPDATE core.monitor_report_request SET scope = $2 WHERE id = $1`, [requestId, input.asked]);
          await bind({ organizationId: clientId });
          return run(
            `UPDATE core.monitor_report_request SET named_report_id = $2, named_scope = $3, named_at = now() WHERE id = $1`,
            [requestId, basicReport, input.named],
          );
        });

      it('admits a Basic report in answer to a Basic request', async () => {
        await expect(answer({ asked: BASIC, named: BASIC })).resolves.toEqual([[], 1]);
      });

      it('refuses a Basic report in answer to a Comprehensive request', async () => {
        await expect(answer({ asked: COMPREHENSIVE, named: BASIC })).rejects.toMatchObject(refusedByPolicy(REQUEST_TABLE));
      });

      it('refuses a report named at a scope it does not have', async () => {
        await expect(answer({ asked: BASIC, named: COMPREHENSIVE })).rejects.toMatchObject(refusedByPolicy(REQUEST_TABLE));
      });
    });
  });

  describe('the answer (FR-222)', () => {
    let requestId: string;

    beforeAll(async () => {
      [{ id: requestId }] = (await listed(monitor)).filter((entry) => entry.relationshipId === relationshipId);
    });

    it('lists the open request on the company’s region, with the reports that answer it (AC-1)', async () => {
      const [open] = await region();
      expect(open).toMatchObject({ id: requestId, fiscalYear: 2026, scope: BASIC, namedReportId: null, namedReport: null });
      expect(open.answering.map((report) => report.reportId)).toEqual([basicReport]);
    });

    it('is the Organization Administrator’s alone to name', async () => {
      await http()
        .put(`/api/v1/monitoring-access/requests/${requestId}/named-report`)
        .set(editor.authorization)
        .send({ reportId: basicReport })
        .expect(403);
      await http()
        .put(`/api/v1/monitoring-access/requests/${requestId}/named-report`)
        .set(monitor.authorization)
        .send({ reportId: basicReport })
        .expect(404);
    });

    it('refuses a report of another year (AC-5)', async () => {
      const refused = await name(requestId, widerReport).expect(409);
      expect(problemOf(refused.body)).toBe(problem('conflict'));
    });

    it('names the report, which the monitor reads as named and S-07 as visible to it (AC-2, behaviour 5)', async () => {
      const named = (await name(requestId, basicReport).expect(200)).body as { object: ClientRequest };
      expect(named.object.namedReportId).toBe(basicReport);
      const [mine] = (await listed(monitor)).filter((entry) => entry.id === requestId);
      expect(mine.namedAt).toEqual(expect.any(Number));
      expect(await watchers(editor, basicReport)).toEqual([MONITOR_NAME]);
      expect(await watchers(editor, widerReport)).toEqual([]);
      expect(await watchers(stranger, basicReport)).toEqual([]);
    });

    it('refuses, below the use case, a naming that does not answer, and the monitor setting one (P-4)', async () => {
      await expect(
        asApplication(
          clientId,
          `UPDATE core.monitor_report_request SET named_report_id = $2, named_scope = $3, named_at = now() WHERE id = $1`,
          [requestId, widerReport, COMPREHENSIVE],
        ),
      ).rejects.toThrow(/row-level security/u);
      await expect(
        asApplication(monitorId, `UPDATE core.monitor_report_request SET named_report_id = NULL, named_scope = NULL, named_at = NULL, fiscal_year = 2026 WHERE id = $1`, [
          requestId,
        ]),
      ).resolves.toBeDefined();
      await name(requestId, basicReport).expect(200);
      await expect(
        asApplication(monitorId, `UPDATE core.monitor_report_request SET named_report_id = $2, named_scope = $3, named_at = now() WHERE id = $1`, [
          requestId,
          widerReport,
          BASIC,
        ]),
      ).rejects.toThrow(/only the client names a report/u);
      await expect(
        asApplication(clientId, `UPDATE core.monitor_report_request SET fiscal_year = 2025 WHERE id = $1`, [requestId]),
      ).rejects.toThrow(/only the monitor changes what it asked/u);
      expect((await row(requestId)).named_report_id).toBe(basicReport);
    });

    it('keeps the naming through a new due date, and ends it when the scope outgrows the report (AC-5 of FR-221)', async () => {
      await change(monitor, requestId, { fiscalYear: 2026, scope: BASIC, dueDate: day(45) }).expect(200);
      expect((await row(requestId)).named_report_id).toBe(basicReport);
      const changed = (await change(monitor, requestId, { fiscalYear: 2026, scope: COMPREHENSIVE, dueDate: day(45) }).expect(200))
        .body as { object: Asked };
      expect(changed.object.namedAt).toBeNull();
      expect(await watchers(editor, basicReport)).toEqual([]);
    });

    it('carries the report’s widening, and un-names it when the company narrows it again (row (2))', async () => {
      await http().patch(`/api/v1/reports/${basicReport}`).set(client.authorization).send({ scope: COMPREHENSIVE }).expect(200);
      await name(requestId, basicReport).expect(200);
      expect(await row(requestId)).toMatchObject({ named_report_id: basicReport, named_scope: COMPREHENSIVE });
      await http().patch(`/api/v1/reports/${basicReport}`).set(client.authorization).send({ scope: BASIC }).expect(200);
      expect(await row(requestId)).toMatchObject({ named_report_id: null, named_scope: null });
    });

    it('un-names on the company’s own act, leaving the request open', async () => {
      await change(monitor, requestId, { fiscalYear: 2026, scope: BASIC, dueDate: day(45) }).expect(200);
      await name(requestId, basicReport).expect(200);
      const unnamed = (await http()
        .delete(`/api/v1/monitoring-access/requests/${requestId}/named-report`)
        .set(client.authorization)
        .expect(200)).body as { object: ClientRequest };
      expect(unnamed.object).toMatchObject({ id: requestId, namedReportId: null, namedAt: null });
      expect((await region()).map((open) => open.id)).toContain(requestId);
    });

    it('un-names when the report’s period moves to another year', async () => {
      await name(requestId, basicReport).expect(200);
      await http()
        .patch(`/api/v1/periods/${periodId}`)
        .set(client.authorization)
        .send({
          fiscalYear: 2024,
          periodStart: { date: '2024-01-01', timezone: CHISINAU },
          periodEnd: { date: '2024-12-31', timezone: CHISINAU },
        })
        .expect(200);
      expect((await row(requestId)).named_report_id).toBeNull();
    });

    it('un-names when the report is deleted', async () => {
      const asked = ((await askFor([relationshipId], 2025).expect(201)).body as { objects: Asked[] }).objects;
      await name(asked[0].id, widerReport).expect(200);
      await http().delete(`/api/v1/reports/${widerReport}`).set(client.authorization).expect(204);
      expect((await row(asked[0].id)).named_report_id).toBeNull();
    });
  });

  describe('the withdrawal and the end of access', () => {
    it('withdraws a request, ending its naming, and the company may be asked the year again (FR-221 AC-4)', async () => {
      // The report's period now reads 2024, so a request for 2024 is one it answers.
      const asked = ((await askFor([relationshipId], 2024).expect(201)).body as { objects: Asked[] }).objects;
      const requestId = asked[0].id;
      await name(requestId, basicReport).expect(200);
      await http()
        .post(`/api/v1/monitor/requests/${requestId}/withdraw`)
        .set(monitor.authorization)
        .expect(200);
      const withdrawn = await row(requestId);
      expect(withdrawn.named_report_id).toBeNull();
      expect(withdrawn.withdrawn_at).toBeInstanceOf(Date);
      expect((await listed(monitor)).map((entry) => entry.id)).not.toContain(requestId);
      expect((await region()).map((open) => open.id)).not.toContain(requestId);
      await http().post(`/api/v1/monitor/requests/${requestId}/withdraw`).set(monitor.authorization).expect(404);
      await askFor([relationshipId], 2024).expect(201);
    });

    it('takes a revoked company’s requests out of the monitor’s list (row (c))', async () => {
      await http().post(`/api/v1/monitoring-access/${otherRelationshipId}/revoke`).set(other.authorization).expect(200);
      expect((await listed(monitor)).map((entry) => entry.relationshipId)).not.toContain(otherRelationshipId);
      const refused = await askFor([otherRelationshipId], 2028).expect(409);
      expect(problemOf(refused.body)).toBe(problem('conflict'));
    });
  });
});
