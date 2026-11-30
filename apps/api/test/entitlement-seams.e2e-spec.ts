import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { PROBLEM_BASE_URI } from '../src/app/filters/problem-types';
import {
  ENTITLEMENT_DECISION_KIND,
  ENTITLEMENT_PORT,
  type EntitlementDecision,
  type EntitlementPort,
  type EntitlementQuery,
} from '../src/contracts/entitlement.port';
import { configureHttpApp } from '../src/main.http';
import { MEMBERSHIP_ROLE } from '../src/modules/identity/membership/models/membership.model';
import { asOrganization, connectAs, deleteHintsOf } from './support/database';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * The entitlement seams, end to end (task 54.2; `architecture.md` §12.5.6's task-54.2 rows (1), (3) … (5)).
 *
 * **Two applications over one database.** The shipped one binds AD-5's null implementation, and is what the pilot
 * runs: it must admit every seam and answer no seat ceiling. The scripted one overrides `ENTITLEMENT_PORT` with a port
 * whose answer each case sets, because the null implementation never denies or warns and the billing one does not
 * exist yet — so what the guard does with a deny, a switch, a warning and a body-chosen key is only reachable this way.
 * A session signed in on one is honoured by the other: both read the same session rows.
 */

const ORG = '01920000-0000-7000-8000-0000000005e2';
const SUITE_DOMAIN = 'seams.test';
const FILLER_DOMAIN = `filler.${SUITE_DOMAIN}`;
const EMAILS = { admin: `oa@${SUITE_DOMAIN}`, viewer: `viewer@${SUITE_DOMAIN}` };
const NO_SUCH_REPORT = '01920000-0000-7000-8000-00000000dead';

/** A port answering whatever the running case scripted, and recording what it was asked. */
class ScriptedEntitlement implements EntitlementPort {
  answer: (query: EntitlementQuery) => EntitlementDecision = () => ({ kind: ENTITLEMENT_DECISION_KIND.ALLOW });
  readonly asked: EntitlementQuery[] = [];

  check(query: EntitlementQuery): Promise<EntitlementDecision> {
    this.asked.push(query);
    return Promise.resolve(this.answer(query));
  }
}

describe('the entitlement seams (task 54.2)', () => {
  let shipped: NestExpressApplication;
  let scripted: NestExpressApplication;
  const port = new ScriptedEntitlement();
  let owner: DataSource;
  let worker: DataSource;
  let admin: SignedInAccount;
  let viewer: SignedInAccount;

  const entityNames = async (): Promise<string[]> =>
    ((await asOrganization(owner, ORG, (run) =>
      run(`SELECT name FROM core.reporting_entity ORDER BY name`),
    )) as { name: string }[]).map((row) => row.name);

  /**
   * Everything this suite seeds, by its own addresses — run before as well as after, so a run that stopped early leaves
   * nothing the next one trips over (the sign-in helper cleans only what its own process registered).
   */
  const unseed = async () => {
    await asOrganization(owner, ORG, (run) => run(`DELETE FROM core.organization WHERE id = $1`, [ORG]));
    await owner.query(`DELETE FROM identity.account WHERE email = ANY($1) OR email LIKE $2`, [
      Object.values(EMAILS),
      `%@${FILLER_DOMAIN}`,
    ]);
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    shipped = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(shipped);
    await shipped.init();

    const testing = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENTITLEMENT_PORT)
      .useValue(port)
      .compile();
    scripted = testing.createNestApplication<NestExpressApplication>({ logger: false });
    configureHttpApp(scripted);
    await scripted.init();

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-seams-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-seams-worker');
    await unseed();
    await asOrganization(owner, null, (run) =>
      run(`INSERT INTO core.organization (id, name, country_code) VALUES ($1, 'Seams SRL', 'MD')`, [ORG]),
    );

    const server = shipped.getHttpServer();
    admin = await signInFreshAccount({ server, worker, email: EMAILS.admin });
    viewer = await signInFreshAccount({ server, worker, email: EMAILS.viewer });
    for (const [account, role] of [
      [admin, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
      [viewer, MEMBERSHIP_ROLE.VIEWER],
    ] as const) {
      await asOrganization(owner, ORG, (run) =>
        run(`INSERT INTO identity.membership (account_id, organization_id, role) VALUES ($1,$2,$3)`, [
          account.accountId,
          ORG,
          role,
        ]),
      );
    }
  }, 180_000);

  beforeEach(() => {
    port.asked.length = 0;
    port.answer = () => ({ kind: ENTITLEMENT_DECISION_KIND.ALLOW });
  });

  afterAll(async () => {
    await deleteHintsOf({ owner, organizationIds: [ORG] });
    await cleanupSignedInAccounts({ owner });
    await unseed();
    if (owner?.isInitialized) await owner.destroy();
    if (worker?.isInitialized) await worker.destroy();
    await scripted?.close();
    await shipped?.close();
  });

  // ── The shipped binding: the null implementation ─────────────────────────────────────────────

  describe('with the null implementation the pilot runs on', () => {
    it('admits a gated seam', async () => {
      await request(shipped.getHttpServer())
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Null Plan SRL', naceCodes: ['10.71'] })
        .expect(201);
    });

    /** Row (1): absent is no ceiling, never unreadable — S-16 then draws the count alone. */
    it('answers the seats held with no allowance', async () => {
      const res = await request(shipped.getHttpServer()).get('/api/v1/access/seats').set(admin.authorization).expect(200);
      expect((res.body as { object: Record<string, unknown> }).object).toEqual({ used: 2 });
    });

    /** Row (1): with no ceiling to bound them, the two collections are paged. */
    it('pages the members, with the whole count beside the window, and refuses an unbounded page', async () => {
      await owner.query(
        `INSERT INTO identity.account (email, locale)
         SELECT 'filler-' || n || '@' || $1, 'ro' FROM generate_series(1, 3) AS n`,
        [FILLER_DOMAIN],
      );
      await asOrganization(owner, ORG, (run) =>
        run(
          `INSERT INTO identity.membership (account_id, organization_id, role)
           SELECT id, $1, 'editor' FROM identity.account WHERE email LIKE $2`,
          [ORG, `%@${FILLER_DOMAIN}`],
        ),
      );

      const page = await request(shipped.getHttpServer())
        .get('/api/v1/members?page=2&onpage=2')
        .set(admin.authorization)
        .expect(200);
      expect(page.body).toMatchObject({ total: 5, totalpages: 3 });
      expect((page.body as { objects: unknown[] }).objects).toHaveLength(2);

      await request(shipped.getHttpServer()).get('/api/v1/invitations?onpage=-1').set(admin.authorization).expect(400);
    });
  });

  // ── The guard, against a scripted port ───────────────────────────────────────────────────────

  describe('with a port that denies and warns', () => {
    it('refuses a ceiling reached with 409, stating the limit and what holds it, and creates nothing', async () => {
      port.answer = () => ({ kind: ENTITLEMENT_DECISION_KIND.DENY, limit: 1, used: 1 });
      const before = await entityNames();

      const res = await request(scripted.getHttpServer())
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'One Too Many SRL', naceCodes: ['10.71'] })
        .expect(409);

      expect(res.body).toMatchObject({ type: `${PROBLEM_BASE_URI}/entitlement-quota-exceeded`, limit: 1, used: 1 });
      expect((res.body as { detail?: string }).detail).toEqual(expect.any(String));
      expect(await entityNames()).toEqual(before);
      expect(port.asked).toEqual([{ organizationId: ORG, key: 'org.entities.max', requested: 1 }]);
    });

    /** Row (4): a switch not held is its own type, with no count. */
    it('refuses a switch not held with 403 entitlement-not-granted, chosen by the body’s format', async () => {
      port.answer = (query) =>
        query.key === 'report.export.xlsx'
          ? { kind: ENTITLEMENT_DECISION_KIND.DENY }
          : { kind: ENTITLEMENT_DECISION_KIND.ALLOW };

      const refused = await request(scripted.getHttpServer())
        .post(`/api/v1/reports/${NO_SUCH_REPORT}/exports`)
        .set(admin.authorization)
        .send({ format: 'xlsx', locale: 'ro' })
        .expect(403);
      expect(refused.body).toMatchObject({ type: `${PROBLEM_BASE_URI}/entitlement-not-granted` });
      expect(refused.body).not.toHaveProperty('limit');

      // The other format passes the guard and reaches the handler, which finds no such report.
      await request(scripted.getHttpServer())
        .post(`/api/v1/reports/${NO_SUCH_REPORT}/exports`)
        .set(admin.authorization)
        .send({ format: 'pdf', locale: 'ro' })
        .expect(404);
      expect(port.asked.map((query) => query.key)).toEqual(['report.export.xlsx', 'report.export.pdf']);
    });

    /** Row (5): the role gate runs first, so a member refused by role is never told about the plan. */
    it('tells a viewer about their role, not the plan, and asks the port nothing', async () => {
      port.answer = () => ({ kind: ENTITLEMENT_DECISION_KIND.DENY });

      const res = await request(scripted.getHttpServer())
        .post('/api/v1/reports')
        .set(viewer.authorization)
        .send({ reportingPeriodId: NO_SUCH_REPORT })
        .expect(403);

      expect((res.body as { type: string }).type).toBe(`${PROBLEM_BASE_URI}/insufficient-role`);
      expect(port.asked).toEqual([]);
    });

    /** Row (4): a warning admits the request and travels as §6.8's WARNING message. */
    it('admits on allow-with-warning and carries the warning in the envelope', async () => {
      port.answer = () => ({
        kind: ENTITLEMENT_DECISION_KIND.ALLOW_WITH_WARNING,
        reasonKey: 'platform.entitlement.quota_exceeded',
        limit: 3,
        used: 2,
      });

      const res = await request(scripted.getHttpServer())
        .post('/api/v1/entities')
        .set(admin.authorization)
        .send({ name: 'Nearly Full SRL', naceCodes: ['10.71'] })
        .expect(201);

      // The key is the decision's and the words the catalogue's, worded with the decision's own figures — a reason
      // resolved without them put the literal `{limit}` in front of the reader, which is what this case first caught.
      const messages = (res.body as { messages: { type: string; key: string; text?: string }[] }).messages;
      expect(messages.map(({ type, key }) => ({ type, key }))).toEqual([
        { type: 'WARNING', key: 'platform.entitlement.quota_exceeded' },
      ]);
      expect(messages[0].text).toContain('3');
      expect(messages[0].text).not.toContain('{');
    });
  });
});
